import { Injectable } from '@nestjs/common';
import {
  AgreementStatus,
  ListingPublicationStatus,
  ListingStatus,
  PaymentStatus,
  PropertyType,
  ReportStatus,
  DisputeStatus,
  Role,
  VerificationStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AdminAnalyticsQueryDto } from './dto/admin-analytics-query.dto';
import {
  fillAnalyticsBuckets,
  resolveAnalyticsRange,
} from './admin-analytics.utils';

type CountBucket = { bucket: Date | string; count: number };
type NamedCount = { name: string; count: number };

@Injectable()
export class AdminAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getAnalytics(query: AdminAnalyticsQueryDto) {
    const range = resolveAnalyticsRange(query.from, query.to, query.groupBy);
    const [
      users,
      listings,
      agreements,
      requests,
      usersBefore,
      currentOpenIssues,
      previousOpenIssues,
      currentRevenue,
      previousRevenue,
      userRoles,
      listingTypes,
      topCities,
      verificationStatuses,
      previousUsers,
      previousListings,
      previousAgreements,
      previousRequests,
    ] = await Promise.all([
      this.userBuckets(range.from, range.toExclusive, range.groupBy),
      this.listingBuckets(range.from, range.toExclusive, range.groupBy),
      this.agreementBuckets(range.from, range.toExclusive, range.groupBy),
      this.requestBuckets(range.from, range.toExclusive, range.groupBy),
      this.prisma.user.count({ where: { createdAt: { lt: range.from } } }),
      this.countOpenIssues(range.from, range.toExclusive),
      this.countOpenIssues(range.previousFrom, range.previousToExclusive),
      this.revenue(range.from, range.toExclusive),
      this.revenue(range.previousFrom, range.previousToExclusive),
      this.userRoleBreakdown(range.from, range.toExclusive),
      this.listingTypeBreakdown(range.from, range.toExclusive),
      this.cityBreakdown(range.from, range.toExclusive),
      this.verificationBreakdown(range.from, range.toExclusive),
      this.prisma.user.count({
        where: {
          createdAt: { gte: range.previousFrom, lt: range.previousToExclusive },
        },
      }),
      this.countActiveListings(range.previousFrom, range.previousToExclusive),
      this.prisma.agreement.count({
        where: {
          createdAt: { gte: range.previousFrom, lt: range.previousToExclusive },
        },
      }),
      this.prisma.rentalRequest.count({
        where: {
          createdAt: { gte: range.previousFrom, lt: range.previousToExclusive },
        },
      }),
    ]);

    const userSeries = fillAnalyticsBuckets(
      range.from,
      range.toExclusive,
      range.groupBy,
      users,
      'count',
    );
    const listingSeries = fillAnalyticsBuckets(
      range.from,
      range.toExclusive,
      range.groupBy,
      listings,
      'count',
    );
    const requestSeries = fillAnalyticsBuckets(
      range.from,
      range.toExclusive,
      range.groupBy,
      requests,
      'count',
    );
    const agreementRowsByStatus = new Map(
      agreements.map((row) => [row.status, row.rows]),
    );
    const agreementStatuses = Object.values(AgreementStatus);
    const agreementsByStatus = Object.fromEntries(
      agreementStatuses.map((status) => [
        status,
        fillAnalyticsBuckets(
          range.from,
          range.toExclusive,
          range.groupBy,
          agreementRowsByStatus.get(status) ?? [],
          'count',
        ),
      ]),
    );

    let cumulative = usersBefore;
    const growth = userSeries.map((item) => {
      cumulative += item.count;
      return { bucket: item.bucket, count: cumulative };
    });
    const usersByRole = Object.values(Role).map((role) => ({
      name: role,
      count: userRoles.find((item) => item.name === role)?.count ?? 0,
    }));
    const listingsByType = Object.values(PropertyType).map((type) => ({
      name: type,
      count: listingTypes.find((item) => item.name === type)?.count ?? 0,
    }));
    const verification = Object.values(VerificationStatus).map((status) => ({
      name: status,
      count:
        verificationStatuses.find((item) => item.name === status)?.count ?? 0,
    }));

