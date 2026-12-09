import assert from 'node:assert/strict';
import test from 'node:test';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { VerificationService } from '../src/modules/verification/verification.service';
import { ListingsService } from '../src/modules/listings/listings.service';
import { LocationsService } from '../src/modules/locations/locations.service';
import { PropertyStatus, VerificationStatus } from '@prisma/client';

function createService(
  prisma: Record<string, any>,
  trustScore: Record<string, any> = {},
) {
  return new VerificationService(
    prisma as unknown as PrismaService,
    {
      recalculateForUser: async () => undefined,
      ...trustScore,
    } as any,
    { record: async () => undefined } as any,
    {
      uploadVerificationDocument: async () => {
        throw new Error('Unexpected verification document upload in this test');
      },
      deleteVerificationDocument: async () => undefined,
      createVerificationDocumentUrl: () =>
        'https://private.example.invalid/document',
    } as any,
    { notifyAdmins: async () => ({ notified: 0 }) } as any,
  );
}

test('phone verification sends a one-time code and never returns it to the client', async () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = {
    JWT_SECRET: process.env.JWT_SECRET,
    TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN,
    TWILIO_PHONE_NUMBER: process.env.TWILIO_PHONE_NUMBER,
  };
  let persistedChallenge: any;
  let sentCode = '';
  let recalculated = false;
  process.env.JWT_SECRET = 'test-verification-secret';
  process.env.TWILIO_ACCOUNT_SID = 'test-account';
  process.env.TWILIO_AUTH_TOKEN = 'test-token';
  process.env.TWILIO_PHONE_NUMBER = '+15551234567';
  globalThis.fetch = async (_input, init) => {
    const form = new URLSearchParams(String(init?.body));
    sentCode = form.get('Body')?.match(/\b(\d{6})\b/)?.[1] ?? '';
    return { ok: true } as Response;
  };

  const service = createService(
    {
      user: {
        findUnique: async () => ({
          id: 'user-1',
          phone: '+15557654321',
          phoneVerifiedAt: null,
        }),
        updateMany: async () => ({ count: 1 }),
      },
      verificationChallenge: {
        count: async () => 0,
        create: async ({ data }: { data: any }) => {
          persistedChallenge = { id: 'challenge-1', ...data, attempts: 0 };
          return persistedChallenge;
        },
        findFirst: async () => persistedChallenge,
        updateMany: async ({ data }: { data: any }) => {
          if (data.attempts?.increment) persistedChallenge.attempts += 1;
          return { count: 1 };
        },
      },
      $transaction: async (callback: (transaction: any) => Promise<unknown>) =>
        callback({
          verificationChallenge: {
            updateMany: async () => ({ count: 1 }),
          },
          user: { updateMany: async () => ({ count: 1 }) },
        }),
    },
    {
      recalculateForUser: async () => {
        recalculated = true;
      },
    },
  );

  try {
    const sent = await service.sendPhoneCode('user-1');
    assert.equal(sent.message, 'Phone verification code sent');
    assert.equal('code' in sent, false);
    assert.match(sentCode, /^\d{6}$/);

    const verified = await service.verifyPhone('user-1', sentCode);
    assert.equal(verified.message, 'Phone number verified successfully');
    assert.equal(recalculated, true);
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('identity verification rejects submissions missing any required documents', async () => {
  const service = createService({
    user: {
      findUnique: async ({ select }: { select?: Record<string, unknown> }) =>
        select?.emailVerifiedAt
          ? { emailVerifiedAt: new Date() }
          : { id: 'user-1', fullName: 'Tenant', roles: ['TENANT'] },
    },
    verificationSubmission: { findFirst: async () => null },
  });
  await assert.rejects(
    service.submitUserVerification('user-1', { kind: 'IDENTITY' }, []),
    /Upload the required documents: cnic front, cnic back, cnic selfie/,
  );
});

test('host verification requires ownership choice and a rejection reason is mandatory', async () => {
  const service = createService({
    user: {
      findUnique: async ({ select }: { select?: Record<string, unknown> }) =>
        select?.emailVerifiedAt
          ? { emailVerifiedAt: new Date() }
          : { id: 'user-1', fullName: 'Tenant', roles: ['TENANT'] },
    },
    verificationSubmission: { findFirst: async () => null },
  });
  await assert.rejects(
    service.submitUserVerification('user-1', { kind: 'HOST' }, []),
    /Tell us whether you are the property owner/,
  );
  await assert.rejects(
    service.reviewSubmission('admin-1', 'submission-1', {
      decision: 'REJECTED',
    }),
    /A reason is required to reject verification/,
  );
});

test('non-owner host verification requires authorization letter and owner CNIC', async () => {
  const service = createService({
    user: {
      findUnique: async ({ select }: { select?: Record<string, unknown> }) =>
        select?.emailVerifiedAt
          ? { emailVerifiedAt: new Date() }
          : { id: 'tenant-1', fullName: 'Tenant', roles: ['TENANT'] },
    },
    verificationSubmission: { findFirst: async () => null },
  });

  await assert.rejects(
    service.submitUserVerification(
      'tenant-1',
      { kind: 'HOST', propertyAddress: 'House 1, Lahore', isOwner: false },
      [],
    ),
    /ownership proof, utility bill, authorization letter, owner cnic/,
  );
});

test('identity video is optional but invalid MP4 content is rejected server-side', async () => {
  const service = createService({
    user: {
      findUnique: async ({ select }: { select?: Record<string, unknown> }) =>
        select?.emailVerifiedAt
          ? { emailVerifiedAt: new Date() }
          : { id: 'user-1', fullName: 'Tenant', roles: ['TENANT'] },
    },
    verificationSubmission: { findFirst: async () => null },
  });

  await assert.rejects(
    service.submitUserVerification('user-1', { kind: 'IDENTITY' }, [
      {
        fieldname: 'IDENTITY_VIDEO',
        mimetype: 'video/mp4',
        originalname: 'id.mp4',
        buffer: Buffer.alloc(64),
      },
    ]),
    /valid MP4 file/,
  );
});

test('admin rejection stores its reason and host approval grants landlord capability after both checks pass', async () => {
  let storedReviewReason = '';
  let assignedLandlordRole = false;
  const prisma = {
    verificationSubmission: {
      findUnique: async () => ({
        id: 'host-1',
        userId: 'user-1',
        propertyId: null,
        kind: 'HOST',
        status: 'PENDING',
        evidenceUrls: [],
        details: null,
        user: {
          id: 'user-1',
          fullName: 'Tenant',
          email: 'tenant@example.test',
        },
        property: null,
      }),
    },
    $transaction: async (callback: (transaction: any) => Promise<unknown>) =>
      callback({
        verificationSubmission: {
          updateMany: async ({
            data,
          }: {
            data: { reviewNotes: string | null };
          }) => {
            storedReviewReason = data.reviewNotes ?? '';
            return { count: 1 };
          },
          findFirst: async () => ({ status: 'APPROVED' }),
        },
        user: {
          findUnique: async () => ({ roles: ['TENANT'] }),
          update: async ({ data }: { data: { roles: string[] } }) => {
            assignedLandlordRole = data.roles.includes('LANDLORD');
          },
        },
        landlordProfile: {
          findUnique: async () => ({ isVerified: false }),
          update: async () => undefined,
        },
        property: { updateMany: async () => ({ count: 0 }) },
        notification: { create: async () => undefined },
      }),
  };
  const service = createService(prisma);
  await service.reviewSubmission('admin-1', 'host-1', {
    decision: 'REJECTED',
    reviewNotes: 'Please replace the unclear utility bill.',
  });
  assert.equal(storedReviewReason, 'Please replace the unclear utility bill.');
  await service.reviewSubmission('admin-1', 'host-1', { decision: 'APPROVED' });
  assert.equal(assignedLandlordRole, true);
});

test('property approval is blocked until both identity and host verification are approved', async () => {
  let transactionStarted = false;
  const service = createService({
    user: {
      findUnique: async () => ({
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: new Date(),
      }),
    },
    verificationSubmission: {
      findUnique: async () => ({
        id: 'submission-property',
        userId: 'owner-1',
        propertyId: 'property-1',
        kind: 'PROPERTY',
        status: 'PENDING',
      }),
      findFirst: async ({ where }: { where: { kind: string } }) => ({
        status: where.kind === 'IDENTITY' ? 'APPROVED' : 'REJECTED',
      }),
    },
    $transaction: async () => {
      transactionStarted = true;
    },
  });

  await assert.rejects(
    service.reviewSubmission('admin-1', 'submission-property', {
      decision: 'APPROVED',
      reviewNotes: 'checked',
    }),
    /Identity and host verification must be approved/,
  );
  assert.equal(transactionStarted, false);
});

test('a user cannot submit verification for a property owned by someone else', async () => {
  const service = createService({
    user: {
      findUnique: async () => ({
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: new Date(),
      }),
    },
    property: {
      findUnique: async () => ({
        id: 'property-1',
        ownerId: 'owner-2',
        verificationStatus: 'UNVERIFIED',
      }),
    },
  });

  await assert.rejects(
    service.submitPropertyVerification('user-1', 'property-1', {}),
    /You can only verify your own property/,
  );
});

test('property verification requires private ownership proof and a utility bill', async () => {
  const service = createService({
    user: { findUnique: async () => ({ emailVerifiedAt: new Date() }) },
    property: {
      findUnique: async () => ({
        id: 'property-1',
        ownerId: 'user-1',
        address: 'House 1',
        city: 'Lahore',
        area: 'DHA',
        verificationStatus: 'UNVERIFIED',
        images: Array.from({ length: 5 }, () => ({ altText: null })),
      }),
    },
    verificationSubmission: { findFirst: async () => null },
  });

  await assert.rejects(
    service.submitPropertyVerification(
      'user-1',
      'property-1',
      { isOwner: true },
      [],
    ),
    /Upload the required property documents: ownership proof, utility bill/,
  );
});

test('admin can approve an edited ACTIVE property from the pending review queue', async () => {
  let propertyUpdateWhere: Record<string, any> | undefined;
  let listingUpdated = false;
  const service = createService({
    user: {
      findUnique: async () => ({ emailVerifiedAt: new Date() }),
    },
    verificationSubmission: {
      findFirst: async () => ({ status: VerificationStatus.APPROVED }),
    },
    property: {
      findUnique: async () => ({
        id: 'property-1',
        title: 'Hostel',
        ownerId: 'owner-1',
        status: PropertyStatus.ACTIVE,
        verificationStatus: VerificationStatus.PENDING,
      }),
    },
    $transaction: async (callback: (transaction: any) => Promise<unknown>) =>
      callback({
        property: {
          updateMany: async ({ where }: { where: Record<string, any> }) => {
            propertyUpdateWhere = where;
            return { count: 1 };
          },
        },
        listing: {
          updateMany: async () => {
            listingUpdated = true;
            return { count: 1 };
          },
        },
      }),
  });

  const result = await service.reviewSubmission(
    'admin-1',
    'property:property-1',
    { decision: VerificationStatus.APPROVED },
  );

  assert.equal(result.status, VerificationStatus.APPROVED);
  assert.deepEqual(propertyUpdateWhere?.status, {
    in: [PropertyStatus.PENDING_VERIFICATION, PropertyStatus.ACTIVE],
  });
  assert.equal(listingUpdated, true);
});

test('revoking identity verification invalidates approved property badges and refreshes trust score', async () => {
  let trustScoreRefreshed = false;
  let propertyInvalidated = false;
  const service = createService(
    {
      verificationSubmission: {
        findUnique: async () => ({
          id: 'identity-1',
          userId: 'owner-1',
          propertyId: null,
          kind: 'IDENTITY',
          status: 'APPROVED',
        }),
        updateMany: async () => ({ count: 1 }),
      },
      property: {
        findMany: async () => [{ id: 'property-1' }],
        updateMany: async () => {
          propertyInvalidated = true;
          return { count: 1 };
        },
      },
      $transaction: async (callback: (transaction: any) => Promise<unknown>) =>
        callback({
          user: { findUnique: async () => null },
          landlordProfile: { findUnique: async () => null },
          verificationSubmission: {
            updateMany: async () => ({ count: 1 }),
            findFirst: async () => null,
          },
          property: {
            findMany: async () => [{ id: 'property-1' }],
            updateMany: async () => {
              propertyInvalidated = true;
              return { count: 1 };
            },
          },
        }),
    },
    {
      recalculateForUser: async () => {
        trustScoreRefreshed = true;
      },
    },
  );

  await service.revokeSubmission('admin-1', 'identity-1', {
    reviewNotes: 'Verification evidence was invalidated',
  });
  assert.equal(propertyInvalidated, true);
  assert.equal(trustScoreRefreshed, true);
});

test('listing responses derive the Rentra badge only from approved property verification', async () => {
  const listingService = (verificationStatus: string) =>
    new ListingsService(
      {
        listing: {
          findUnique: async () => ({
            id: 'listing-1',
            property: { verificationStatus },
          }),
        },
      } as any,
      {} as LocationsService,
      { record: async () => undefined } as any,
      { estimateForListing: async () => null } as any,
      { notifyAdmins: async () => ({ notified: 0 }) } as any,
    );

  assert.equal(
    (await listingService('APPROVED').findById('listing-1')).isRentraVerified,
    true,
  );
  assert.equal(
    (await listingService('PENDING').findById('listing-1')).isRentraVerified,
    false,
  );
});
