import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  FurnishedStatus,
  AgreementStatus,
  HostelBedStatus,
  ListingAvailability,
  ListingStatus,
  ListingPublicationStatus,
  PropertyType,
  Prisma,
  RentalDuration,
  VerificationStatus,
  Role,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AmenitiesDto } from './dto/amenities.dto';
import { CreateListingDto } from './dto/create-listing.dto';
import {
  ListingQueryDto,
  ListingSortBy,
  SortOrder,
} from './dto/listing-query.dto';
import { PropertyImageDto } from './dto/property-image.dto';
import { UpdateListingDto } from './dto/update-listing.dto';
import { UpdateHostelBedStatusDto } from './dto/update-hostel-bed-status.dto';
import { RentEstimateDto } from './dto/rent-estimate.dto';
import { LocationsService } from '../locations/locations.service';
import { AuditService } from '../audit/audit.service';
import { RentEstimateService } from '../rent-estimate/rent-estimate.service';
import { NotificationsService } from '../notifications/notifications.service';

const ACTIVE_HOSTEL_BOOKING_STATUSES = [
  'PENDING',
  'PAYMENT_PENDING',
  'HELD',
  'CONFIRMED',
] as const;
const HOTEL_INVENTORY_PROPERTY_TYPES: PropertyType[] = [
  PropertyType.HOTEL,
  PropertyType.GUEST_HOUSE,
  PropertyType.RESORT,
];
type ListingImageProjection = {
  id?: string;
  url: string;
  sortOrder?: number;
  isPrimary?: boolean;
  altText?: string | null;
};

// Hostels and hotel-style properties contain separately rentable inventory.
// An active agreement for one unit must not hide the listing while units remain.
const publicListingAgreementFilter = (): Prisma.ListingWhereInput => ({
  OR: [
    { type: { in: [PropertyType.HOSTEL, ...HOTEL_INVENTORY_PROPERTY_TYPES] } },
    {
      agreements: {
        none: {
          status: AgreementStatus.ACTIVE,
          OR: [{ endDate: null }, { endDate: { gt: new Date() } }],
        },
      },
    },
  ],
});

const publicAvailableInventoryFilter = (): Prisma.ListingWhereInput => ({
  OR: [
    {
      type: PropertyType.HOSTEL,
      hostelDetails: { is: { availableBeds: { gt: 0 } } },
    },
    {
      type: { notIn: [PropertyType.HOSTEL, ...HOTEL_INVENTORY_PROPERTY_TYPES] },
    },
    {
      type: { in: HOTEL_INVENTORY_PROPERTY_TYPES },
      OR: [
        { propertyId: null },
        { property: { is: { hotel: null } } },
        { property: { is: { hotel: { is: { rooms: { none: {} } } } } } },
        {
          property: {
            is: { hotel: { is: { rooms: { some: { isAvailable: true } } } } },
          },
        },
      ],
    },
  ],
});

