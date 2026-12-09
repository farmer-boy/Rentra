import {
  PrismaClient,
  AgreementStatus,
  ListingPublicationStatus,
  ListingStatus,
  PropertyType,
  Role,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { config } from 'dotenv';

config({ path: resolve(__dirname, '../../../.env') });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl)
  throw new Error(
    'Set DATABASE_URL to your local PostgreSQL database before running this script.',
  );
const databaseHost = new URL(databaseUrl).hostname;
if (!['localhost', '127.0.0.1', '::1'].includes(databaseHost)) {
  throw new Error(
    'Safety stop: analytics sample data can only be seeded into localhost/127.0.0.1 PostgreSQL.',
  );
}

const prisma = new PrismaClient();
const propertyTypes = [
  PropertyType.APARTMENT,
  PropertyType.HOUSE,
  PropertyType.HOSTEL,
  PropertyType.FLAT,
];
const agreementStatuses = Object.values(AgreementStatus);

async function main() {
  const passwordHash = await bcrypt.hash(randomBytes(32).toString('hex'), 10);
  for (let monthOffset = 11; monthOffset >= 0; monthOffset -= 1) {
    const createdAt = new Date();
    createdAt.setUTCDate(1);
    createdAt.setUTCHours(12, 0, 0, 0);
    createdAt.setUTCMonth(createdAt.getUTCMonth() - monthOffset);
    createdAt.setUTCDate(
      Math.min(
        10 + (monthOffset % 12),
        new Date(
          Date.UTC(createdAt.getUTCFullYear(), createdAt.getUTCMonth() + 1, 0),
        ).getUTCDate(),
      ),
    );
    const suffix = String(11 - monthOffset).padStart(2, '0');
    const landlordId = `analytics-demo-landlord-${suffix}`;
    const tenantId = `analytics-demo-tenant-${suffix}`;
    const listingId = `analytics-demo-listing-${suffix}`;
    const agreementId = `analytics-demo-agreement-${suffix}`;

    await prisma.user.upsert({
      where: { id: landlordId },
      create: {
        id: landlordId,
        fullName: `Analytics Demo Landlord ${suffix}`,
        email: `analytics-landlord-${suffix}@example.test`,
        phone: `+92370000${suffix}01`,
        password: passwordHash,
        roles: [Role.LANDLORD],
        createdAt,
      },
      update: {},
    });
    await prisma.user.upsert({
      where: { id: tenantId },
      create: {
        id: tenantId,
        fullName: `Analytics Demo Tenant ${suffix}`,
        email: `analytics-tenant-${suffix}@example.test`,
        phone: `+92370000${suffix}02`,
        password: passwordHash,
        roles: [Role.TENANT],
        createdAt,
      },
      update: {},
    });
    await prisma.listing.upsert({
      where: { id: listingId },
      create: {
        id: listingId,
        title: `Analytics Sample Property ${suffix}`,
        description: 'Synthetic local-only analytics fixture.',
        area: ['DHA', 'Gulberg', 'Model Town'][Number(suffix) % 3],
        city: ['Lahore', 'Karachi', 'Islamabad'][Number(suffix) % 3],
        address: `Local analytics test address ${suffix}`,
        type: propertyTypes[Number(suffix) % propertyTypes.length],
        bedrooms: 1 + (Number(suffix) % 4),
        bathrooms: 1 + (Number(suffix) % 3),
        sqft: 650 + Number(suffix) * 20,
        rent: 25000 + Number(suffix) * 1500,
        landlordId,
        status: ListingStatus.PUBLISHED,
        publicationStatus: ListingPublicationStatus.PUBLISHED,
        createdAt,
      },
      update: {},
    });
    const status = agreementStatuses[Number(suffix) % agreementStatuses.length];
    await prisma.agreement.upsert({
      where: { id: agreementId },
      create: {
        id: agreementId,
        listingId,
        tenantId,
        landlordId,
        monthlyRent: 25000 + Number(suffix) * 1500,
        startDate: createdAt,
        endDate:
          status === AgreementStatus.ENDED || status === AgreementStatus.EXPIRED
            ? new Date(createdAt.getTime() + 180 * 86400000)
            : null,
        status,
        createdAt,
      },
      update: {},
    });
  }
  console.info(
    'Seeded 24 sample users, 12 listings, and 12 agreements into the local database.',
  );
}

main()
  .catch((error: unknown) => {
    console.error('Local analytics seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
