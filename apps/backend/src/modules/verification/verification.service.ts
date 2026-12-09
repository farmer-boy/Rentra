import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  ListingPublicationStatus,
  ListingStatus,
  NotificationType,
  Prisma,
  PropertyStatus,
  TrustSource,
  VerificationKind,
  VerificationStatus,
} from '@prisma/client';
import { createHmac, randomInt } from 'crypto';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  UploadService,
  type UploadedVerificationDocument,
  type VerificationDocumentFile,
} from '../listings/upload.service';
import { AuditService } from '../audit/audit.service';
import { TrustScoreService } from '../trust-score/trust-score.service';
import { inspectMp4H264 } from './mp4-inspection';
import { CreateVerificationSubmissionDto } from './dto/create-verification-submission.dto';
import { CreatePropertyVerificationDto } from './dto/create-property-verification.dto';
import { ReviewVerificationDto } from './dto/review-verification.dto';
import { RevokeVerificationDto } from './dto/revoke-verification.dto';
import { NotificationsService } from '../notifications/notifications.service';

const PHONE_CODE_TTL_MS = 10 * 60 * 1000;
const PHONE_CODE_ATTEMPT_LIMIT = 5;
const PHONE_CODE_SEND_LIMIT = 3;
const PHONE_CODE_SEND_WINDOW_MS = 15 * 60 * 1000;
const PENDING_PROPERTY_QUEUE_PREFIX = 'property:';
const PRIVATE_DOCUMENT_MARKER = 'rentra-private-verification-v1:';
const PRIVATE_DOCUMENT_TTL_SECONDS = 5 * 60;

type VerificationDocumentType =
  | 'CNIC_FRONT'
  | 'CNIC_BACK'
  | 'CNIC_SELFIE'
  | 'IDENTITY_VIDEO'
  | 'OWNERSHIP_PROOF'
  | 'UTILITY_BILL'
  | 'AUTHORIZATION_LETTER'
  | 'OWNER_CNIC';

type StoredVerificationDocument = UploadedVerificationDocument & {
  version: 1;
};