@Injectable()
export class ListingsService {
  private readonly logger = new Logger(ListingsService.name);
  constructor(
    private prisma: PrismaService,
    private locationsService: LocationsService,
    private readonly auditService: AuditService,
    private readonly rentEstimateService: RentEstimateService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async create(landlordId: string, dto: CreateListingDto) {
    await this.assertLandlord(landlordId);
    this.validateHostelPayload(dto);
    const location = await this.locationsService.resolveLocationPath({
      country: dto.country,
      province: dto.province,
      city: dto.city,
      area: dto.area,
      blockSector: dto.blockSector,
    });
    const rentalDuration = dto.rentalDuration ?? RentalDuration.MONTHLY;
    const sizeMarla = dto.sqft / 272.25;
    const rentEstimate =
      sizeMarla > 0 &&
      (rentalDuration === RentalDuration.MONTHLY ||
        rentalDuration === RentalDuration.LONG_TERM)
        ? await this.rentEstimateService.estimateForListing({
            city: dto.city,
            area: dto.area,
            propertyType: dto.propertyType,
            bedrooms: dto.bedrooms,
            bathrooms: dto.bathrooms,
            sizeMarla,
            furnished:
              (dto.furnishedStatus ?? FurnishedStatus.UNFURNISHED) ===
              FurnishedStatus.FURNISHED,
            listedRent: dto.rent,
          })
        : null;

    const listing = await this.prisma.listing.create({
      data: {
        title: dto.title,
        description: dto.description,
        rules: dto.rules,
        address: dto.address,
        city: dto.city,
        area: dto.area,
        rent: dto.rent,
        estimatedRent: rentEstimate?.estimatedRent ?? null,
        priceBadge: rentEstimate?.priceBadge ?? null,
        deposit: dto.deposit,
        estimatedUtilities: dto.estimatedUtilities,
        utilitiesIncluded: dto.utilitiesIncluded,
        rentalDuration: dto.rentalDuration ?? RentalDuration.MONTHLY,
        availableFrom: dto.availableFrom ? new Date(dto.availableFrom) : null,
        latitude: dto.latitude,
        longitude: dto.longitude,
        sqft: dto.sqft,
        type: dto.propertyType,
        bedrooms: dto.bedrooms,
        bathrooms: dto.bathrooms,
        unitCount: dto.unitCount ?? 1,
        roomCount: dto.roomCount ?? dto.bedrooms,
        furnishedStatus: dto.furnishedStatus ?? FurnishedStatus.UNFURNISHED,
        availability: dto.availability ?? ListingAvailability.AVAILABLE,
        status: ListingStatus.PENDING,
        publicationStatus: ListingPublicationStatus.UNPUBLISHED,
        landlordId,
        locationId: location.id,
      },
    });

    if (dto.imageUrl) {
      await this.prisma.propertyImage.create({
        data: { listingId: listing.id, url: dto.imageUrl, isPrimary: true },
      });
    }

    if (dto.imageUrls?.length) {
      await this.prisma.propertyImage.createMany({
        data: dto.imageUrls.map((url, index) => ({
          listingId: listing.id,
          url,
          sortOrder: index + (dto.imageUrl ? 1 : 0),
          isPrimary: !dto.imageUrl && index === 0,
        })),
      });
    }

    if (dto.amenities?.length) {
      await this.setAmenities(listing.id, landlordId, {
        amenities: dto.amenities,
      });
    }

    if (dto.hostel) {
      const hostel = dto.hostel;
      await this.prisma.$transaction(async (transaction) => {
        await transaction.hostelDetails.create({
          data: {
            listingId: listing.id,
            buildingName: hostel.buildingName,
            genderPolicy: hostel.genderPolicy,
            bedCapacity: hostel.bedCapacity,
            availableBeds: hostel.availableBeds,
            messIncluded: hostel.messIncluded ?? false,
            wifiIncluded: hostel.wifiIncluded ?? false,
            laundryIncluded: hostel.laundryIncluded ?? false,
            electricityIncluded: hostel.electricityIncluded ?? false,
            securityIncluded: hostel.securityIncluded ?? false,
          },
        });

        for (const roomDto of hostel.rooms) {
          const room = await transaction.hostelRoom.create({
            data: {
              listingId: listing.id,
              roomNumber: roomDto.roomNumber.trim(),
              roomType: roomDto.roomType?.trim() || 'STANDARD',
              capacity: roomDto.capacity,
              availableBeds: roomDto.availableBeds,
              genderPolicy: roomDto.genderPolicy,
              price: roomDto.price ?? Math.round(dto.rent),
            },
          });
          await transaction.hostelBed.createMany({
            data: Array.from({ length: room.capacity }, (_, index) => ({
              hostelRoomId: room.id,
              bedNumber: String(index + 1),
              status:
                index < roomDto.availableBeds
                  ? HostelBedStatus.AVAILABLE
                  : HostelBedStatus.OCCUPIED,
            })),
          });
        }
      });
    }

    await this.notificationsService.notifyAdmins({
      title: 'New property listing submitted',
      message: `${listing.title} was submitted for review.`,
      href: `/admin/listings/${encodeURIComponent(listing.id)}`,
      event: 'NEW_LISTING_SUBMITTED',
      entityId: listing.id,
    });

    return this.findById(listing.id);
  }

  async findAll(
    query: ListingQueryDto = new ListingQueryDto(),
    userId?: string,
  ) {
    if (
      query.minSqft !== undefined &&
      query.maxSqft !== undefined &&
      query.minSqft > query.maxSqft
    ) {
      throw new BadRequestException('minSqft cannot be greater than maxSqft');
    }

    if (userId && this.hasSearchCriteria(query)) {
      try {
        await this.prisma.listingSearchHistory.create({
          data: {
            userId,
            query: query.search?.trim() || query.hostel?.trim() || null,
            city: query.city?.trim() || null,
            country: query.country?.trim() || null,
            province: query.province?.trim() || null,
            area: query.area?.trim() || null,
            blockSector: query.blockSector?.trim() || null,
            minRent: query.minRent,
            maxRent: query.maxRent,
            propertyType: query.propertyType,
            bedrooms: query.bedrooms,
            furnishedStatus: query.furnishedStatus,
          },
        });
      } catch (error) {
        this.logger.warn(
          `Could not record search history for user ${userId}: ${error instanceof Error ? error.message : 'unknown error'}`,
        );
      }
    }

    const where: Prisma.ListingWhereInput = {
      publicationStatus:
        query.publicationStatus ?? ListingPublicationStatus.PUBLISHED,
      ...publicListingAgreementFilter(),
    };

    if (query.city) where.city = { contains: query.city, mode: 'insensitive' };
    if (query.area) where.area = { contains: query.area, mode: 'insensitive' };
    const textSearchClauses: Prisma.ListingWhereInput[] = [];
    if (query.hostel?.trim()) {
      textSearchClauses.push({
        OR: [
          { title: { contains: query.hostel.trim(), mode: 'insensitive' } },
          {
            hostelDetails: {
              buildingName: {
                contains: query.hostel.trim(),
                mode: 'insensitive',
              },
            },
          },
        ],
      });
    }
    if (query.search?.trim()) {
      const term = query.search.trim();
      textSearchClauses.push({
        OR: [
          { title: { contains: term, mode: 'insensitive' } },
          { city: { contains: term, mode: 'insensitive' } },
          { area: { contains: term, mode: 'insensitive' } },
          { description: { contains: term, mode: 'insensitive' } },
          {
            hostelDetails: {
              buildingName: { contains: term, mode: 'insensitive' },
            },
          },
        ],
      });
    }
    where.AND = [publicAvailableInventoryFilter(), ...textSearchClauses];
    if (query.country || query.province || query.blockSector) {
      const locationIds = await this.locationsService.findDescendantIds({
        COUNTRY: query.country,
        PROVINCE: query.province,
        BLOCK_SECTOR: query.blockSector,
      });
      where.locationId = { in: locationIds };
    }
    if (
      query.propertyType === PropertyType.FLAT ||
      query.propertyType === PropertyType.APARTMENT
    ) {
      where.type = { in: [PropertyType.FLAT, PropertyType.APARTMENT] };
    } else if (query.propertyType) {
      where.type = query.propertyType;
    }
    if (query.furnishedStatus) where.furnishedStatus = query.furnishedStatus;
    if (query.bedrooms !== undefined) where.bedrooms = query.bedrooms;
    if (query.availability) where.availability = query.availability;
    if (query.rentalDuration) where.rentalDuration = query.rentalDuration;
    if (query.minSqft !== undefined || query.maxSqft !== undefined) {
      where.sqft = {
        gte: query.minSqft,
        lte: query.maxSqft,
      };
    }
    const roomFilter: Prisma.HostelRoomWhereInput = {};
    if (query.roomType) {
      roomFilter.roomType = {
        contains: query.roomType.trim(),
        mode: 'insensitive',
      };
    }
    if (query.sharingCapacity !== undefined) {
      roomFilter.capacity = query.sharingCapacity;
    }
    if (query.availableBeds !== undefined) {
      roomFilter.availableBeds = { gte: query.availableBeds };
    }
    if (query.minBedPrice !== undefined || query.maxBedPrice !== undefined) {
      roomFilter.price = { gte: query.minBedPrice, lte: query.maxBedPrice };
    }
    if (Object.keys(roomFilter).length) {
      where.hostelRooms = { some: roomFilter };
    }
    if (query.amenities?.length) {
      where.amenities = {
        some: {
          amenity: { name: { in: query.amenities, mode: 'insensitive' } },
        },
      };
    }
    // Bathrooms, gender, and availability date remain soft preferences on public browse.
    if (query.minRent !== undefined || query.maxRent !== undefined) {
      where.rent = {
        gte:
          query.minRent === undefined
            ? undefined
            : Math.floor(query.minRent * 0.9),
        lte:
          query.maxRent === undefined
            ? undefined
            : Math.ceil(query.maxRent * 1.1),
      };
    }

    const skip = (query.page - 1) * query.limit;
    const orderBy = {
      [query.sortBy ?? ListingSortBy.CREATED_AT]:
        query.sortOrder ?? SortOrder.DESC,
    } as Prisma.ListingOrderByWithRelationInput;

    const [items, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        skip,
        take: query.limit,
        orderBy,
        include: this.listingInclude(),
      }),
      this.prisma.listing.count({ where }),
    ]);

    return {
      items: items.map((listing) => this.withRentraVerified(listing)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  getSearchHistory(userId: string, limit = 50) {
    return this.prisma.listingSearchHistory.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 100),
    });
  }

  async clearSearchHistory(userId: string) {
    const result = await this.prisma.listingSearchHistory.deleteMany({
      where: { userId },
    });
    return { deletedCount: result.count };
  }

  private hasSearchCriteria(query: ListingQueryDto) {
    return Boolean(
      query.city ||
      query.country ||
      query.province ||
      query.area ||
      query.search ||
      query.blockSector ||
      query.propertyType ||
      query.minRent !== undefined ||
      query.maxRent !== undefined ||
      query.bedrooms !== undefined ||
      query.furnishedStatus ||
      query.availability ||
      query.rentalDuration ||
      query.amenities?.length ||
      query.hostel ||
      query.roomType ||
      query.sharingCapacity !== undefined ||
      query.availableBeds !== undefined ||
      query.minBedPrice !== undefined ||
      query.maxBedPrice !== undefined,
    );
  }

  async findFeatured() {
    const items = await this.prisma.listing.findMany({
      where: {
        publicationStatus: ListingPublicationStatus.PUBLISHED,
        AND: [publicAvailableInventoryFilter(), publicListingAgreementFilter()],
      },
      orderBy: { createdAt: 'desc' },
      take: 3,
      select: {
        id: true,
        title: true,
        area: true,
        city: true,
        rent: true,
        estimatedRent: true,
        priceBadge: true,
        bedrooms: true,
        type: true,
        rentalDuration: true,
        hostelDetails: { select: { availableBeds: true, bedCapacity: true } },
        hostelRooms: { select: { id: true } },
        property: {
          select: {
            images: {
              orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
              select: { url: true },
            },
          },
        },
        images: {
          orderBy: { sortOrder: 'asc' },
          select: { url: true },
        },
      },
    });
    return items.map(({ property, ...listing }) => ({
      ...listing,
      images: listing.images.length ? listing.images : (property?.images ?? []),
    }));
  }

  async estimateRent(query: RentEstimateDto) {
    const city = query.city.trim();
    if (city.length < 2) {
      throw new BadRequestException(
        'Enter a city with at least two characters',
      );
    }

    const candidates = await this.prisma.listing.findMany({
      where: {
        publicationStatus: ListingPublicationStatus.PUBLISHED,
        availability: ListingAvailability.AVAILABLE,
        AND: [publicAvailableInventoryFilter(), publicListingAgreementFilter()],
        city: { contains: city, mode: 'insensitive' },
        rentalDuration: query.rentalDuration ?? RentalDuration.MONTHLY,
      },
      orderBy: { updatedAt: 'desc' },
      take: 500,
      select: {
        id: true,
        title: true,
        city: true,
        area: true,
        type: true,
        bedrooms: true,
        sqft: true,
        rent: true,
        rentalDuration: true,
      },
    });

    let comparables = candidates;
    const matchedFilters: string[] = [];
    const narrow = <T>(
      items: T[],
      predicate: (item: T) => boolean,
      name: string,
    ) => {
      const matches = items.filter(predicate);
      if (matches.length < 3) return items;
      matchedFilters.push(name);
      return matches;
    };

    if (query.area?.trim()) {
      const normalizedArea = query.area.trim().toLocaleLowerCase();
      comparables = narrow(
        comparables,
        (item) => item.area.toLocaleLowerCase().includes(normalizedArea),
        'area',
      );
    }
    if (query.propertyType) {
      comparables = narrow(
        comparables,
        (item) => item.type === query.propertyType,
        'property type',
      );
    }
    // Hostel capacity is stored per room/bed in HostelRoom and HostelBed.
    // The generic bedrooms column is not a meaningful hostel filter.
    if (
      query.bedrooms !== undefined &&
      query.propertyType !== PropertyType.HOSTEL
    ) {
      comparables = narrow(
        comparables,
        (item) => Math.abs(item.bedrooms - query.bedrooms!) <= 1,
        'bedrooms',
      );
    }
    if (query.sqft !== undefined) {
      comparables = narrow(
        comparables,
        (item) =>
          item.sqft >= query.sqft! * 0.6 && item.sqft <= query.sqft! * 1.4,
        'size',
      );
    }

    if (!comparables.length) {
      return {
        city,
        area: null,
        rentalDuration: query.rentalDuration ?? RentalDuration.MONTHLY,
        matchedFilters,
        sampleSize: 0,
        medianRent: null,
        lowerRange: null,
        upperRange: null,
        comparables: [],
        notice:
          'No published, available Rentra listings matched this city and rental period.',
      };
    }

    const rents = comparables.map((item) => item.rent).sort((a, b) => a - b);
    const percentile = (fraction: number) =>
      rents[Math.floor((rents.length - 1) * fraction)];
    const middle = Math.floor(rents.length / 2);
    const medianRent =
      rents.length % 2
        ? rents[middle]
        : Math.round((rents[middle - 1] + rents[middle]) / 2);

    return {
      city,
      area: matchedFilters.includes('area')
        ? (query.area?.trim() ?? null)
        : null,
      rentalDuration: query.rentalDuration ?? RentalDuration.MONTHLY,
      matchedFilters,
      sampleSize: comparables.length,
      medianRent,
      lowerRange: percentile(0.25),
      upperRange: percentile(0.75),
      comparables: comparables.slice(0, 10),
      notice:
        'Estimate uses current published Rentra listings only; it is a comparison guide, not a guaranteed market valuation.',
    };
  }

  async areaInsights(city: string, area?: string) {
    const normalizedCity = city.trim();
    if (normalizedCity.length < 2)
      throw new BadRequestException(
        'Enter a city with at least two characters',
      );
    const listings = await this.prisma.listing.findMany({
      where: {
        publicationStatus: ListingPublicationStatus.PUBLISHED,
        availability: ListingAvailability.AVAILABLE,
        AND: [publicAvailableInventoryFilter(), publicListingAgreementFilter()],
        city: { contains: normalizedCity, mode: 'insensitive' },
        ...(area?.trim()
          ? { area: { contains: area.trim(), mode: 'insensitive' } }
          : {}),
      },
      take: 500,
      select: {
        id: true,
        area: true,
        rent: true,
        estimatedUtilities: true,
        utilitiesIncluded: true,
        type: true,
        amenities: { select: { amenity: { select: { name: true } } } },
      },
    });
    const groups = new Map<string, typeof listings>();
    for (const listing of listings)
      groups.set(listing.area || 'Area not specified', [
        ...(groups.get(listing.area || 'Area not specified') ?? []),
        listing,
      ]);
    const summarize = (rows: typeof listings) => {
      const rents = rows.map((row) => row.rent).sort((a, b) => a - b);
      const utilities = rows
        .filter((row) => row.estimatedUtilities != null)
        .map((row) => row.estimatedUtilities as number)
        .sort((a, b) => a - b);
      const median = (values: number[]) =>
        values.length
          ? values.length % 2
            ? values[(values.length - 1) / 2]
            : Math.round(
                (values[values.length / 2 - 1] + values[values.length / 2]) / 2,
              )
          : null;
      const counts = new Map<string, number>();
      rows.forEach((row) =>
        row.amenities.forEach(({ amenity }) =>
          counts.set(amenity.name, (counts.get(amenity.name) ?? 0) + 1),
        ),
      );
      return {
        listingCount: rows.length,
        rentMedian: median(rents),
        rentMin: rents[0] ?? null,
        rentMax: rents.at(-1) ?? null,
        utilitiesMedian: median(utilities),
        commonAmenities: [...counts]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([name, count]) => ({ name, count })),
      };
    };
    return {
      source: 'Published Rentra listings only',
      city: normalizedCity,
      listingCount: listings.length,
      overall: summarize(listings),
      areas: [...groups]
        .map(([name, rows]) => ({ name, ...summarize(rows) }))
        .sort((a, b) => b.listingCount - a.listingCount),
    };
  }

  async findById(id: string) {
    const listing = await this.prisma.listing.findUnique({
      where: { id },
      include: this.listingInclude(),
    });
    if (!listing) throw new NotFoundException('Listing not found');
    return this.withRentraVerified(listing);
  }

  async findPublicById(
    id: string,
    viewerId?: string,
    viewerRoles: string[] = [],
  ) {
    const listing = await this.prisma.listing.findUnique({
      where: { id },
      include: this.listingInclude(),
    });
    if (
      !listing ||
      (listing.publicationStatus !== ListingPublicationStatus.PUBLISHED &&
        listing.landlordId !== viewerId &&
        !viewerRoles.includes('ADMIN')) ||
      (listing &&
        listing.type !== PropertyType.HOSTEL &&
        listing.landlordId !== viewerId &&
        !viewerRoles.includes('ADMIN') &&
        (await this.prisma.agreement.findFirst({
          where: {
            listingId: id,
            status: AgreementStatus.ACTIVE,
            OR: [{ endDate: null }, { endDate: { gt: new Date() } }],
          },
          select: { id: true },
        })))
    ) {
      throw new NotFoundException('Listing not found');
    }
    const withVerification = this.withRentraVerified(listing);
    const recentRequests = await this.prisma.rentalRequest.findMany({
      where: {
        landlordId: listing.landlordId,
        createdAt: { gte: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000) },
      },
      select: { createdAt: true, respondedAt: true },
      take: 200,
      orderBy: { createdAt: 'desc' },
    });
    const responded = recentRequests.filter((request) => request.respondedAt);
    const averageResponseHours = responded.length
      ? Math.round(
          (responded.reduce(
            (sum, request) =>
              sum +
              (request.respondedAt!.getTime() - request.createdAt.getTime()) /
                3_600_000,
            0,
          ) /
            responded.length) *
            10,
        ) / 10
      : null;
    return {
      ...withVerification,
      landlordResponseRate: recentRequests.length
        ? Math.round((responded.length / recentRequests.length) * 100)
        : null,
      landlordAverageResponseHours: averageResponseHours,
      landlordResponseSampleSize: recentRequests.length,
    };
  }

  async recordView(listingId: string, sessionId?: string, userId?: string) {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: { id: true },
    });
    if (!listing) throw new NotFoundException('Listing not found');

    if (sessionId || userId) {
      const recentView = await this.prisma.propertyView.findFirst({
        where: {
          listingId,
          ...(userId ? { userId } : { sessionId }),
          viewedAt: { gte: new Date(Date.now() - 30 * 60 * 1000) },
        },
      });
      if (recentView) return recentView;
    }

    return this.prisma.propertyView.create({
      data: { listingId, sessionId, userId },
    });
  }

  async update(id: string, landlordId: string, dto: UpdateListingDto) {
    const current = await this.assertOwner(id, landlordId);
    const rentInputsChanged = [
      dto.city,
      dto.area,
      dto.rent,
      dto.sqft,
      dto.bedrooms,
      dto.bathrooms,
      dto.furnishedStatus,
      dto.rentalDuration,
    ].some((value) => value !== undefined);
    const nextDuration = dto.rentalDuration ?? current.rentalDuration;
    const nextSizeMarla = (dto.sqft ?? current.sqft) / 272.25;
    const rentEstimate =
      rentInputsChanged &&
      nextSizeMarla > 0 &&
      (nextDuration === RentalDuration.MONTHLY ||
        nextDuration === RentalDuration.LONG_TERM)
        ? await this.rentEstimateService.estimateForListing({
            city: dto.city ?? current.city,
            area: dto.area ?? current.area,
            propertyType: dto.propertyType ?? current.type,
            bedrooms: dto.bedrooms ?? current.bedrooms,
            bathrooms: dto.bathrooms ?? current.bathrooms,
            sizeMarla: nextSizeMarla,
            furnished:
              (dto.furnishedStatus ?? current.furnishedStatus) ===
              FurnishedStatus.FURNISHED,
            listedRent: dto.rent ?? current.rent,
          })
        : null;
    const materialDetailsChanged = [
      dto.title,
      dto.description,
      dto.address,
      dto.city,
      dto.area,
      dto.latitude,
      dto.longitude,
      dto.sqft,
      dto.propertyType,
    ].some((value) => value !== undefined);
    const data: Prisma.ListingUpdateInput = {
      ...(dto.title !== undefined && { title: dto.title }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.rules !== undefined && { rules: dto.rules }),
      ...(dto.address !== undefined && { address: dto.address }),
      ...(dto.city !== undefined && { city: dto.city }),
      ...(dto.area !== undefined && { area: dto.area }),
      ...(dto.rent !== undefined && { rent: dto.rent }),
      ...(rentInputsChanged && {
        estimatedRent: rentEstimate?.estimatedRent ?? null,
        priceBadge: rentEstimate?.priceBadge ?? null,
      }),
      ...(dto.deposit !== undefined && { deposit: dto.deposit }),
      ...(dto.rentalDuration !== undefined && {
        rentalDuration: dto.rentalDuration,
      }),
      ...(dto.availableFrom !== undefined && {
        availableFrom: new Date(dto.availableFrom),
      }),
      ...(dto.latitude !== undefined && { latitude: dto.latitude }),
      ...(dto.longitude !== undefined && { longitude: dto.longitude }),
      ...(dto.sqft !== undefined && { sqft: dto.sqft }),
      ...(dto.propertyType !== undefined && { type: dto.propertyType }),
      ...(dto.bedrooms !== undefined && { bedrooms: dto.bedrooms }),
      ...(dto.bathrooms !== undefined && { bathrooms: dto.bathrooms }),
      ...(dto.unitCount !== undefined && { unitCount: dto.unitCount }),
      ...(dto.roomCount !== undefined && { roomCount: dto.roomCount }),
      ...(dto.furnishedStatus !== undefined && {
        furnishedStatus: dto.furnishedStatus,
      }),
      ...(dto.availability !== undefined && { availability: dto.availability }),
    };

    const listing = await this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.listing.update({
        where: { id },
        data,
      });
      if (materialDetailsChanged && current.propertyId) {
        const invalidated = await transaction.property.updateMany({
          where: {
            id: current.propertyId,
            verificationStatus: VerificationStatus.APPROVED,
          },
          data: { verificationStatus: VerificationStatus.UNVERIFIED },
        });
        if (invalidated.count === 1) {
          await this.auditService.record(transaction, {
            actorId: landlordId,
            actorRole: 'LANDLORD',
            entityType: 'PROPERTY',
            entityId: current.propertyId,
            action: 'PROPERTY_VERIFICATION_INVALIDATED_BY_UPDATE',
            previousStatus: VerificationStatus.APPROVED,
            newStatus: VerificationStatus.UNVERIFIED,
            reason: 'Material property details changed',
          });
        }
      }
      return updated;
    });
    if (dto.imageUrl) {
      await this.prisma.propertyImage.create({
        data: { listingId: id, url: dto.imageUrl },
      });
    }
    return this.findById(listing.id);
  }

  async delete(id: string, landlordId: string) {
    await this.assertOwner(id, landlordId);
    return this.prisma.listing.delete({ where: { id } });
  }

  async publish(id: string, landlordId: string) {
    await this.assertOwner(id, landlordId);
    return this.prisma.listing.update({
      where: { id },
      data: { publicationStatus: ListingPublicationStatus.PUBLISHED },
    });
  }

  async unpublish(id: string, landlordId: string) {
    await this.assertOwner(id, landlordId);
    return this.prisma.listing.update({
      where: { id },
      data: { publicationStatus: ListingPublicationStatus.UNPUBLISHED },
    });
  }

  async setAvailability(
    id: string,
    landlordId: string,
    availability: ListingAvailability,
  ) {
    await this.assertOwner(id, landlordId);
    return this.prisma.listing.update({
      where: { id },
      data: { availability },
    });
  }

  async updateHostelBedStatus(
    listingId: string,
    bedId: string,
    landlordId: string,
    dto: UpdateHostelBedStatusDto,
  ) {
    const listing = await this.assertOwner(listingId, landlordId);
    if (listing.type !== 'HOSTEL') {
      throw new BadRequestException(
        'Bed inventory is only available for hostels',
      );
    }

    return this.prisma.$transaction(async (transaction) => {
      await transaction.$executeRaw(Prisma.sql`
        SELECT pg_advisory_xact_lock(hashtext(${listing.propertyId ?? listingId}))
      `);
      const bed = await transaction.hostelBed.findFirst({
        where: { id: bedId, room: { listingId } },
        select: { id: true, status: true, hostelRoomId: true },
      });
      if (!bed) throw new NotFoundException('Hostel bed not found');

      if (
        dto.status === HostelBedStatus.AVAILABLE ||
        dto.status === HostelBedStatus.MAINTENANCE
      ) {
        const activeBooking = await transaction.booking.findFirst({
          where: {
            hostelBedId: bedId,
            status: { in: [...ACTIVE_HOSTEL_BOOKING_STATUSES] },
            endDate: { gt: new Date() },
          },
          select: { id: true },
        });
        if (activeBooking) {
          throw new BadRequestException(
            'A bed with an active booking cannot be made available or placed in maintenance',
          );
        }
      }

      const updatedBed = await transaction.hostelBed.update({
        where: { id: bedId },
        data: { status: dto.status },
        include: { room: true },
      });
      const availableBeds = await transaction.hostelBed.count({
        where: {
          hostelRoomId: bed.hostelRoomId,
          status: HostelBedStatus.AVAILABLE,
        },
      });
      await transaction.hostelRoom.update({
        where: { id: bed.hostelRoomId },
        data: { availableBeds },
      });
      const inventory = await transaction.hostelRoom.aggregate({
        where: { listingId },
        _sum: { availableBeds: true },
      });
      await transaction.hostelDetails.updateMany({
        where: { listingId },
        data: { availableBeds: inventory._sum.availableBeds ?? 0 },
      });
      return updatedBed;
    });
  }

  async getByLandlord(landlordId: string, query: ListingQueryDto) {
    const where: Prisma.ListingWhereInput = { landlordId };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: {
          [query.sortBy ?? ListingSortBy.CREATED_AT]:
            query.sortOrder ?? SortOrder.DESC,
        },
        include: this.listingInclude(),
      }),
      this.prisma.listing.count({ where }),
    ]);
    return {
      items: items.map((listing) => this.withRentraVerified(listing)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async getLandlordAnalytics(landlordId: string) {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const listings = await this.prisma.listing.findMany({
      where: { landlordId },
      select: { id: true },
    });
    const listingIds = listings.map((listing) => listing.id);
    const [viewsThisMonth, favorites, requests] = await Promise.all([
      this.prisma.propertyView.count({
        where: { listingId: { in: listingIds }, viewedAt: { gte: monthStart } },
      }),
      this.prisma.favorite.count({ where: { listingId: { in: listingIds } } }),
      this.prisma.rentalRequest.count({
        where: { listingId: { in: listingIds } },
      }),
    ]);
    return { viewsThisMonth, favorites, requests };
  }

  async addImage(id: string, landlordId: string, dto: PropertyImageDto) {
    await this.assertOwner(id, landlordId);
    return this.prisma.propertyImage.create({
      data: {
        listingId: id,
        url: dto.url,
        publicId: dto.publicId,
        altText: dto.altText,
        sortOrder: dto.sortOrder,
      },
    });
  }

  async removeImage(listingId: string, imageId: string, landlordId: string) {
    await this.assertOwner(listingId, landlordId);
    const image = await this.prisma.propertyImage.findFirst({
      where: { id: imageId, listingId },
    });
    if (!image) throw new NotFoundException('Property image not found');
    return this.prisma.propertyImage.delete({ where: { id: imageId } });
  }

  async setAmenities(id: string, landlordId: string, dto: AmenitiesDto) {
    await this.assertOwner(id, landlordId);
    const names = [
      ...new Set(dto.amenities.map((name) => name.trim()).filter(Boolean)),
    ];
    return this.prisma.$transaction(async (transaction) => {
      await transaction.propertyAmenity.deleteMany({
        where: { listingId: id },
      });
      for (const name of names) {
        const amenity = await transaction.amenity.upsert({
          where: { name },
          create: { name },
          update: {},
        });
        await transaction.propertyAmenity.create({
          data: { listingId: id, amenityId: amenity.id },
        });
      }
      const listing = await transaction.listing.findUnique({
        where: { id },
        include: this.listingInclude(),
      });
      return listing ? this.withRentraVerified(listing) : null;
    });
  }

  private async assertLandlord(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { roles: true },
    });
    if (user?.roles.includes(Role.ADMIN)) {
      throw new ForbiddenException(
        'Administrator accounts cannot create listings',
      );
    }
    const profile = await this.prisma.landlordProfile.findUnique({
      where: { userId },
    });
    if (!profile)
      throw new ForbiddenException(
        'Create a landlord profile before managing properties',
      );
  }

  private async assertOwner(id: string, landlordId: string) {
    const listing = await this.prisma.listing.findUnique({ where: { id } });
    if (!listing) throw new NotFoundException('Listing not found');
    if (listing.landlordId !== landlordId)
      throw new ForbiddenException('You can only manage your own properties');
    return listing;
  }

  private listingInclude() {
    return {
      landlord: {
        select: {
          id: true,
          fullName: true,
          isVerified: true,
          trustScore: true,
        },
      },
      property: {
        select: {
          id: true,
          latitude: true,
          longitude: true,
          status: true,
          verificationStatus: true,
          estimatedUtilities: true,
          utilitiesIncluded: true,
          images: {
            orderBy: [
              { sortOrder: 'asc' as const },
              { createdAt: 'asc' as const },
            ],
            select: {
              id: true,
              url: true,
              altText: true,
              sortOrder: true,
              isPrimary: true,
            },
          },
          verificationSubmissions: {
            where: { status: VerificationStatus.APPROVED },
            orderBy: { reviewedAt: 'desc' as const },
            take: 1,
            select: { reviewedAt: true },
          },
          hotel: {
            select: {
              rooms: {
                orderBy: { roomNumber: 'asc' as const },
                select: {
                  roomNumber: true,
                  floor: true,
                  isAvailable: true,
                  roomType: { select: { category: true, bedType: true } },
                  rentalRequests: {
                    where: { status: 'PENDING' as const },
                    select: { id: true },
                  },
                },
              },
            },
          },
        },
      },
      images: { orderBy: { sortOrder: 'asc' as const } },
      amenities: { include: { amenity: true } },
      location: {
        include: {
          parent: {
            include: {
              parent: { include: { parent: { include: { parent: true } } } },
            },
          },
        },
      },
      hostelDetails: true,
      hostelRooms: {
        orderBy: { roomNumber: 'asc' as const },
        include: { beds: { orderBy: { bedNumber: 'asc' as const } } },
      },
      _count: {
        select: { propertyViews: true, favorites: true, rentalRequests: true },
      },
    };
  }

  private withRentraVerified<
    T extends {
      images?: ListingImageProjection[];
      property?: {
        verificationStatus: VerificationStatus;
        verificationSubmissions?: Array<{ reviewedAt: Date | null }>;
        images?: ListingImageProjection[];
      } | null;
    },
  >(listing: T) {
    const imageByUrl = new Map<string, ListingImageProjection>();
    for (const image of [
      ...(listing.images ?? []),
      ...(listing.property?.images ?? []),
    ]) {
      if (!imageByUrl.has(image.url)) imageByUrl.set(image.url, image);
    }
    const property = listing.property
      ? { ...listing.property, images: undefined }
      : listing.property;
    return {
      ...listing,
      ...(listing.property ? { property } : {}),
      images: [...imageByUrl.values()].sort(
        (left, right) =>
          Number(Boolean(right.isPrimary)) - Number(Boolean(left.isPrimary)) ||
          (left.sortOrder ?? 0) - (right.sortOrder ?? 0),
      ),
      isRentraVerified:
        listing.property?.verificationStatus === VerificationStatus.APPROVED,
      lastVerifiedAt:
        listing.property?.verificationSubmissions?.[0]?.reviewedAt ?? null,
    };
  }

  private validateHostelPayload(dto: CreateListingDto) {
    if (dto.propertyType !== 'HOSTEL') {
      if (dto.hostel)
        throw new BadRequestException(
          'Hostel details are only valid for HOSTEL listings',
        );
      return;
    }

    const hostel = dto.hostel;
    if (!hostel)
      throw new BadRequestException(
        'Hostel details are required for hostel listings',
      );

    const roomCapacity = hostel.rooms.reduce(
      (total, room) => total + room.capacity,
      0,
    );
    const availableBeds = hostel.rooms.reduce(
      (total, room) => total + room.availableBeds,
      0,
    );
    if (
      hostel.rooms.some(
        (room) =>
          room.availableBeds > room.capacity ||
          (room.price !== undefined && !Number.isSafeInteger(room.price)),
      )
    ) {
      throw new BadRequestException(
        'Each room availableBeds must not exceed capacity and bed prices must be whole numbers',
      );
    }
    if (
      roomCapacity !== hostel.bedCapacity ||
      availableBeds !== hostel.availableBeds
    ) {
      throw new BadRequestException(
        'Hostel bed totals must match the room inventory',
      );
    }
    if (hostel.availableBeds > hostel.bedCapacity) {
      throw new BadRequestException(
        'Available beds cannot exceed bed capacity',
      );
    }
  }
}
