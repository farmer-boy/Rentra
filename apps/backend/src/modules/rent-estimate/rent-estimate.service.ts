import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import {
  ListingAvailability,
  ListingPublicationStatus,
  RentalDuration,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { EstimateRentDto } from './dto/estimate-rent.dto';

export interface RentEstimateResult {
  fair_rent: number;
  badge: 'Fair' | 'Overpriced' | 'Good deal' | null;
  confidence_range: { lower: number; upper: number };
  matched_filters: string[];
  sample_size: number;
  notice: string;
}

@Injectable()
export class RentEstimateService {
  constructor(private readonly prisma: PrismaService) {}

  async estimate(input: EstimateRentDto): Promise<RentEstimateResult> {
    const city = input.city.trim();
    const area = input.area.trim();
    const candidates = await this.prisma.listing.findMany({
      where: {
        publicationStatus: ListingPublicationStatus.PUBLISHED,
        availability: ListingAvailability.AVAILABLE,
        rentalDuration: {
          in: [RentalDuration.MONTHLY, RentalDuration.LONG_TERM],
        },
        ...(input.propertyType ? { type: input.propertyType } : {}),
        city: { contains: city, mode: 'insensitive' },
      },
      orderBy: { updatedAt: 'desc' },
      take: 500,
      select: {
        rent: true,
        area: true,
        bedrooms: true,
        bathrooms: true,
        sqft: true,
        furnishedStatus: true,
      },
    });

    const matchedFilters: string[] = [];
    const narrow = <T>(
      rows: T[],
      predicate: (row: T) => boolean,
      label: string,
    ) => {
      const filtered = rows.filter(predicate);
      if (filtered.length >= 3) {
        matchedFilters.push(label);
        return filtered;
      }
      return rows;
    };
    let comparables = narrow(
      candidates,
      (row) => row.area.toLowerCase().includes(area.toLowerCase()),
      'area',
    );
    comparables = narrow(
      comparables,
      (row) => Math.abs(row.bedrooms - input.bedrooms) <= 1,
      'bedrooms within one',
    );
    comparables = narrow(
      comparables,
      (row) => Math.abs(row.bathrooms - input.bathrooms) <= 1,
      'bathrooms within one',
    );
    comparables = narrow(
      comparables,
      (row) =>
        row.furnishedStatus === (input.furnished ? 'FURNISHED' : 'UNFURNISHED'),
      'furnishing',
    );
    const targetSqft = input.sizeMarla * 272.25;
    comparables = narrow(
      comparables,
      (row) => row.sqft >= targetSqft * 0.6 && row.sqft <= targetSqft * 1.4,
      'similar size',
    );

    if (comparables.length < 3) {
      throw new ServiceUnavailableException(
        'Rentra needs at least 3 comparable published listings in this city before it can suggest a rent.',
      );
    }

    const rents = comparables.map((row) => row.rent).sort((a, b) => a - b);
    const middle = Math.floor(rents.length / 2);
    const median =
      rents.length % 2
        ? rents[middle]
        : Math.round((rents[middle - 1] + rents[middle]) / 2);
    const percentile = (fraction: number) =>
      rents[Math.floor((rents.length - 1) * fraction)];
    const badge = input.listedRent
      ? input.listedRent * 100 > median * 115
        ? 'Overpriced'
        : input.listedRent * 10 < median * 9
          ? 'Good deal'
          : 'Fair'
      : null;
    return {
      fair_rent: median,
      badge,
      confidence_range: { lower: percentile(0.25), upper: percentile(0.75) },
      matched_filters: matchedFilters,
      sample_size: rents.length,
      notice: `Compared with ${rents.length} currently published Rentra listings in ${city}${input.propertyType ? ` for ${input.propertyType.toLowerCase().replaceAll('_', ' ')}` : ''}. The range is the sample's 25th–75th percentile; only filters with at least 3 matches were applied (${matchedFilters.length ? matchedFilters.join(', ') : 'city/type only'}). This is a platform sample, not a market valuation or guarantee.`,
    };
  }

  async estimateForListing(input: EstimateRentDto) {
    if (
      input.city.trim().length < 2 ||
      input.city.length > 100 ||
      input.area.trim().length < 2 ||
      input.area.length > 100 ||
      !Number.isInteger(input.bedrooms) ||
      input.bedrooms < 0 ||
      input.bedrooms > 30 ||
      !Number.isInteger(input.bathrooms) ||
      input.bathrooms < 0 ||
      input.bathrooms > 30 ||
      !Number.isFinite(input.sizeMarla) ||
      input.sizeMarla < 0.1 ||
      input.sizeMarla > 1000 ||
      (input.listedRent !== undefined &&
        (!Number.isInteger(input.listedRent) || input.listedRent < 0))
    ) {
      return null;
    }

    try {
      const estimate = await this.estimate(input);
      return { estimatedRent: estimate.fair_rent, priceBadge: estimate.badge };
    } catch (error) {
      if (error instanceof ServiceUnavailableException) return null;
      throw error;
    }
  }
}