    return {
      range: {
        from: range.from.toISOString().slice(0, 10),
        to: new Date(range.toExclusive.getTime() - 1)
          .toISOString()
          .slice(0, 10),
        groupBy: range.groupBy,
        timezone: 'UTC',
      },
      kpis: {
        newUsers: this.kpi(
          userSeries.reduce((sum, item) => sum + item.count, 0),
          previousUsers,
        ),
        activeListingsPosted: this.kpi(
          listingSeries.reduce((sum, item) => sum + item.count, 0),
          previousListings,
        ),
        newAgreements: this.kpi(
          agreements.reduce(
            (sum, group) =>
              sum +
              group.rows.reduce(
                (subtotal, row) => subtotal + Number(row.count),
                0,
              ),
            0,
          ),
          previousAgreements,
        ),
        rentalRequests: this.kpi(
          requestSeries.reduce((sum, item) => sum + item.count, 0),
          previousRequests,
        ),
        openDisputesAndReports: this.kpi(currentOpenIssues, previousOpenIssues),
        revenue: this.kpi(currentRevenue, previousRevenue),
      },
      timeSeries: {
        users: {
          total: userSeries,
          tenants: await this.userRoleBuckets(
            range.from,
            range.toExclusive,
            range.groupBy,
            Role.TENANT,
          ),
          landlords: await this.userRoleBuckets(
            range.from,
            range.toExclusive,
            range.groupBy,
            Role.LANDLORD,
          ),
        },
        listings: listingSeries,
        agreements: agreementsByStatus,
        rentalRequests: requestSeries,
        cumulativeUsers: growth,
      },
      breakdowns: {
        usersByRole,
        listingsByType,
        topCities,
        verificationPipeline: verification,
      },
      notes: {
        revenue:
          'Gross successful/paid payment volume in PKR; not net platform revenue.',
        roleCounts:
          'Users holding both tenant and landlord roles appear in both role counts.',
        openIssues:
          'Counts reports and disputes created in the selected period that remain open now.',
      },
    };
  }

  private kpi(value: number, previous: number) {
    return {
      value,
      previous,
      changePercent:
        previous === 0
          ? value === 0
            ? 0
            : null
          : Math.round(((value - previous) / previous) * 1000) / 10,
    };
  }

  private async countOpenIssues(from: Date, to: Date) {
    const [reports, disputes] = await Promise.all([
      this.prisma.report.count({
        where: { createdAt: { gte: from, lt: to }, status: ReportStatus.OPEN },
      }),
      this.prisma.dispute.count({
        where: { createdAt: { gte: from, lt: to }, status: DisputeStatus.OPEN },
      }),
    ]);
    return reports + disputes;
  }

  private async countActiveListings(from: Date, to: Date) {
    return this.prisma.listing.count({
      where: {
        createdAt: { gte: from, lt: to },
        status: ListingStatus.PUBLISHED,
        publicationStatus: ListingPublicationStatus.PUBLISHED,
      },
    });
  }

  private async revenue(from: Date, to: Date) {
    const result = await this.prisma.payment.aggregate({
      where: {
        paidAt: { gte: from, lt: to },
        status: { in: [PaymentStatus.SUCCESS, PaymentStatus.PAID] },
        currency: 'PKR',
      },
      _sum: { amount: true },
    });
    return Number(result._sum.amount ?? 0);
  }

  private userBuckets(from: Date, to: Date, group: string) {
    return this.groupByDate('User', 'createdAt', from, to, group);
  }
  private listingBuckets(from: Date, to: Date, group: string) {
    return this.groupByDate(
      'Listing',
      'createdAt',
      from,
      to,
      group,
      Prisma.sql`"status" = ${ListingStatus.PUBLISHED}::"ListingStatus" AND "publicationStatus" = ${ListingPublicationStatus.PUBLISHED}::"ListingPublicationStatus"`,
    );
  }
  private requestBuckets(from: Date, to: Date, group: string) {
    return this.groupByDate('RentalRequest', 'createdAt', from, to, group);
  }
  private async agreementBuckets(from: Date, to: Date, group: string) {
    return Promise.all(
      Object.values(AgreementStatus).map(async (status) => ({
        status,
        rows: await this.groupByDate(
          'Agreement',
          'createdAt',
          from,
          to,
          group,
          Prisma.sql`"status" = ${status}::"AgreementStatus"`,
        ),
      })),
    );
  }

  private async groupByDate(
    table: string,
    dateColumn: string,
    from: Date,
    to: Date,
    group: string,
    condition = Prisma.sql`TRUE`,
  ) {
    const datePart = this.datePart(group);
    return this.prisma.$queryRaw<CountBucket[]>(Prisma.sql`
      SELECT to_char(
               date_trunc(${datePart}, ${Prisma.raw(`"${dateColumn}"`)} AT TIME ZONE 'UTC') AT TIME ZONE 'UTC',
               'YYYY-MM-DD"T"HH24:MI:SS"Z"'
             ) AS bucket,
             COUNT(*)::int AS count
      FROM ${Prisma.raw(`"${table}"`)}
      WHERE ${Prisma.raw(`"${dateColumn}"`)} >= ${from}
        AND ${Prisma.raw(`"${dateColumn}"`)} < ${to}
        AND ${condition}
      GROUP BY 1 ORDER BY 1
    `);
  }

  private async userRoleBuckets(
    from: Date,
    to: Date,
    group: string,
    role: Role,
  ) {
    const datePart = this.datePart(group);
    return this.prisma
      .$queryRaw<CountBucket[]>(
        Prisma.sql`
      SELECT to_char(
               date_trunc(${datePart}, "createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'UTC',
               'YYYY-MM-DD"T"HH24:MI:SS"Z"'
             ) AS bucket, COUNT(*)::int AS count
      FROM "User"
      WHERE "createdAt" >= ${from} AND "createdAt" < ${to} AND ${role}::"Role" = ANY("roles")
      GROUP BY 1 ORDER BY 1
    `,
      )
      .then((rows) =>
        fillAnalyticsBuckets(
          from,
          to,
          group as 'day' | 'week' | 'month' | 'year',
          rows,
          'count',
        ),
      );
  }

  private async userRoleBreakdown(from: Date, to: Date) {
    return this.prisma.$queryRaw<NamedCount[]>(Prisma.sql`
      SELECT role::text AS name, COUNT(*)::int AS count
      FROM "User" CROSS JOIN LATERAL unnest("roles") AS role
      WHERE "createdAt" >= ${from} AND "createdAt" < ${to}
      GROUP BY role ORDER BY role
    `);
  }

  private async listingTypeBreakdown(from: Date, to: Date) {
    return this.prisma.$queryRaw<NamedCount[]>(Prisma.sql`
      SELECT "type"::text AS name, COUNT(*)::int AS count
      FROM "Listing"
      WHERE "createdAt" >= ${from} AND "createdAt" < ${to}
        AND "status" = ${ListingStatus.PUBLISHED}::"ListingStatus"
        AND "publicationStatus" = ${ListingPublicationStatus.PUBLISHED}::"ListingPublicationStatus"
      GROUP BY "type" ORDER BY "type"
    `);
  }

  private async cityBreakdown(from: Date, to: Date) {
    return this.prisma.$queryRaw<NamedCount[]>(Prisma.sql`
      SELECT "city" AS name, COUNT(*)::int AS count
      FROM "Listing"
      WHERE "createdAt" >= ${from} AND "createdAt" < ${to}
        AND "status" = ${ListingStatus.PUBLISHED}::"ListingStatus"
        AND "publicationStatus" = ${ListingPublicationStatus.PUBLISHED}::"ListingPublicationStatus"
        AND "city" <> ''
      GROUP BY "city" ORDER BY count DESC, name ASC LIMIT 5
    `);
  }

  private async verificationBreakdown(from: Date, to: Date) {
    return this.prisma.$queryRaw<NamedCount[]>(Prisma.sql`
      SELECT "status"::text AS name, COUNT(*)::int AS count
      FROM "VerificationSubmission"
      WHERE "submittedAt" >= ${from} AND "submittedAt" < ${to}
      GROUP BY "status" ORDER BY "status"
    `);
  }

  private datePart(group: string) {
    return group === 'day'
      ? 'day'
      : group === 'week'
        ? 'week'
        : group === 'month'
          ? 'month'
          : 'year';
  }
}