@Injectable()
export class VerificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly trustScoreService: TrustScoreService,
    private readonly auditService: AuditService,
    private readonly uploadService: UploadService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async sendPhoneCode(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, phone: true, phoneVerifiedAt: true },
    });
    if (!user) throw new NotFoundException('User not found');
    if (user.phoneVerifiedAt) {
      return { message: 'Phone number is already verified' };
    }
    if (!/^\+[1-9]\d{7,14}$/.test(user.phone)) {
      throw new BadRequestException(
        'Phone number must use international E.164 format before verification',
      );
    }

    const now = new Date();
    const sentRecently = await this.prisma.verificationChallenge.count({
      where: {
        userId,
        kind: 'PHONE',
        createdAt: { gte: new Date(now.getTime() - PHONE_CODE_SEND_WINDOW_MS) },
      },
    });
    if (sentRecently >= PHONE_CODE_SEND_LIMIT) {
      throw new HttpException(
        'Too many phone verification codes requested. Try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const challenge = await this.prisma.verificationChallenge.create({
      data: {
        userId,
        kind: 'PHONE',
        target: user.phone,
        tokenHash: this.hashPhoneCode(userId, code),
        expiresAt: new Date(now.getTime() + PHONE_CODE_TTL_MS),
      },
    });

    try {
      await this.deliverPhoneCode(user.phone, code);
    } catch (error) {
      await this.prisma.verificationChallenge.delete({
        where: { id: challenge.id },
      });
      throw error;
    }

    return { message: 'Phone verification code sent' };
  }

  async verifyPhone(userId: string, code: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, phone: true, phoneVerifiedAt: true },
    });
    if (!user) throw new NotFoundException('User not found');
    if (user.phoneVerifiedAt) {
      return { message: 'Phone number is already verified' };
    }

    const now = new Date();
    const challenge = await this.prisma.verificationChallenge.findFirst({
      where: {
        userId,
        kind: 'PHONE',
        target: user.phone,
        consumedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!challenge || challenge.expiresAt <= now) {
      throw new BadRequestException(
        'Phone verification code is invalid or expired',
      );
    }
    if (challenge.attempts >= PHONE_CODE_ATTEMPT_LIMIT) {
      throw new HttpException(
        'Too many incorrect codes. Request a new verification code.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const attempt = await this.prisma.verificationChallenge.updateMany({
      where: {
        id: challenge.id,
        consumedAt: null,
        attempts: { lt: PHONE_CODE_ATTEMPT_LIMIT },
        expiresAt: { gt: now },
      },
      data: { attempts: { increment: 1 } },
    });
    if (attempt.count !== 1) {
      throw new BadRequestException(
        'Phone verification code is invalid or expired',
      );
    }
    if (challenge.tokenHash !== this.hashPhoneCode(userId, code)) {
      throw new BadRequestException('Phone verification code is incorrect');
    }

    await this.prisma.$transaction(async (transaction) => {
      const consumed = await transaction.verificationChallenge.updateMany({
        where: { id: challenge.id, consumedAt: null, expiresAt: { gt: now } },
        data: { consumedAt: now },
      });
      if (consumed.count !== 1) {
        throw new ConflictException(
          'Phone verification code has already been used',
        );
      }
      const verified = await transaction.user.updateMany({
        where: { id: userId, phone: user.phone, phoneVerifiedAt: null },
        data: { phoneVerifiedAt: now },
      });
      if (verified.count !== 1) {
        throw new ConflictException(
          'Phone number changed during verification; request a new code',
        );
      }
    });

    await this.trustScoreService.recalculateForUser(
      userId,
      TrustSource.VERIFICATION,
      'Phone verification completed',
    );
    return { message: 'Phone number verified successfully' };
  }

  async submitUserVerification(
    userId: string,
    dto: CreateVerificationSubmissionDto,
    files: VerificationDocumentFile[] = [],
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        roles: true,
      },
    });
    if (!user) throw new NotFoundException('User not found');
    await this.assertContactVerified(userId);
    await this.assertSubmissionAllowed(userId, dto.kind);

    const documentFields = this.validateAccountDocuments(dto, files);
    const uploadedDocuments: UploadedVerificationDocument[] = [];

    try {
      for (const [documentType, file] of documentFields) {
        uploadedDocuments.push(
          await this.uploadService.uploadVerificationDocument(
            userId,
            documentType,
            file,
          ),
        );
      }
      const submission = await this.prisma.$transaction(async (transaction) => {
        if (dto.kind === 'HOST') {
          await transaction.landlordProfile.upsert({
            where: { userId },
            create: { userId, displayName: user.fullName },
            update: {},
          });
        }
        const created = await transaction.verificationSubmission.create({
          data: {
            userId,
            kind: dto.kind,
            activeKey: `${userId}:${dto.kind}`,
            ...(dto.kind === 'HOST'
              ? {
                  details: {
                    propertyAddress: dto.propertyAddress!.trim(),
                    isOwner: dto.isOwner,
                  } as Prisma.InputJsonValue,
                }
              : {}),
            evidenceUrls: uploadedDocuments.map((document) =>
              this.encodePrivateDocument(document),
            ),
          },
          select: {
            id: true,
            kind: true,
            status: true,
            submittedAt: true,
          },
        });
        await this.auditService.record(transaction, {
          actorId: userId,
          actorRole:
            dto.kind === 'HOST'
              ? user.roles.includes('LANDLORD')
                ? 'LANDLORD'
                : 'TENANT'
              : 'USER',
          entityType: 'USER',
          entityId: userId,
          action: `${dto.kind}_VERIFICATION_SUBMITTED`,
          newStatus: VerificationStatus.PENDING,
        });
        return created;
      });
      await this.notificationsService.notifyAdmins({
        title: `${dto.kind === 'HOST' ? 'Host' : 'Identity'} verification submitted`,
        message: `${user.fullName} submitted a ${dto.kind.toLowerCase()} verification for admin review.`,
        href: '/admin/verification',
        event: `${dto.kind}_VERIFICATION_SUBMITTED`,
        entityId: submission.id,
      });
      return submission;
    } catch (error) {
      await Promise.allSettled(
        uploadedDocuments.map((document) =>
          this.uploadService.deleteVerificationDocument(document),
        ),
      );
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'A verification submission is already pending',
        );
      }
      throw error;
    }
  }

  async submitPropertyVerification(
    userId: string,
    propertyId: string,
    dto: CreatePropertyVerificationDto,
    files: VerificationDocumentFile[] = [],
  ) {
    await this.assertContactVerified(userId);
    const property = await this.prisma.property.findUnique({
      where: { id: propertyId },
      select: {
        id: true,
        ownerId: true,
        address: true,
        city: true,
        area: true,
        verificationStatus: true,
        images: { select: { altText: true } },
      },
    });
    if (!property) throw new NotFoundException('Property not found');
    if (property.ownerId !== userId) {
      throw new ForbiddenException('You can only verify your own property');
    }
    if (property.verificationStatus === VerificationStatus.APPROVED) {
      throw new ConflictException('Property is already verified');
    }
    if (property.images.length < 5 || property.images.length > 15) {
      throw new BadRequestException(
        'Property verification needs 5 to 15 photos.',
      );
    }
    const documentFields = this.validatePropertyDocuments(dto, files);
    const existing = await this.prisma.verificationSubmission.findFirst({
      where: {
        propertyId,
        kind: VerificationKind.PROPERTY,
        status: VerificationStatus.PENDING,
      },
      select: { id: true, evidenceUrls: true },
    });
    const existingHasReadableEvidence = Boolean(
      existing?.evidenceUrls.some(
        (value) =>
          this.decodePrivateDocument(value) || /^https:\/\//i.test(value),
      ),
    );
    if (existing && existingHasReadableEvidence) {
      throw new ConflictException(
        'A property verification submission is already pending',
      );
    }

    const uploadedDocuments: UploadedVerificationDocument[] = [];
    try {
      for (const [documentType, file] of documentFields) {
        uploadedDocuments.push(
          await this.uploadService.uploadVerificationDocument(
            userId,
            documentType,
            file,
          ),
        );
      }
      const submission = await this.prisma.$transaction(async (transaction) => {
        const details = {
          ...(dto.details ?? {}),
          propertyAddress: property.address,
          city: property.city,
          area: property.area,
          isOwner: dto.isOwner,
        } as Prisma.InputJsonValue;
        const evidenceUrls = uploadedDocuments.map((document) =>
          this.encodePrivateDocument(document),
        );
        const submission = existing
          ? await transaction.verificationSubmission.update({
              where: { id: existing.id },
              data: { details, evidenceUrls, submittedAt: new Date() },
              select: { id: true, kind: true, status: true, submittedAt: true },
            })
          : await transaction.verificationSubmission.create({
              data: {
                userId,
                propertyId,
                kind: VerificationKind.PROPERTY,
                activeKey: `${propertyId}:PROPERTY`,
                details,
                evidenceUrls,
              },
              select: { id: true, kind: true, status: true, submittedAt: true },
            });
        await transaction.property.update({
          where: { id: propertyId },
          data: { verificationStatus: VerificationStatus.PENDING },
        });
        await this.auditService.record(transaction, {
          actorId: userId,
          actorRole: 'LANDLORD',
          entityType: 'PROPERTY',
          entityId: propertyId,
          action: 'PROPERTY_VERIFICATION_SUBMITTED',
          newStatus: VerificationStatus.PENDING,
        });
        return submission;
      });
      await this.notificationsService.notifyAdmins({
        title: 'Property verification submitted',
        message:
          'A property verification submission is ready for admin review.',
        href: '/admin/verification',
        event: 'PROPERTY_VERIFICATION_SUBMITTED',
        entityId: submission.id,
      });
      return submission;
    } catch (error) {
      await Promise.allSettled(
        uploadedDocuments.map((document) =>
          this.uploadService.deleteVerificationDocument(document),
        ),
      );
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'A property verification submission is already pending',
        );
      }
      throw error;
    }
  }

  async getMySubmissions(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) throw new NotFoundException('User not found');
    const [submissions, properties] = await Promise.all([
      this.prisma.verificationSubmission.findMany({
        where: { userId },
        orderBy: { submittedAt: 'desc' },
        select: {
          id: true,
          kind: true,
          status: true,
          propertyId: true,
          reviewNotes: true,
          evidenceUrls: true,
          submittedAt: true,
          reviewedAt: true,
        },
      }),
      this.prisma.property.findMany({
        where: { ownerId: userId },
        select: { id: true, title: true, verificationStatus: true },
      }),
    ]);
    return {
      submissions: submissions.map(({ evidenceUrls, ...submission }) => ({
        ...submission,
        evidenceCount: evidenceUrls.filter(
          (value) =>
            this.decodePrivateDocument(value) || /^https:\/\//i.test(value),
        ).length,
      })),
      properties,
    };
  }

  async listPendingSubmissions() {
    const [submissions, pendingProperties] = await Promise.all([
      this.prisma.verificationSubmission.findMany({
        where: { status: VerificationStatus.PENDING },
        orderBy: { submittedAt: 'asc' },
        select: {
          id: true,
          kind: true,
          status: true,
          submittedAt: true,
          user: { select: { id: true, fullName: true, email: true } },
          property: { select: { id: true, title: true } },
        },
      }),
      this.prisma.property.findMany({
        where: {
          status: {
            in: [PropertyStatus.PENDING_VERIFICATION, PropertyStatus.ACTIVE],
          },
          verificationStatus: {
            in: [VerificationStatus.UNVERIFIED, VerificationStatus.PENDING],
          },
          verificationSubmissions: {
            none: {
              kind: VerificationKind.PROPERTY,
              status: VerificationStatus.PENDING,
            },
          },
        },
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          title: true,
          createdAt: true,
          owner: { select: { id: true, fullName: true, email: true } },
        },
      }),
    ]);

    return [
      ...submissions,
      ...pendingProperties.map((property) => ({
        id: `${PENDING_PROPERTY_QUEUE_PREFIX}${property.id}`,
        kind: VerificationKind.PROPERTY,
        status: VerificationStatus.PENDING,
        submittedAt: property.createdAt,
        user: property.owner,
        property: { id: property.id, title: property.title },
      })),
    ].sort(
      (first, second) =>
        first.submittedAt.getTime() - second.submittedAt.getTime(),
    );
  }

  async getSubmissionForAdmin(id: string) {
    if (id.startsWith(PENDING_PROPERTY_QUEUE_PREFIX)) {
      const propertyId = id.slice(PENDING_PROPERTY_QUEUE_PREFIX.length);
      const property = await this.prisma.property.findUnique({
        where: { id: propertyId },
        include: {
          owner: {
            select: {
              id: true,
              fullName: true,
              email: true,
              phone: true,
              emailVerifiedAt: true,
              phoneVerifiedAt: true,
            },
          },
          images: {
            select: { url: true, altText: true, sortOrder: true },
            orderBy: { sortOrder: 'asc' },
          },
          amenities: { include: { amenity: { select: { name: true } } } },
          listings: {
            take: 1,
            orderBy: { createdAt: 'desc' },
            include: {
              images: {
                select: { url: true, altText: true, sortOrder: true },
                orderBy: { sortOrder: 'asc' },
              },
              amenities: { include: { amenity: { select: { name: true } } } },
              hostelDetails: true,
              hostelRooms: {
                orderBy: { roomNumber: 'asc' },
                select: {
                  id: true,
                  roomNumber: true,
                  capacity: true,
                  availableBeds: true,
                },
              },
            },
          },
        },
      });
      if (
        !property ||
        (property.status !== PropertyStatus.PENDING_VERIFICATION &&
          property.status !== PropertyStatus.ACTIVE) ||
        (property.verificationStatus !== VerificationStatus.PENDING &&
          property.verificationStatus !== VerificationStatus.UNVERIFIED)
      ) {
        throw new NotFoundException(
          'Pending property verification was not found',
        );
      }
      const latestPropertySubmission =
        await this.prisma.verificationSubmission.findFirst({
          where: { propertyId, kind: VerificationKind.PROPERTY },
          orderBy: { submittedAt: 'desc' },
          select: { status: true, evidenceUrls: true },
        });
      const storedEvidenceUrls = latestPropertySubmission?.evidenceUrls ?? [];
      let storedDocuments = storedEvidenceUrls
        .map((value) => this.decodePrivateDocument(value))
        .filter((value): value is StoredVerificationDocument => value !== null);
      const legacyEvidenceUrls = storedEvidenceUrls.filter(
        (value) => !this.decodePrivateDocument(value),
      );
      let evidenceSource: 'PROPERTY' | 'LANDLORD' | null =
        storedDocuments.length || legacyEvidenceUrls.length ? 'PROPERTY' : null;
      let evidenceStatus = latestPropertySubmission?.status ?? null;
      let evidenceAddress: string | null = null;
      let evidenceAddressMatches: boolean | null = null;
      if (!storedDocuments.length && !legacyEvidenceUrls.length) {
        const matchingHostEvidence = await this.findMatchingLandlordEvidence(
          property.ownerId,
          [property.address, property.area, property.city],
        );
        if (matchingHostEvidence) {
          storedDocuments = matchingHostEvidence.documents;
          evidenceSource = 'LANDLORD';
          evidenceStatus = matchingHostEvidence.status;
          evidenceAddress = matchingHostEvidence.address;
          evidenceAddressMatches = matchingHostEvidence.addressMatches;
        }
      }
      const expiresAt =
        Math.floor(Date.now() / 1000) + PRIVATE_DOCUMENT_TTL_SECONDS;
      const documents = storedDocuments.map((document) => ({
        documentType: document.documentType,
        mimeType: document.mimeType,
        url: this.uploadService.createVerificationDocumentUrl(
          document,
          expiresAt,
        ),
        expiresAt: new Date(expiresAt * 1000).toISOString(),
      }));
      return {
        id,
        kind: VerificationKind.PROPERTY,
        status: VerificationStatus.PENDING,
        evidenceStatus,
        evidenceSource,
        evidenceAddress,
        evidenceAddressMatches,
        submittedAt: property.createdAt,
        user: property.owner,
        property,
        details: {
          description: property.description,
          propertyType: property.propertyType,
          rentalMode: property.rentalMode,
          price: property.price,
          bedrooms: property.bedrooms,
          bathrooms: property.bathrooms,
          area: property.area,
          city: property.city,
          address: property.address,
        },
        evidenceUrls: legacyEvidenceUrls,
        documents,
      };
    }

    const submission = await this.prisma.verificationSubmission.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            emailVerifiedAt: true,
            phoneVerifiedAt: true,
          },
        },
        property: {
          include: {
            owner: {
              select: {
                id: true,
                fullName: true,
                isVerified: true,
                trustScore: true,
              },
            },
            images: {
              select: { url: true, altText: true, sortOrder: true },
              orderBy: { sortOrder: 'asc' },
            },
            amenities: { include: { amenity: { select: { name: true } } } },
            listings: {
              take: 1,
              orderBy: { createdAt: 'desc' },
              include: {
                images: {
                  select: { url: true, altText: true, sortOrder: true },
                  orderBy: { sortOrder: 'asc' },
                },
                amenities: { include: { amenity: { select: { name: true } } } },
                hostelDetails: true,
                hostelRooms: {
                  orderBy: { roomNumber: 'asc' },
                  select: {
                    id: true,
                    roomNumber: true,
                    capacity: true,
                    availableBeds: true,
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!submission)
      throw new NotFoundException('Verification submission not found');

    const storedEvidenceUrls = submission.evidenceUrls ?? [];
    let storedDocuments = storedEvidenceUrls
      .map((value) => this.decodePrivateDocument(value))
      .filter((value): value is StoredVerificationDocument => value !== null);
    const legacyEvidenceUrls = storedEvidenceUrls.filter(
      (value) => !this.decodePrivateDocument(value),
    );
    let evidenceSource: 'PROPERTY' | 'LANDLORD' | null =
      storedDocuments.length || legacyEvidenceUrls.length ? 'PROPERTY' : null;
    let evidenceStatus: VerificationStatus | null = submission.status;
    let evidenceAddress: string | null = null;
    let evidenceAddressMatches: boolean | null = null;
    if (
      submission.kind === VerificationKind.PROPERTY &&
      !storedDocuments.length &&
      !legacyEvidenceUrls.length &&
      submission.property
    ) {
      const matchingHostEvidence = await this.findMatchingLandlordEvidence(
        submission.userId,
        [
          submission.property.address,
          submission.property.area,
          submission.property.city,
        ],
      );
      if (matchingHostEvidence) {
        storedDocuments = matchingHostEvidence.documents;
        evidenceSource = 'LANDLORD';
        evidenceStatus = matchingHostEvidence.status;
        evidenceAddress = matchingHostEvidence.address;
        evidenceAddressMatches = matchingHostEvidence.addressMatches;
      }
    }
    const expiresAt =
      Math.floor(Date.now() / 1000) + PRIVATE_DOCUMENT_TTL_SECONDS;
    const documents = storedDocuments.map((document) => ({
      documentType: document.documentType,
      mimeType: document.mimeType,
      url: this.uploadService.createVerificationDocumentUrl(
        document,
        expiresAt,
      ),
      expiresAt: new Date(expiresAt * 1000).toISOString(),
    }));

    let duplicatePropertyAddressAccounts: Array<{
      fullName: string;
      email: string;
    }> = [];
    const propertyAddress =
      typeof submission.details === 'object' &&
      submission.details !== null &&
      !Array.isArray(submission.details) &&
      'propertyAddress' in submission.details &&
      typeof submission.details.propertyAddress === 'string'
        ? submission.details.propertyAddress.trim().toLocaleLowerCase()
        : '';
    if (submission.kind === VerificationKind.HOST && propertyAddress) {
      const otherHostSubmissions =
        await this.prisma.verificationSubmission.findMany({
          where: {
            userId: { not: submission.userId },
            kind: VerificationKind.HOST,
            status: {
              in: [VerificationStatus.PENDING, VerificationStatus.APPROVED],
            },
          },
          select: {
            details: true,
            user: { select: { fullName: true, email: true } },
          },
        });
      duplicatePropertyAddressAccounts = otherHostSubmissions
        .filter((candidate) => {
          const details = candidate.details;
          return (
            typeof details === 'object' &&
            details !== null &&
            !Array.isArray(details) &&
            'propertyAddress' in details &&
            typeof details.propertyAddress === 'string' &&
            details.propertyAddress.trim().toLocaleLowerCase() ===
              propertyAddress
          );
        })
        .map((candidate) => candidate.user);
    }

    return {
      ...submission,
      evidenceStatus,
      evidenceSource,
      evidenceAddress,
      evidenceAddressMatches,
      evidenceUrls: legacyEvidenceUrls,
      documents,
      duplicatePropertyAddressAccounts,
    };
  }

  async getPrivateDocumentForAdmin(id: string, index: number) {
    if (!Number.isSafeInteger(index) || index < 0) {
      throw new BadRequestException('Invalid verification document index');
    }

    let documents: StoredVerificationDocument[] = [];
    if (id.startsWith(PENDING_PROPERTY_QUEUE_PREFIX)) {
      const propertyId = id.slice(PENDING_PROPERTY_QUEUE_PREFIX.length);
      const property = await this.prisma.property.findUnique({
        where: { id: propertyId },
        select: { ownerId: true, address: true, area: true, city: true },
      });
      if (!property) throw new NotFoundException('Property not found');
      const submission = await this.prisma.verificationSubmission.findFirst({
        where: { propertyId, kind: VerificationKind.PROPERTY },
        orderBy: { submittedAt: 'desc' },
        select: { evidenceUrls: true },
      });
      documents = (submission?.evidenceUrls ?? [])
        .map((value) => this.decodePrivateDocument(value))
        .filter((value): value is StoredVerificationDocument => value !== null);
      if (!documents.length) {
        const hostEvidence = await this.findMatchingLandlordEvidence(
          property.ownerId,
          [property.address, property.area, property.city],
        );
        documents = hostEvidence?.documents ?? [];
      }
    } else {
      const submission = await this.prisma.verificationSubmission.findUnique({
        where: { id },
        select: {
          userId: true,
          kind: true,
          propertyId: true,
          evidenceUrls: true,
          property: { select: { address: true, area: true, city: true } },
        },
      });
      if (!submission)
        throw new NotFoundException('Verification submission not found');
      documents = submission.evidenceUrls
        .map((value) => this.decodePrivateDocument(value))
        .filter((value): value is StoredVerificationDocument => value !== null);
      if (
        !documents.length &&
        submission.kind === VerificationKind.PROPERTY &&
        submission.property
      ) {
        const hostEvidence = await this.findMatchingLandlordEvidence(
          submission.userId,
          [
            submission.property.address,
            submission.property.area,
            submission.property.city,
          ],
        );
        documents = hostEvidence?.documents ?? [];
      }
    }

    const document = documents[index];
    if (!document)
      throw new NotFoundException('Verification document not found');
    let response: Response;
    try {
      const expiresAt =
        Math.floor(Date.now() / 1000) + PRIVATE_DOCUMENT_TTL_SECONDS;
      const signedUrl = this.uploadService.createVerificationDocumentUrl(
        document,
        expiresAt,
      );
      response = await fetch(signedUrl, {
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      throw new ServiceUnavailableException(
        'The private verification document could not be loaded',
      );
    }
    if (!response.ok) {
      throw new ServiceUnavailableException(
        'The private verification document could not be loaded',
      );
    }
    const safeType = document.documentType
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-');
    const extension =
      document.format.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'bin';
    return {
      buffer: Buffer.from(await response.arrayBuffer()),
      mimeType: document.mimeType,
      fileName: `${safeType}.${extension}`,
    };
  }

  async reviewSubmission(
    adminId: string,
    submissionId: string,
    dto: ReviewVerificationDto,
  ) {
    const reviewNotes = dto.reviewNotes?.trim() ?? '';
    if (dto.decision === VerificationStatus.REJECTED && !reviewNotes) {
      throw new BadRequestException(
        'A reason is required to reject verification',
      );
    }
    if (submissionId.startsWith(PENDING_PROPERTY_QUEUE_PREFIX)) {
      return this.reviewPendingProperty(
        adminId,
        submissionId.slice(PENDING_PROPERTY_QUEUE_PREFIX.length),
        submissionId,
        dto,
      );
    }

    const submission = await this.prisma.verificationSubmission.findUnique({
      where: { id: submissionId },
      select: {
        id: true,
        userId: true,
        propertyId: true,
        kind: true,
        status: true,
      },
    });
    if (!submission)
      throw new NotFoundException('Verification submission not found');
    if (submission.status !== VerificationStatus.PENDING) {
      throw new ConflictException(
        'Verification submission has already been reviewed',
      );
    }

    if (
      submission.kind === VerificationKind.PROPERTY &&
      dto.decision === VerificationStatus.APPROVED
    ) {
      await this.assertHostAndIdentityApproved(submission.userId);
    }

    const nextStatus = dto.decision as VerificationStatus;
    await this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.verificationSubmission.updateMany({
        where: {
          id: submission.id,
          status: VerificationStatus.PENDING,
        },
        data: {
          status: nextStatus,
          activeKey: null,
          reviewerId: adminId,
          reviewNotes: reviewNotes || null,
          reviewedAt: new Date(),
        },
      });
      if (updated.count !== 1) {
        throw new ConflictException(
          'Verification submission has already been reviewed',
        );
      }

      if (
        submission.kind === VerificationKind.PROPERTY &&
        submission.propertyId
      ) {
        await transaction.property.update({
          where: { id: submission.propertyId },
          data: {
            verificationStatus: nextStatus,
            status:
              nextStatus === VerificationStatus.APPROVED
                ? PropertyStatus.ACTIVE
                : PropertyStatus.REJECTED,
          },
        });
        await transaction.listing.updateMany({
          where: { propertyId: submission.propertyId },
          data:
            nextStatus === VerificationStatus.APPROVED
              ? {
                  status: ListingStatus.PUBLISHED,
                  publicationStatus: ListingPublicationStatus.PUBLISHED,
                }
              : {
                  status: ListingStatus.REMOVED,
                  publicationStatus: ListingPublicationStatus.UNPUBLISHED,
                },
        });
        await this.auditService.record(transaction, {
          actorId: adminId,
          actorRole: 'ADMIN',
          entityType: 'PROPERTY',
          entityId: submission.propertyId,
          action: `PROPERTY_VERIFICATION_${nextStatus}`,
          previousStatus: VerificationStatus.PENDING,
          newStatus: nextStatus,
          reason: reviewNotes || undefined,
        });
      } else {
        await this.auditService.record(transaction, {
          actorId: adminId,
          actorRole: 'ADMIN',
          entityType: 'USER',
          entityId: submission.userId,
          action: `${submission.kind}_VERIFICATION_${nextStatus}`,
          previousStatus: VerificationStatus.PENDING,
          newStatus: nextStatus,
          reason: reviewNotes || undefined,
        });
        if (nextStatus === VerificationStatus.REJECTED) {
          await transaction.property.updateMany({
            where: {
              ownerId: submission.userId,
              verificationStatus: VerificationStatus.APPROVED,
            },
            data: { verificationStatus: VerificationStatus.UNVERIFIED },
          });
        }
        if (
          submission.kind === VerificationKind.HOST ||
          submission.kind === VerificationKind.IDENTITY
        ) {
          await this.syncLandlordWorkspaceAccess(
            transaction,
            submission.userId,
          );
        }
      }

      await transaction.notification.create({
        data: {
          userId: submission.userId,
          type: NotificationType.VERIFICATION,
          title: `${submission.kind === VerificationKind.PROPERTY ? 'Property' : submission.kind === VerificationKind.HOST ? 'Landlord' : 'Identity'} verification ${nextStatus.toLowerCase()}`,
          message:
            reviewNotes ||
            `Your ${submission.kind.toLowerCase()} verification was approved.`,
          data: {
            submissionId: submission.id,
            propertyId: submission.propertyId,
            kind: submission.kind,
            href:
              submission.kind === VerificationKind.PROPERTY
                ? '/dashboard/properties'
                : submission.kind === VerificationKind.HOST
                  ? '/dashboard/host-verification'
                  : '/dashboard/profile',
          },
        },
      });
    });

    if (submission.kind === VerificationKind.IDENTITY) {
      await this.trustScoreService.recalculateForUser(
        submission.userId,
        TrustSource.VERIFICATION,
        `Identity verification ${nextStatus.toLowerCase()}`,
      );
    }
    return this.getSubmissionForAdmin(submission.id);
  }

  async revokeSubmission(
    adminId: string,
    submissionId: string,
    dto: RevokeVerificationDto,
  ) {
    const submission = await this.prisma.verificationSubmission.findUnique({
      where: { id: submissionId },
      select: {
        id: true,
        userId: true,
        propertyId: true,
        kind: true,
        status: true,
      },
    });
    if (!submission)
      throw new NotFoundException('Verification submission not found');
    if (submission.status !== VerificationStatus.APPROVED) {
      throw new ConflictException(
        'Only an approved verification can be revoked',
      );
    }

    await this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.verificationSubmission.updateMany({
        where: {
          id: submission.id,
          status: VerificationStatus.APPROVED,
        },
        data: {
          status: VerificationStatus.REJECTED,
          activeKey: null,
          reviewerId: adminId,
          reviewNotes: dto.reviewNotes,
          reviewedAt: new Date(),
        },
      });
      if (updated.count !== 1) {
        throw new ConflictException('Verification was changed concurrently');
      }

      if (
        submission.kind === VerificationKind.PROPERTY &&
        submission.propertyId
      ) {
        await transaction.property.update({
          where: { id: submission.propertyId },
          data: { verificationStatus: VerificationStatus.REJECTED },
        });
        await this.auditService.record(transaction, {
          actorId: adminId,
          actorRole: 'ADMIN',
          entityType: 'PROPERTY',
          entityId: submission.propertyId,
          action: 'PROPERTY_VERIFICATION_REVOKED',
          previousStatus: VerificationStatus.APPROVED,
          newStatus: VerificationStatus.REJECTED,
          reason: dto.reviewNotes,
        });
      } else {
        const approvedProperties = await transaction.property.findMany({
          where: {
            ownerId: submission.userId,
            verificationStatus: VerificationStatus.APPROVED,
          },
          select: { id: true },
        });
        await transaction.property.updateMany({
          where: {
            ownerId: submission.userId,
            verificationStatus: VerificationStatus.APPROVED,
          },
          data: { verificationStatus: VerificationStatus.UNVERIFIED },
        });
        await this.auditService.record(transaction, {
          actorId: adminId,
          actorRole: 'ADMIN',
          entityType: 'USER',
          entityId: submission.userId,
          action: `${submission.kind}_VERIFICATION_REVOKED`,
          previousStatus: VerificationStatus.APPROVED,
          newStatus: VerificationStatus.REJECTED,
          reason: dto.reviewNotes,
        });
        for (const property of approvedProperties) {
          await this.auditService.record(transaction, {
            actorId: adminId,
            actorRole: 'ADMIN',
            entityType: 'PROPERTY',
            entityId: property.id,
            action: 'PROPERTY_VERIFICATION_REVOKED',
            previousStatus: VerificationStatus.APPROVED,
            newStatus: VerificationStatus.UNVERIFIED,
            reason: 'Owner verification was revoked',
          });
        }
        if (
          submission.kind === VerificationKind.HOST ||
          submission.kind === VerificationKind.IDENTITY
        ) {
          await this.syncLandlordWorkspaceAccess(
            transaction,
            submission.userId,
          );
        }
      }
    });

    if (submission.kind === VerificationKind.IDENTITY) {
      await this.trustScoreService.recalculateForUser(
        submission.userId,
        TrustSource.VERIFICATION,
        'Identity verification revoked',
      );
    }
    return this.getSubmissionForAdmin(submission.id);
  }

  private async assertSubmissionAllowed(
    userId: string,
    kind: 'IDENTITY' | 'HOST',
  ) {
    const latest = await this.prisma.verificationSubmission.findFirst({
      where: { userId, kind },
      orderBy: { submittedAt: 'desc' },
      select: { status: true },
    });
    if (
      latest?.status === VerificationStatus.PENDING ||
      latest?.status === VerificationStatus.APPROVED
    ) {
      throw new ConflictException(
        latest.status === VerificationStatus.PENDING
          ? 'A verification submission is already pending'
          : 'This verification has already been approved',
      );
    }
  }

  private async assertHostAndIdentityApproved(userId: string) {
    await this.assertContactVerified(userId);
    const [identity, host] = await Promise.all([
      this.prisma.verificationSubmission.findFirst({
        where: { userId, kind: VerificationKind.IDENTITY },
        orderBy: { submittedAt: 'desc' },
        select: { status: true },
      }),
      this.prisma.verificationSubmission.findFirst({
        where: { userId, kind: VerificationKind.HOST },
        orderBy: { submittedAt: 'desc' },
        select: { status: true },
      }),
    ]);
    if (
      identity?.status !== VerificationStatus.APPROVED ||
      host?.status !== VerificationStatus.APPROVED
    ) {
      throw new ForbiddenException(
        'Identity and host verification must be approved before property approval',
      );
    }
  }

  private async syncLandlordWorkspaceAccess(
    transaction: Prisma.TransactionClient,
    userId: string,
  ) {
    const [user, landlordProfile, identity, host] = await Promise.all([
      transaction.user.findUnique({
        where: { id: userId },
        select: { roles: true },
      }),
      transaction.landlordProfile.findUnique({
        where: { userId },
        select: { isVerified: true },
      }),
      transaction.verificationSubmission.findFirst({
        where: { userId, kind: VerificationKind.IDENTITY },
        orderBy: { submittedAt: 'desc' },
        select: { status: true },
      }),
      transaction.verificationSubmission.findFirst({
        where: { userId, kind: VerificationKind.HOST },
        orderBy: { submittedAt: 'desc' },
        select: { status: true },
      }),
    ]);
    if (!user || !landlordProfile) return;

    const verified =
      identity?.status === VerificationStatus.APPROVED &&
      host?.status === VerificationStatus.APPROVED;
    if (verified) {
      await transaction.landlordProfile.update({
        where: { userId },
        data: { isVerified: true },
      });
      if (!user.roles.includes('LANDLORD')) {
        await transaction.user.update({
          where: { id: userId },
          data: { roles: [...user.roles, 'LANDLORD'] },
        });
      }
      return;
    }

    if (landlordProfile.isVerified) {
      await transaction.landlordProfile.update({
        where: { userId },
        data: { isVerified: false },
      });
      await transaction.user.update({
        where: { id: userId },
        data: { roles: user.roles.filter((role) => role !== 'LANDLORD') },
      });
    }
  }

  private async assertContactVerified(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { emailVerifiedAt: true },
    });
    if (!user) throw new NotFoundException('User not found');
    if (!user.emailVerifiedAt) {
      throw new ForbiddenException(
        'Verify your email before submitting verification evidence',
      );
    }
  }

  private async reviewPendingProperty(
    adminId: string,
    propertyId: string,
    queueId: string,
    dto: ReviewVerificationDto,
  ) {
    const reviewNotes = dto.reviewNotes?.trim() ?? '';
    if (dto.decision === VerificationStatus.REJECTED && !reviewNotes) {
      throw new BadRequestException(
        'A reason is required to reject verification',
      );
    }
    const property = await this.prisma.property.findUnique({
      where: { id: propertyId },
      select: {
        id: true,
        title: true,
        ownerId: true,
        status: true,
        verificationStatus: true,
      },
    });
    if (
      !property ||
      (property.status !== PropertyStatus.PENDING_VERIFICATION &&
        property.status !== PropertyStatus.ACTIVE) ||
      (property.verificationStatus !== VerificationStatus.PENDING &&
        property.verificationStatus !== VerificationStatus.UNVERIFIED)
    ) {
      throw new NotFoundException(
        'Pending property verification was not found',
      );
    }
    if (dto.decision === VerificationStatus.APPROVED) {
      await this.assertHostAndIdentityApproved(property.ownerId);
    }

    const nextStatus = dto.decision as VerificationStatus;
    await this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.property.updateMany({
        where: {
          id: property.id,
          status: {
            in: [PropertyStatus.PENDING_VERIFICATION, PropertyStatus.ACTIVE],
          },
          verificationStatus: property.verificationStatus,
        },
        data: {
          verificationStatus: nextStatus,
          status:
            nextStatus === VerificationStatus.APPROVED
              ? PropertyStatus.ACTIVE
              : PropertyStatus.REJECTED,
        },
      });
      if (updated.count !== 1) {
        throw new ConflictException(
          'Property changed before the review was saved',
        );
      }
      await transaction.listing.updateMany({
        where: { propertyId: property.id },
        data:
          nextStatus === VerificationStatus.APPROVED
            ? {
                status: ListingStatus.PUBLISHED,
                publicationStatus: ListingPublicationStatus.PUBLISHED,
              }
            : {
                status: ListingStatus.REMOVED,
                publicationStatus: ListingPublicationStatus.UNPUBLISHED,
              },
      });
      await this.auditService.record(transaction, {
        actorId: adminId,
        actorRole: 'ADMIN',
        entityType: 'PROPERTY',
        entityId: property.id,
        action: `PROPERTY_VERIFICATION_${nextStatus}`,
        previousStatus: property.verificationStatus,
        newStatus: nextStatus,
        reason: reviewNotes || undefined,
      });
    });
    return { id: queueId, kind: VerificationKind.PROPERTY, status: nextStatus };
  }

  private validateEvidenceUrls(urls?: string[]) {
    const evidenceUrls = urls ?? [];
    if (evidenceUrls.length > 10) {
      throw new BadRequestException(
        'No more than 10 evidence links are allowed',
      );
    }
    return evidenceUrls;
  }

  private validateAccountDocuments(
    dto: CreateVerificationSubmissionDto,
    files: VerificationDocumentFile[],
  ): Array<[VerificationDocumentType, VerificationDocumentFile]> {
    let required: VerificationDocumentType[];
    if (dto.kind === VerificationKind.IDENTITY) {
      required = ['CNIC_FRONT', 'CNIC_BACK', 'CNIC_SELFIE'];
    } else {
      if (typeof dto.isOwner !== 'boolean') {
        throw new BadRequestException(
          'Tell us whether you are the property owner before submitting host verification',
        );
      }
      if (!dto.propertyAddress?.trim()) {
        throw new BadRequestException(
          'Enter the property address for host verification',
        );
      }
      required = ['OWNERSHIP_PROOF', 'UTILITY_BILL'];
      if (!dto.isOwner) {
        required.push('AUTHORIZATION_LETTER', 'OWNER_CNIC');
      }
    }

    const allowedFields = new Set<VerificationDocumentType>(required);
    if (dto.kind === VerificationKind.IDENTITY) {
      allowedFields.add('IDENTITY_VIDEO');
    }
    const filesByType = new Map<
      VerificationDocumentType,
      VerificationDocumentFile
    >();
    for (const file of files) {
      const documentType = file.fieldname as VerificationDocumentType;
      if (!allowedFields.has(documentType)) {
        throw new BadRequestException(
          `Unexpected verification document field: ${file.fieldname}`,
        );
      }
      if (documentType === 'IDENTITY_VIDEO') {
        if (file.mimetype !== 'video/mp4') {
          throw new BadRequestException(
            'The identity video must be an MP4 file',
          );
        }
        inspectMp4H264(file.buffer);
      }
      if (filesByType.has(documentType)) {
        throw new BadRequestException(
          `Upload only one file for ${documentType.replaceAll('_', ' ').toLowerCase()}`,
        );
      }
      filesByType.set(documentType, file);
    }

    const missing = required.filter(
      (documentType) => !filesByType.has(documentType),
    );
    if (missing.length) {
      throw new BadRequestException(
        `Upload the required documents: ${missing.map((value) => value.replaceAll('_', ' ').toLowerCase()).join(', ')}`,
      );
    }
    return [
      ...required.map(
        (documentType) =>
          [documentType, filesByType.get(documentType)!] as [
            VerificationDocumentType,
            VerificationDocumentFile,
          ],
      ),
      ...[...filesByType.entries()].filter(
        ([documentType]) => documentType === 'IDENTITY_VIDEO',
      ),
    ];
  }

  private validatePropertyDocuments(
    dto: CreatePropertyVerificationDto,
    files: VerificationDocumentFile[],
  ): Array<[VerificationDocumentType, VerificationDocumentFile]> {
    if (typeof dto.isOwner !== 'boolean') {
      throw new BadRequestException(
        'Tell us whether you own this property before submitting verification',
      );
    }
    const required: VerificationDocumentType[] = [
      'OWNERSHIP_PROOF',
      'UTILITY_BILL',
      ...(!dto.isOwner
        ? (['AUTHORIZATION_LETTER', 'OWNER_CNIC'] as const)
        : []),
    ];
    const allowed = new Set<VerificationDocumentType>(required);
    const filesByType = new Map<
      VerificationDocumentType,
      VerificationDocumentFile
    >();
    for (const file of files) {
      const documentType = file.fieldname as VerificationDocumentType;
      if (!allowed.has(documentType)) {
        throw new BadRequestException(
          `Unexpected property verification document field: ${file.fieldname}`,
        );
      }
      if (filesByType.has(documentType)) {
        throw new BadRequestException(
          `Upload only one file for ${documentType.replaceAll('_', ' ').toLowerCase()}`,
        );
      }
      filesByType.set(documentType, file);
    }
    const missing = required.filter(
      (documentType) => !filesByType.has(documentType),
    );
    if (missing.length) {
      throw new BadRequestException(
        `Upload the required property documents: ${missing.map((value) => value.replaceAll('_', ' ').toLowerCase()).join(', ')}`,
      );
    }
    return required.map((documentType) => [
      documentType,
      filesByType.get(documentType)!,
    ]);
  }

  private encodePrivateDocument(
    document: UploadedVerificationDocument,
  ): string {
    return `${PRIVATE_DOCUMENT_MARKER}${JSON.stringify({
      ...document,
      version: 1,
    } satisfies StoredVerificationDocument)}`;
  }

  private decodePrivateDocument(
    value: string,
  ): StoredVerificationDocument | null {
    if (!value.startsWith(PRIVATE_DOCUMENT_MARKER)) return null;
    try {
      const document: unknown = JSON.parse(
        value.slice(PRIVATE_DOCUMENT_MARKER.length),
      );
      if (
        typeof document !== 'object' ||
        document === null ||
        !('publicId' in document) ||
        typeof document.publicId !== 'string' ||
        !document.publicId.startsWith('rentra/verification/') ||
        !('resourceType' in document) ||
        (document.resourceType !== 'image' &&
          document.resourceType !== 'raw' &&
          document.resourceType !== 'video') ||
        !('mimeType' in document) ||
        typeof document.mimeType !== 'string' ||
        !('documentType' in document) ||
        typeof document.documentType !== 'string'
      ) {
        return null;
      }
      const format =
        'format' in document && typeof document.format === 'string'
          ? document.format
          : document.mimeType === 'application/pdf'
            ? 'pdf'
            : document.mimeType === 'video/mp4'
              ? 'mp4'
              : document.mimeType === 'image/jpeg'
                ? 'jpg'
                : document.mimeType.startsWith('image/')
                  ? document.mimeType.slice('image/'.length)
                  : '';
      if (!format) return null;
      return { ...document, format } as StoredVerificationDocument;
    } catch {
      return null;
    }
  }

  private async findMatchingLandlordEvidence(
    userId: string,
    propertyAddressParts: Array<string | null | undefined>,
  ): Promise<{
    status: VerificationStatus;
    documents: StoredVerificationDocument[];
    address: string | null;
    addressMatches: boolean;
  } | null> {
    const normalizeAddress = (value: string) =>
      value
        .normalize('NFKC')
        .toLocaleLowerCase()
        .replace(/[^\p{L}\p{N}]/gu, '');
    const parts = propertyAddressParts.filter((value): value is string =>
      Boolean(value?.trim()),
    );
    const propertyAddresses = new Set(
      [
        ...parts,
        ...parts.flatMap((part, index) =>
          parts.slice(index + 1).map((otherPart) => `${part} ${otherPart}`),
        ),
        parts.join(' '),
      ]
        .map(normalizeAddress)
        .filter(Boolean),
    );
    if (!propertyAddresses.size) return null;

    const hostSubmissions = await this.prisma.verificationSubmission.findMany({
      where: {
        userId,
        kind: VerificationKind.HOST,
      },
      orderBy: { submittedAt: 'desc' },
      select: { status: true, details: true, evidenceUrls: true },
    });
    let latestEvidence: {
      status: VerificationStatus;
      documents: StoredVerificationDocument[];
      address: string | null;
    } | null = null;
    for (const submission of hostSubmissions) {
      const details = submission.details;
      const submittedAddress =
        typeof details === 'object' &&
        details !== null &&
        !Array.isArray(details) &&
        'propertyAddress' in details &&
        typeof details.propertyAddress === 'string'
          ? details.propertyAddress.trim()
          : '';
      const hostAddress = normalizeAddress(submittedAddress);
      const documents = submission.evidenceUrls
        .map((value) => this.decodePrivateDocument(value))
        .filter((value): value is StoredVerificationDocument => value !== null);
      if (!documents.length) continue;
      if (!latestEvidence) {
        latestEvidence = {
          status: submission.status,
          documents,
          address: submittedAddress || null,
        };
      }
      if (hostAddress && propertyAddresses.has(hostAddress)) {
        return {
          status: submission.status,
          documents,
          address: submittedAddress || null,
          addressMatches: true,
        };
      }
    }
    return latestEvidence ? { ...latestEvidence, addressMatches: false } : null;
  }

  private hashPhoneCode(userId: string, code: string) {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new ServiceUnavailableException(
        'Phone verification is not configured',
      );
    }
    return createHmac('sha256', secret)
      .update(`${userId}:${code}`)
      .digest('hex');
  }

  private async deliverPhoneCode(phone: string, code: string) {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_PHONE_NUMBER;
    if (!accountSid || !authToken || !from) {
      throw new ServiceUnavailableException(
        'Phone verification delivery is not configured',
      );
    }

    const body = new URLSearchParams({
      To: phone,
      From: from,
      Body: `Your Rentra verification code is ${code}. It expires in 10 minutes.`,
    });
    let response: Response;
    try {
      response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body,
          signal: AbortSignal.timeout(10_000),
        },
      );
    } catch {
      throw new ServiceUnavailableException(
        'Could not deliver the phone verification code',
      );
    }
    if (!response.ok) {
      throw new ServiceUnavailableException(
        'Could not deliver the phone verification code',
      );
    }
  }
}
