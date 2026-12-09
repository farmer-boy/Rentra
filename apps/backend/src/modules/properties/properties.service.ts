import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHmac } from 'crypto';
import {
  FurnishedStatus,
  AgreementStatus,
  HostelBedStatus,
  HostelGenderPolicy,
  ListingAvailability,
  ListingPublicationStatus,
  ListingStatus,
  Prisma,
  PropertyStatus,
  Role,
  RentalDuration,
  PropertyType,
  VerificationStatus,
  VerificationKind,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { UploadService, ImageUploadFile } from '../listings/upload.service';
import { LocationsService } from '../locations/locations.service';
import { CreatePropertyDto } from './dto/create-property.dto';
import { PropertyQueryDto } from './dto/property-query.dto';
import { UpdatePropertyDto } from './dto/update-property.dto';
import { UpdatePropertyImageDto } from './dto/update-property-image.dto';
import {
  PropertySearchDto,
  PropertySearchSort,
} from './dto/property-search.dto';
import { PropertyStatsQueryDto } from './dto/property-stats-query.dto';
import { NearbyPropertiesDto } from './dto/nearby-properties.dto';
import { AuditService } from '../audit/audit.service';
import { RentEstimateService } from '../rent-estimate/rent-estimate.service';
import {
  inspectPropertyImage,
  PROPERTY_PHOTO_CATEGORIES,
} from './property-image-validation';

const EARTH_RADIUS_KM = 6371.0088;
const HOTEL_PROPERTY_TYPES = new Set<PropertyType>([
  PropertyType.HOTEL,
  PropertyType.GUEST_HOUSE,
  PropertyType.RESORT,
]);

@Injectable()
export class PropertiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly locationsService: LocationsService,
    private readonly uploadService: UploadService,
    private readonly auditService: AuditService,
    private readonly rentEstimateService: RentEstimateService,
  ) {}

  async create(ownerId: string, dto: CreatePropertyDto) {
    this.validateCoordinates(dto.latitude, dto.longitude);
    const usesHotelInventory = HOTEL_PROPERTY_TYPES.has(dto.type);
    const hotelRoomTypes = usesHotelInventory
      ? dto.hotelRoomTypes?.length
        ? dto.hotelRoomTypes
        : [
            {
              name: 'Standard',
              capacity: dto.hotelGuestsPerRoom ?? 2,
              price: dto.price,
              numberOfRooms: dto.hotelRoomCount ?? 1,
            },
          ]
      : [];
    if (hotelRoomTypes.some((roomType) => roomType.price <= 0)) {
      throw new BadRequestException(
        'Every hotel room type must have a nightly price greater than zero',
      );
    }
    for (const roomType of hotelRoomTypes) {
      if (roomType.floorRoomCounts) {
        const floorTotal = roomType.floorRoomCounts.reduce(
          (sum, item) => sum + item.numberOfRooms,
          0,
        );
        if (floorTotal !== roomType.numberOfRooms) {
          throw new BadRequestException(
            `Floor room counts for ${roomType.name} must add up to ${roomType.numberOfRooms}`,
          );
        }
        if (
          roomType.floorRoomCounts.some(
            (item) => item.numberOfRooms > 0 && !item.floor.trim(),
          )
        ) {
          throw new BadRequestException(
            'Every assigned room must have a floor',
          );
        }
      }
    }
    const propertyPrice = usesHotelInventory
      ? Math.min(...hotelRoomTypes.map((roomType) => roomType.price))
      : dto.price;
    const hotelRoomCount = usesHotelInventory
      ? hotelRoomTypes.reduce(
          (count, roomType) => count + roomType.numberOfRooms,
          0,
        )
      : 0;
    if (
      usesHotelInventory &&
      dto.hotelRoomCount !== undefined &&
      dto.hotelRoomCount !== hotelRoomCount
    ) {
      throw new BadRequestException(
        `Room type quantities total ${hotelRoomCount}, but hotelRoomCount is ${dto.hotelRoomCount}`,
      );
    }
    if (hotelRoomCount > 500) {
      throw new BadRequestException(
        'Hotel inventory cannot exceed 500 rooms per property',
      );
    }
    const hostelRoomCount = dto.hostelRoomCount ?? 1;
    const hostelBedsPerRoom = dto.hostelBedsPerRoom ?? 1;
    const hostelCapacity = hostelRoomCount * hostelBedsPerRoom;
    const hostelInitiallyOccupiedBeds = dto.hostelInitiallyOccupiedBeds ?? 0;
    if (dto.type === PropertyType.HOSTEL && hostelCapacity > 1000) {
      throw new BadRequestException('Total hostel beds cannot exceed 1,000');
    }
    if (
      dto.type === PropertyType.HOSTEL &&
      hostelInitiallyOccupiedBeds > hostelCapacity
    ) {
      throw new BadRequestException(
        'Occupied beds cannot exceed total hostel capacity',
      );
    }
    const location = await this.locationsService.resolveLocationPath({
      country: dto.country,
      province: dto.province,
      city: dto.city,
      area: dto.area,
      blockSector: dto.blockSector,
    });
    const status = PropertyStatus.PENDING_VERIFICATION;
    const listingStatus = this.toListingStatus(status);
    const sizeMarla =
      dto.areaSizeSqft !== undefined
        ? dto.areaSizeSqft / 272.25
        : (dto.areaSizeMarla ?? 0);
    const rentEstimate =
      sizeMarla > 0 &&
      dto.city.trim().length > 0 &&
      dto.area.trim().length > 0 &&
      !usesHotelInventory &&
      (dto.rentalMode === RentalDuration.MONTHLY ||
        dto.rentalMode === RentalDuration.LONG_TERM)
        ? await this.rentEstimateService.estimateForListing({
            city: dto.city,
            area: dto.area,
            propertyType: dto.type,
            bedrooms: dto.bedrooms,
            bathrooms: dto.bathrooms,
            sizeMarla,
            furnished:
              (dto.furnishedStatus ?? FurnishedStatus.UNFURNISHED) ===
              FurnishedStatus.FURNISHED,
            listedRent: dto.price,
          })
        : null;

    const property = await this.prisma.$transaction(async (transaction) => {
      const owner = await transaction.user.findUnique({
        where: { id: ownerId },
        select: { roles: true },
      });
      if (!owner) throw new NotFoundException('Property owner not found');
      if (owner.roles.includes(Role.ADMIN)) {
        throw new ForbiddenException(
          'Administrator accounts cannot create listings',
        );
      }
      const roles = new Set([...owner.roles, Role.TENANT, Role.LANDLORD]);
      if (roles.size !== owner.roles.length) {
        await transaction.user.update({
          where: { id: ownerId },
          data: { roles: [...roles] },
        });
      }

      const createdProperty = await transaction.property.create({
        data: {
          ownerId,
          title: dto.title.trim(),
          description: dto.description,
          propertyType: dto.type,
          rentalMode: usesHotelInventory
            ? RentalDuration.NIGHTLY
            : dto.rentalMode,
          price: propertyPrice,
          securityDeposit: dto.securityDeposit,
          estimatedUtilities: dto.estimatedUtilities,
          utilitiesIncluded: dto.utilitiesIncluded,
          bedrooms:
            dto.type === PropertyType.HOSTEL || usesHotelInventory
              ? 0
              : dto.bedrooms,
          bathrooms:
            dto.type === PropertyType.HOSTEL || usesHotelInventory
              ? 0
              : dto.bathrooms,
          areaSizeSqft: dto.areaSizeSqft,
          areaSizeMarla: dto.areaSizeMarla,
          areaSizeUnit: dto.areaSizeUnit,
          floor: dto.floor?.trim(),
          hostelBedsPerRoom: dto.hostelBedsPerRoom,
          hostelRentPerBed: dto.hostelRentPerBed,
          hostelGenderPolicy: dto.hostelGenderPolicy,
          mealsIncluded: dto.mealsIncluded ?? false,
          furnishedStatus: dto.furnishedStatus ?? FurnishedStatus.UNFURNISHED,
          availability: dto.availability ?? ListingAvailability.AVAILABLE,
          rules: dto.rules,
          status,
          country: dto.country.trim(),
          city: dto.city.trim(),
          area: dto.area.trim(),
          address: dto.address.trim(),
          latitude: dto.latitude,
          longitude: dto.longitude,
          nearbyLandmarks: (dto.nearbyLandmarks ??
            []) as unknown as Prisma.InputJsonValue,
          locationId: location.id,
          listings: {
            create: {
              title: dto.title.trim(),
              description: dto.description ?? '',
              rules: dto.rules,
              area: dto.area.trim(),
              city: dto.city.trim(),
              address: dto.address.trim(),
              type: dto.type,
              bedrooms:
                dto.type === PropertyType.HOSTEL || usesHotelInventory
                  ? 0
                  : dto.bedrooms,
              bathrooms:
                dto.type === PropertyType.HOSTEL || usesHotelInventory
                  ? 0
                  : dto.bathrooms,
              unitCount: 1,
              roomCount:
                dto.type === PropertyType.HOSTEL
                  ? hostelRoomCount
                  : HOTEL_PROPERTY_TYPES.has(dto.type)
                    ? hotelRoomCount
                    : dto.bedrooms,
              sqft: dto.areaSizeSqft ?? 0,
              rent: propertyPrice,
              estimatedRent: rentEstimate?.estimatedRent ?? null,
              priceBadge: rentEstimate?.priceBadge ?? null,
              deposit: dto.securityDeposit,
              estimatedUtilities: dto.estimatedUtilities,
              utilitiesIncluded: dto.utilitiesIncluded,
              rentalDuration: usesHotelInventory
                ? RentalDuration.NIGHTLY
                : dto.rentalMode,
              listingMode: this.toListingMode(
                usesHotelInventory ? RentalDuration.NIGHTLY : dto.rentalMode,
              ),
              latitude: dto.latitude,
              longitude: dto.longitude,
              nearbyLandmarks: (dto.nearbyLandmarks ??
                []) as unknown as Prisma.InputJsonValue,
              status: listingStatus,
              publicationStatus: this.toPublicationStatus(status),
              availability: dto.availability ?? ListingAvailability.AVAILABLE,
              furnishedStatus:
                dto.furnishedStatus ?? FurnishedStatus.UNFURNISHED,
              landlordId: ownerId,
              locationId: location.id,
              ...(dto.type === PropertyType.HOSTEL && {
                hostelDetails: {
                  create: {
                    buildingName: dto.title.trim(),
                    genderPolicy:
                      dto.hostelGenderPolicy ?? HostelGenderPolicy.MIXED,
                    bedCapacity: hostelCapacity,
                    availableBeds: hostelCapacity - hostelInitiallyOccupiedBeds,
                    messIncluded: dto.mealsIncluded ?? false,
                    wifiIncluded: dto.hostelWifiIncluded ?? false,
                    laundryIncluded: dto.hostelLaundryIncluded ?? false,
                    electricityIncluded: dto.hostelElectricityIncluded ?? false,
                    securityIncluded: dto.hostelSecurityIncluded ?? false,
                  },
                },
                hostelRooms: {
                  create: Array.from(
                    { length: hostelRoomCount },
                    (_, roomIndex) => ({
                      roomNumber: `Room ${roomIndex + 1}`,
                      roomType: 'STANDARD',
                      capacity: hostelBedsPerRoom,
                      availableBeds:
                        hostelBedsPerRoom -
                        Math.max(
                          0,
                          Math.min(
                            hostelBedsPerRoom,
                            hostelInitiallyOccupiedBeds -
                              roomIndex * hostelBedsPerRoom,
                          ),
                        ),
                      genderPolicy: dto.hostelGenderPolicy,
                      price: dto.hostelRentPerBed ?? dto.price,
                      beds: {
                        create: Array.from(
                          { length: hostelBedsPerRoom },
                          (_, bedIndex) => ({
                            bedNumber: String(bedIndex + 1),
                            status:
                              roomIndex * hostelBedsPerRoom + bedIndex <
                              hostelInitiallyOccupiedBeds
                                ? HostelBedStatus.OCCUPIED
                                : HostelBedStatus.AVAILABLE,
                          }),
                        ),
                      },
                    }),
                  ),
                },
              }),
            },
          },
        },
        include: this.propertyInclude(),
      });
      if (HOTEL_PROPERTY_TYPES.has(dto.type)) {
        const hotel = await transaction.hotel.create({
          data: {
            propertyId: createdProperty.id,
            starRating: dto.hotelStarRating,
            totalFloors: dto.hotelTotalFloors,
            checkInTime: dto.hotelCheckInTime,
            checkOutTime: dto.hotelCheckOutTime,
            facilities: dto.hotelFacilities ?? [],
          },
        });
        let nextHotelRoomNumber = 1;
        for (const roomInput of hotelRoomTypes) {
          const floorRoomCounts = roomInput.floorRoomCounts;
          const floors = floorRoomCounts?.length
            ? [
                ...new Set(
                  floorRoomCounts
                    .filter((item) => item.numberOfRooms > 0)
                    .map((item) => item.floor.trim()),
                ),
              ]
            : (roomInput.floors ?? []);
          const assignedFloors = floorRoomCounts?.length
            ? floorRoomCounts.flatMap((item) =>
                Array.from({ length: item.numberOfRooms }, () =>
                  item.floor.trim(),
                ),
              )
            : [];
          const roomType = await transaction.roomType.create({
            data: {
              hotelId: hotel.id,
              name: roomInput.name.trim(),
              bedType: roomInput.bedType ?? 'DOUBLE',
              category: roomInput.category ?? 'STANDARD',
              attachedBathroom: roomInput.attachedBathroom ?? false,
              floors,
              capacity: roomInput.capacity,
              price: roomInput.price,
              mealPlan: roomInput.mealPlan ?? 'ROOM_ONLY',
              amenities: roomInput.amenities ?? [],
              numberOfRooms: roomInput.numberOfRooms,
            },
          });
          await transaction.hotelRoom.createMany({
            data: Array.from(
              { length: roomInput.numberOfRooms },
              (_, roomIndex) => ({
                hotelId: hotel.id,
                roomTypeId: roomType.id,
                roomNumber: `Room ${nextHotelRoomNumber++}`,
                floor: assignedFloors.length
                  ? assignedFloors[roomIndex]
                  : roomInput.floors?.length
                    ? roomInput.floors[roomIndex % roomInput.floors.length]
                    : null,
                capacity: roomInput.capacity,
                basePrice: roomInput.price,
                isAvailable: true,
              }),
            ),
          });
        }
      }
      return transaction.property.findUniqueOrThrow({
        where: { id: createdProperty.id },
        include: this.propertyInclude(),
      });
    });
    return this.withRentraVerified(property);
  }

  async findAll(query: PropertyQueryDto, requesterId?: string) {
    const accessFilter: Prisma.PropertyWhereInput = requesterId
      ? {
          OR: [
            { status: PropertyStatus.ACTIVE },
            { ownerId: requesterId },
            { managers: { some: { userId: requesterId } } },
          ],
        }
      : { status: PropertyStatus.ACTIVE };

    const where: Prisma.PropertyWhereInput = {
      ...accessFilter,
      ...(query.type && { propertyType: query.type }),
      ...(query.rentalMode && { rentalMode: query.rentalMode }),
      ...(query.furnishedStatus && { furnishedStatus: query.furnishedStatus }),
      ...(query.city && {
        city: { contains: query.city, mode: 'insensitive' },
      }),
      ...(query.area && {
        area: { contains: query.area, mode: 'insensitive' },
      }),
      AND: [
        {
          OR: [
            { propertyType: { not: PropertyType.HOSTEL } },
            {
              listings: {
                some: { hostelDetails: { is: { availableBeds: { gt: 0 } } } },
              },
            },
            ...(requesterId ? [{ ownerId: requesterId }] : []),
          ],
        },
      ],
      ...(query.locationId && { locationId: query.locationId }),
      ...((query.minPrice !== undefined || query.maxPrice !== undefined) && {
        price: { gte: query.minPrice, lte: query.maxPrice },
      }),
    };

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      this.prisma.property.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: this.propertyInclude(),
      }),
      this.prisma.property.count({ where }),
    ]);

    return {
      items: items.map((property) => this.withRentraVerified(property)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async search(query: PropertySearchDto) {
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    ) {
      throw new BadRequestException('minPrice cannot be greater than maxPrice');
    }
    const hasLatitude = query.latitude !== undefined;
    const hasLongitude = query.longitude !== undefined;
    const hasRadius = query.radiusKm !== undefined;
    if (hasLatitude !== hasLongitude || hasLatitude !== hasRadius) {
      throw new BadRequestException(
        'Nearby search requires latitude, longitude, and radiusKm together',
      );
    }

    const where: Prisma.PropertyWhereInput = {
      status: PropertyStatus.ACTIVE,
      ...(query.type && { propertyType: query.type }),
      AND: [
        {
          OR: [
            { propertyType: { not: PropertyType.HOSTEL } },
            {
              listings: {
                some: { hostelDetails: { is: { availableBeds: { gt: 0 } } } },
              },
            },
          ],
        },
      ],
      ...(query.rentalMode && { rentalMode: query.rentalMode }),
      ...(query.furnishedStatus && { furnishedStatus: query.furnishedStatus }),
      ...(query.availability && { availability: query.availability }),
      ...(query.bedrooms !== undefined && { bedrooms: query.bedrooms }),
      ...(query.bathrooms !== undefined && { bathrooms: query.bathrooms }),
      ...((query.minPrice !== undefined || query.maxPrice !== undefined) && {
        price: { gte: query.minPrice, lte: query.maxPrice },
      }),
      ...(query.keyword?.trim() && {
        OR: [
          { title: { contains: query.keyword.trim(), mode: 'insensitive' } },
          {
            description: {
              contains: query.keyword.trim(),
              mode: 'insensitive',
            },
          },
          { address: { contains: query.keyword.trim(), mode: 'insensitive' } },
          { city: { contains: query.keyword.trim(), mode: 'insensitive' } },
          { area: { contains: query.keyword.trim(), mode: 'insensitive' } },
        ],
      }),
    };

    const locationIds = await this.locationsService.findDescendantIds({
      CITY: query.city,
      AREA: query.area,
      BLOCK_SECTOR: query.subArea,
    });
    if (query.city || query.area || query.subArea) {
      where.locationId = { in: locationIds };
    }

    if (query.amenities?.length) {
      const existingAnd = Array.isArray(where.AND)
        ? where.AND
        : where.AND
          ? [where.AND]
          : [];
      const amenityFilters: Prisma.PropertyWhereInput[] = query.amenities.map(
        (name) => ({
          amenities: {
            some: {
              amenity: { is: { name: { equals: name, mode: 'insensitive' } } },
            },
          },
        }),
      );
      where.AND = [...existingAnd, ...amenityFilters];
    }

    let distanceById = new Map<string, number>();
    if (hasLatitude && hasLongitude && query.radiusKm !== undefined) {
      const latitude = query.latitude!;
      const longitude = query.longitude!;
      const radiusKm = query.radiusKm;
      const latitudeDelta = radiusKm / 110.574;
      const rawLongitudeDelta =
        radiusKm /
        (111.32 *
          Math.max(Math.abs(Math.cos((latitude * Math.PI) / 180)), 0.01));
      const longitudeBounds =
        rawLongitudeDelta >= 180
          ? Prisma.sql`TRUE`
          : longitude - rawLongitudeDelta < -180
            ? Prisma.sql`(
                "longitude" >= ${longitude - rawLongitudeDelta + 360}
                OR "longitude" <= ${longitude + rawLongitudeDelta}
              )`
            : longitude + rawLongitudeDelta > 180
              ? Prisma.sql`(
                  "longitude" >= ${longitude - rawLongitudeDelta}
                  OR "longitude" <= ${longitude + rawLongitudeDelta - 360}
                )`
              : Prisma.sql`"longitude" BETWEEN ${longitude - rawLongitudeDelta} AND ${longitude + rawLongitudeDelta}`;
      const distanceExpression = Prisma.sql`
        2 * ${EARTH_RADIUS_KM} * ASIN(SQRT(
          POWER(SIN(RADIANS("latitude" - ${latitude}) / 2), 2) +
          COS(RADIANS(${latitude})) * COS(RADIANS("latitude")) *
          POWER(SIN(RADIANS("longitude" - ${longitude}) / 2), 2)
        ))
      `;
      const nearby = await this.prisma.$queryRaw<
        Array<{ id: string; distanceKm: number }>
      >(Prisma.sql`
        SELECT "id", ${distanceExpression} AS "distanceKm"
        FROM "Property"
        WHERE "status" = ${PropertyStatus.ACTIVE}::"PropertyStatus"
          AND "latitude" BETWEEN ${latitude - latitudeDelta} AND ${latitude + latitudeDelta}
          AND ${longitudeBounds}
          AND ${distanceExpression} <= ${radiusKm}
      `);
      distanceById = new Map(
        nearby.map((property) => [property.id, Number(property.distanceKm)]),
      );
      where.id = { in: nearby.map((property) => property.id) };
    }

    const orderBy: Prisma.PropertyOrderByWithRelationInput[] =
      this.searchOrderBy(query.sort);
    const skip = (query.page - 1) * query.limit;
    const [properties, total] = await Promise.all([
      this.prisma.property.findMany({
        where,
        skip,
        take: query.limit,
        orderBy,
        include: {
          ...this.propertyInclude(),
          _count: { select: { views: true, favorites: true } },
        },
      }),
      this.prisma.property.count({ where }),
    ]);

    return {
      items: properties.map((property) => ({
        ...this.withRentraVerified(property),
        ...(distanceById.has(property.id) && {
          distanceKm: distanceById.get(property.id),
        }),
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
      filters: { ...query, status: PropertyStatus.ACTIVE },
    };
  }

  async findNearby(query: NearbyPropertiesDto) {
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    ) {
      throw new BadRequestException('minPrice cannot be greater than maxPrice');
    }

    const results = await this.search({
      ...query,
      radiusKm: query.radius,
      page: 1,
      limit: query.limit,
      sort: PropertySearchSort.RECOMMENDED,
    });
    const items = [...results.items].sort(
      (left, right) =>
        (left.distanceKm ?? Infinity) - (right.distanceKm ?? Infinity),
    );

    return {
      center: { latitude: query.latitude, longitude: query.longitude },
      radiusKm: query.radius,
      total: results.pagination.total,
      items,
      markers: items.map((property) => ({
        id: property.id,
        title: property.title,
        latitude: property.latitude,
        longitude: property.longitude,
        price: property.price,
        type: property.propertyType,
        distanceKm: property.distanceKm,
        isRentraVerified: property.isRentraVerified,
      })),
    };
  }

  async findById(id: string, requesterId?: string) {
    const property = await this.prisma.property.findUnique({
      where: { id },
      include: this.propertyInclude(),
    });
    if (!property) throw new NotFoundException('Property not found');

    if (
      property.status !== PropertyStatus.ACTIVE &&
      (!requesterId || !(await this.canManage(property.id, requesterId)))
    ) {
      throw new NotFoundException('Property not found');
    }

    return this.withRentraVerified(property);
  }

  async recordView(
    propertyId: string,
    userId: string | undefined,
    clientSessionId: string | undefined,
    clientIp: string | undefined,
    userAgent: string | undefined,
  ) {
    const property = await this.prisma.property.findUnique({
      where: { id: propertyId },
      select: { id: true, ownerId: true, status: true },
    });
    if (!property) throw new NotFoundException('Property not found');

    if (property.status !== PropertyStatus.ACTIVE) {
      if (!userId || !(await this.canManage(propertyId, userId))) {
        throw new NotFoundException('Property not found');
      }
    }
    if (
      userId &&
      (property.ownerId === userId ||
        (await this.canManage(propertyId, userId)))
    ) {
      return { tracked: false, reason: 'OWNER_OR_MANAGER_VIEW' };
    }

    const sessionId = this.hashViewIdentity(
      clientSessionId
        ? `browser:${clientSessionId}`
        : `anonymous:${clientIp ?? 'unknown'}:${userAgent ?? 'unknown'}`,
    );
    const identityKey = userId ? `user:${userId}` : `session:${sessionId}`;
    const now = new Date();
    const dedupeSince = new Date(now.getTime() - 30 * 60 * 1000);
    const listing = await this.prisma.listing.findFirst({
      where: { propertyId },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    });

    return this.prisma.$transaction(async (transaction) => {
      await transaction.$executeRaw(Prisma.sql`
        SELECT pg_advisory_xact_lock(hashtext(${propertyId}), hashtext(${identityKey}))
      `);

      const recentView = await transaction.propertyView.findFirst({
        where: {
          OR: [{ propertyId }, ...(listing ? [{ listingId: listing.id }] : [])],
          viewedAt: { gte: dedupeSince },
          ...(userId ? { userId } : { sessionId }),
        },
        select: { id: true, viewedAt: true },
      });
      if (recentView) {
        return {
          tracked: false,
          reason: 'DUPLICATE_VIEW',
          viewedAt: recentView.viewedAt,
        };
      }

      const view = await transaction.propertyView.create({
        data: {
          propertyId,
          listingId: listing?.id,
          userId: userId ?? null,
          sessionId,
          viewedAt: now,
        },
        select: { id: true, propertyId: true, viewedAt: true },
      });
      return { tracked: true, view };
    });
  }

  async getStats(
    propertyId: string,
    requesterId: string,
    query: PropertyStatsQueryDto,
  ) {
    await this.assertCanManage(propertyId, requesterId);
    const property = await this.prisma.property.findUnique({
      where: { id: propertyId },
      select: { id: true, listings: { select: { id: true } } },
    });
    if (!property) throw new NotFoundException('Property not found');

    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - (query.days - 1));
    const listingIds = property.listings.map((listing) => listing.id);
    const favoriteTargets: Prisma.FavoriteWhereInput[] = [
      { propertyId },
      ...(listingIds.length ? [{ listingId: { in: listingIds } }] : []),
    ];
    const listingViewsClause = listingIds.length
      ? Prisma.sql`"listingId" IN (${Prisma.join(listingIds)})`
      : Prisma.sql`FALSE`;

    const [totalViews, dailyViews, favorites, rentalRequests, bookings] =
      await Promise.all([
        this.prisma.propertyView.count({
          where: {
            OR: [
              { propertyId },
              ...(listingIds.length ? [{ listingId: { in: listingIds } }] : []),
            ],
          },
        }),
        this.prisma.$queryRaw<Array<{ day: string; count: number }>>(Prisma.sql`
          SELECT TO_CHAR(
                   DATE_TRUNC('day', "viewedAt" AT TIME ZONE 'UTC'),
                   'YYYY-MM-DD'
                 ) AS "day",
                 COUNT(*)::int AS "count"
          FROM "PropertyView"
          WHERE (
            "propertyId" = ${propertyId}
            OR ${listingViewsClause}
          ) AND "viewedAt" >= ${since}
          GROUP BY DATE_TRUNC('day', "viewedAt" AT TIME ZONE 'UTC')
          ORDER BY DATE_TRUNC('day', "viewedAt" AT TIME ZONE 'UTC')
        `),
        this.prisma.favorite.findMany({
          where: { OR: favoriteTargets },
          select: { userId: true },
          distinct: ['userId'],
        }),
        this.prisma.rentalRequest.count({
          where: {
            OR: [
              { propertyId },
              ...(listingIds.length ? [{ listingId: { in: listingIds } }] : []),
            ],
          },
        }),
        this.prisma.booking.count({
          where: {
            OR: [
              { propertyId },
              ...(listingIds.length ? [{ listingId: { in: listingIds } }] : []),
            ],
          },
        }),
      ]);

    const countsByDay = new Map(
      dailyViews.map((row) => [row.day, Number(row.count)]),
    );
    const viewsOverTime = Array.from({ length: query.days }, (_, index) => {
      const day = new Date(since);
      day.setUTCDate(since.getUTCDate() + index);
      const date = day.toISOString().slice(0, 10);
      return { date, views: countsByDay.get(date) ?? 0 };
    });

    return {
      propertyId,
      totalViews,
      viewsOverTime,
      periodDays: query.days,
      favorites: favorites.length,
      rentalRequests,
      bookings,
    };
  }

  async update(id: string, requesterId: string, dto: UpdatePropertyDto) {
    await this.assertCanManage(id, requesterId);
    this.validateCoordinates(dto.latitude, dto.longitude);

    const current = await this.prisma.property.findUnique({
      where: { id },
      include: { listings: { select: { id: true, roomCount: true }, take: 1 } },
    });
    if (!current) throw new NotFoundException('Property not found');
    if (
      dto.type !== undefined &&
      dto.type !== current.propertyType &&
      (dto.type === PropertyType.HOSTEL ||
        current.propertyType === PropertyType.HOSTEL)
    ) {
      throw new BadRequestException(
        'A property cannot be converted to or from a hostel after its bed inventory is created',
      );
    }
    if (
      current.propertyType === PropertyType.HOSTEL &&
      ((dto.hostelRoomCount !== undefined &&
        dto.hostelRoomCount !== current.listings[0]?.roomCount) ||
        (dto.hostelBedsPerRoom !== undefined &&
          dto.hostelBedsPerRoom !== current.hostelBedsPerRoom))
    ) {
      throw new BadRequestException(
        'Hostel room and bed counts cannot be changed after posting; update individual bed statuses from My Properties',
      );
    }

    const hasLocationPath =
      dto.country !== undefined ||
      dto.province !== undefined ||
      dto.city !== undefined ||
      dto.area !== undefined ||
      dto.blockSector !== undefined;
    let locationId: string | undefined;
    if (hasLocationPath) {
      if (!dto.country || !dto.province || !dto.city || !dto.area) {
        throw new BadRequestException(
          'When changing location, provide country, province, city, and area together',
        );
      }
      locationId = (
        await this.locationsService.resolveLocationPath({
          country: dto.country,
          province: dto.province,
          city: dto.city,
          area: dto.area,
          blockSector: dto.blockSector,
        })
      ).id;
    }

    const nextStatus =
      current.status === PropertyStatus.ACTIVE &&
      dto.availability === ListingAvailability.RENTED
        ? PropertyStatus.RENTED
        : current.status === PropertyStatus.RENTED &&
            dto.availability === ListingAvailability.AVAILABLE
          ? PropertyStatus.ACTIVE
          : current.status;

    const materialDetailsChanged = [
      dto.type,
      dto.address,
      dto.country,
      dto.city,
      dto.area,
      dto.latitude,
      dto.longitude,
      dto.areaSizeSqft,
      dto.areaSizeMarla,
      dto.areaSizeUnit,
    ].some((value) => value !== undefined);
    const rentInputsChanged = [
      dto.rentalMode,
      dto.price,
      dto.bedrooms,
      dto.bathrooms,
      dto.areaSizeSqft,
      dto.areaSizeMarla,
      dto.furnishedStatus,
      dto.city,
      dto.area,
    ].some((value) => value !== undefined);
    const nextRentalMode = dto.rentalMode ?? current.rentalMode;
    const nextSizeMarla =
      dto.areaSizeSqft !== undefined
        ? dto.areaSizeSqft / 272.25
        : (dto.areaSizeMarla ??
          current.areaSizeMarla ??
          (current.areaSizeSqft ?? 0) / 272.25);
    const rentEstimate =
      rentInputsChanged &&
      nextSizeMarla > 0 &&
      (dto.city ?? current.city ?? '').trim().length > 0 &&
      (dto.area ?? current.area ?? '').trim().length > 0 &&
      (nextRentalMode === RentalDuration.MONTHLY ||
        nextRentalMode === RentalDuration.LONG_TERM)
        ? await this.rentEstimateService.estimateForListing({
            city: dto.city ?? current.city ?? '',
            area: dto.area ?? current.area ?? '',
            propertyType: dto.type ?? current.propertyType,
            bedrooms: dto.bedrooms ?? current.bedrooms,
            bathrooms: dto.bathrooms ?? current.bathrooms,
            sizeMarla: nextSizeMarla,
            furnished:
              (dto.furnishedStatus ?? current.furnishedStatus) ===
              FurnishedStatus.FURNISHED,
            listedRent: dto.price ?? current.price,
          })
        : null;
    const propertyData: Prisma.PropertyUpdateInput = {
      ...(dto.title !== undefined && { title: dto.title.trim() }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.type !== undefined && { propertyType: dto.type }),
      ...(dto.rentalMode !== undefined && { rentalMode: dto.rentalMode }),
      ...(dto.price !== undefined && { price: dto.price }),
      ...(dto.securityDeposit !== undefined && {
        securityDeposit: dto.securityDeposit,
      }),
      ...(dto.estimatedUtilities !== undefined && {
        estimatedUtilities: dto.estimatedUtilities,
      }),
      ...(dto.utilitiesIncluded !== undefined && {
        utilitiesIncluded: dto.utilitiesIncluded,
      }),
      ...(dto.bedrooms !== undefined && {
        bedrooms:
          (dto.type ?? current.propertyType) === PropertyType.HOSTEL
            ? 0
            : dto.bedrooms,
      }),
      ...(dto.bathrooms !== undefined && {
        bathrooms:
          (dto.type ?? current.propertyType) === PropertyType.HOSTEL
            ? 0
            : dto.bathrooms,
      }),
      ...(dto.areaSizeSqft !== undefined && { areaSizeSqft: dto.areaSizeSqft }),
      ...(dto.areaSizeMarla !== undefined && {
        areaSizeMarla: dto.areaSizeMarla,
      }),
      ...(dto.areaSizeUnit !== undefined && { areaSizeUnit: dto.areaSizeUnit }),
      ...(dto.floor !== undefined && { floor: dto.floor.trim() }),
      ...(dto.hostelBedsPerRoom !== undefined && {
        hostelBedsPerRoom: dto.hostelBedsPerRoom,
      }),
      ...(dto.hostelRentPerBed !== undefined && {
        hostelRentPerBed: dto.hostelRentPerBed,
      }),
      ...(dto.hostelGenderPolicy !== undefined && {
        hostelGenderPolicy: dto.hostelGenderPolicy,
      }),
      ...(dto.mealsIncluded !== undefined && {
        mealsIncluded: dto.mealsIncluded,
      }),
      ...(dto.furnishedStatus !== undefined && {
        furnishedStatus: dto.furnishedStatus,
      }),
      ...(dto.rules !== undefined && { rules: dto.rules }),
      ...(dto.address !== undefined && { address: dto.address.trim() }),
      ...(dto.country !== undefined && { country: dto.country.trim() }),
      ...(dto.city !== undefined && { city: dto.city.trim() }),
      ...(dto.area !== undefined && { area: dto.area.trim() }),
      ...(dto.latitude !== undefined && { latitude: dto.latitude }),
      ...(dto.longitude !== undefined && { longitude: dto.longitude }),
      ...(dto.nearbyLandmarks !== undefined && {
        nearbyLandmarks:
          dto.nearbyLandmarks as unknown as Prisma.InputJsonValue,
      }),
      ...(locationId && { location: { connect: { id: locationId } } }),
      ...(dto.availability !== undefined && { availability: dto.availability }),
      ...(nextStatus !== current.status && { status: nextStatus }),
      ...(materialDetailsChanged &&
        current.verificationStatus === VerificationStatus.APPROVED && {
          verificationStatus: VerificationStatus.UNVERIFIED,
        }),
    };

    await this.prisma.$transaction(async (transaction) => {
      const hotelMetadataProvided = [
        dto.hotelStarRating,
        dto.hotelTotalFloors,
        dto.hotelCheckInTime,
        dto.hotelCheckOutTime,
        dto.hotelFacilities,
      ].some((value) => value !== undefined);
      if (
        hotelMetadataProvided &&
        !HOTEL_PROPERTY_TYPES.has(dto.type ?? current.propertyType)
      ) {
        throw new BadRequestException(
          'Hotel details can only be set for a hotel or guest house',
        );
      }
      if (hotelMetadataProvided) {
        await transaction.hotel.upsert({
          where: { propertyId: id },
          create: {
            propertyId: id,
            starRating: dto.hotelStarRating,
            totalFloors: dto.hotelTotalFloors,
            checkInTime: dto.hotelCheckInTime,
            checkOutTime: dto.hotelCheckOutTime,
            facilities: dto.hotelFacilities ?? [],
          },
          update: {
            ...(dto.hotelStarRating !== undefined && {
              starRating: dto.hotelStarRating,
            }),
            ...(dto.hotelTotalFloors !== undefined && {
              totalFloors: dto.hotelTotalFloors,
            }),
            ...(dto.hotelCheckInTime !== undefined && {
              checkInTime: dto.hotelCheckInTime,
            }),
            ...(dto.hotelCheckOutTime !== undefined && {
              checkOutTime: dto.hotelCheckOutTime,
            }),
            ...(dto.hotelFacilities !== undefined && {
              facilities: dto.hotelFacilities,
            }),
          },
        });
      }
      await transaction.property.update({ where: { id }, data: propertyData });
      if (
        materialDetailsChanged &&
        current.verificationStatus === VerificationStatus.APPROVED
      ) {
        await this.auditService.record(transaction, {
          actorId: requesterId,
          actorRole: 'USER',
          entityType: 'PROPERTY',
          entityId: id,
          action: 'PROPERTY_VERIFICATION_INVALIDATED_BY_UPDATE',
          previousStatus: VerificationStatus.APPROVED,
          newStatus: VerificationStatus.UNVERIFIED,
          reason: 'Material property details changed',
        });
      }
      const listingId = current.listings[0]?.id;
      if (listingId) {
        await transaction.listing.update({
          where: { id: listingId },
          data: {
            ...(dto.title !== undefined && { title: dto.title.trim() }),
            ...(dto.description !== undefined && {
              description: dto.description,
            }),
            ...(dto.rules !== undefined && { rules: dto.rules }),
            ...(dto.address !== undefined && { address: dto.address.trim() }),
            ...(dto.city !== undefined && { city: dto.city.trim() }),
            ...(dto.area !== undefined && { area: dto.area.trim() }),
            ...(dto.type !== undefined && { type: dto.type }),
            ...(dto.rentalMode !== undefined && {
              rentalDuration: dto.rentalMode,
              listingMode: this.toListingMode(dto.rentalMode),
            }),
            ...(dto.price !== undefined && { rent: dto.price }),
            ...(rentInputsChanged && {
              estimatedRent: rentEstimate?.estimatedRent ?? null,
              priceBadge: rentEstimate?.priceBadge ?? null,
            }),
            ...(dto.securityDeposit !== undefined && {
              deposit: dto.securityDeposit,
            }),
            ...(dto.estimatedUtilities !== undefined && {
              estimatedUtilities: dto.estimatedUtilities,
            }),
            ...(dto.utilitiesIncluded !== undefined && {
              utilitiesIncluded: dto.utilitiesIncluded,
            }),
            ...(dto.bedrooms !== undefined && {
              bedrooms:
                (dto.type ?? current.propertyType) === PropertyType.HOSTEL
                  ? 0
                  : dto.bedrooms,
              ...((dto.type ?? current.propertyType) !== PropertyType.HOSTEL &&
                !HOTEL_PROPERTY_TYPES.has(dto.type ?? current.propertyType) && {
                  roomCount: dto.bedrooms,
                }),
            }),
            ...(dto.hostelRoomCount !== undefined && {
              roomCount: dto.hostelRoomCount,
            }),
            ...(HOTEL_PROPERTY_TYPES.has(dto.type ?? current.propertyType) &&
              dto.hotelRoomCount !== undefined && {
                roomCount: dto.hotelRoomCount,
              }),
            ...(dto.bathrooms !== undefined && {
              bathrooms:
                (dto.type ?? current.propertyType) === PropertyType.HOSTEL
                  ? 0
                  : dto.bathrooms,
            }),
            ...(dto.areaSizeSqft !== undefined && { sqft: dto.areaSizeSqft }),
            ...(dto.furnishedStatus !== undefined && {
              furnishedStatus: dto.furnishedStatus,
            }),
            ...(dto.latitude !== undefined && { latitude: dto.latitude }),
            ...(dto.longitude !== undefined && { longitude: dto.longitude }),
            ...(dto.nearbyLandmarks !== undefined && {
              nearbyLandmarks:
                dto.nearbyLandmarks as unknown as Prisma.InputJsonValue,
            }),
            ...(locationId && { locationId }),
            ...(dto.availability !== undefined && {
              availability: dto.availability,
            }),
            ...(nextStatus !== current.status && {
              status: this.toListingStatus(nextStatus),
              publicationStatus: this.toPublicationStatus(nextStatus),
            }),
          },
        });
        if (
          (dto.type ?? current.propertyType) === PropertyType.HOSTEL &&
          [
            dto.mealsIncluded,
            dto.hostelWifiIncluded,
            dto.hostelLaundryIncluded,
            dto.hostelElectricityIncluded,
            dto.hostelSecurityIncluded,
          ].some((value) => value !== undefined)
        ) {
          await transaction.hostelDetails.updateMany({
            where: { listingId },
            data: {
              ...(dto.mealsIncluded !== undefined && {
                messIncluded: dto.mealsIncluded,
              }),
              ...(dto.hostelWifiIncluded !== undefined && {
                wifiIncluded: dto.hostelWifiIncluded,
              }),
              ...(dto.hostelLaundryIncluded !== undefined && {
                laundryIncluded: dto.hostelLaundryIncluded,
              }),
              ...(dto.hostelElectricityIncluded !== undefined && {
                electricityIncluded: dto.hostelElectricityIncluded,
              }),
              ...(dto.hostelSecurityIncluded !== undefined && {
                securityIncluded: dto.hostelSecurityIncluded,
              }),
            },
          });
        }
        if (
          (dto.type ?? current.propertyType) === PropertyType.HOSTEL &&
          dto.price !== undefined
        ) {
          await transaction.hostelRoom.updateMany({
            where: { listingId },
            data: { price: dto.hostelRentPerBed ?? dto.price },
          });
        }
        const nextType = dto.type ?? current.propertyType;
        if (
          HOTEL_PROPERTY_TYPES.has(nextType) &&
          dto.hotelRoomCount !== undefined
        ) {
          let hotel = await transaction.hotel.findUnique({
            where: { propertyId: id },
            include: {
              rooms: { take: 1 },
              roomTypes: { where: { name: 'Standard' } },
            },
          });
          if (!hotel) {
            hotel = await transaction.hotel.create({
              data: { propertyId: id },
              include: {
                rooms: { take: 1 },
                roomTypes: { where: { name: 'Standard' } },
              },
            });
          }
          if (hotel.rooms.length === 0) {
            const roomType =
              hotel.roomTypes[0] ??
              (await transaction.roomType.create({
                data: {
                  hotelId: hotel.id,
                  name: 'Standard',
                  capacity: dto.hotelGuestsPerRoom ?? 2,
                  price: dto.price ?? current.price,
                  numberOfRooms: dto.hotelRoomCount,
                },
              }));
            if (hotel.roomTypes[0]) {
              await transaction.roomType.update({
                where: { id: roomType.id },
                data: {
                  capacity: dto.hotelGuestsPerRoom ?? roomType.capacity,
                  price: dto.price ?? roomType.price,
                  numberOfRooms: dto.hotelRoomCount,
                },
              });
            }
            await transaction.hotelRoom.createMany({
              data: Array.from(
                { length: dto.hotelRoomCount },
                (_, roomIndex) => ({
                  hotelId: hotel.id,
                  roomTypeId: roomType.id,
                  roomNumber: `Room ${roomIndex + 1}`,
                  capacity: dto.hotelGuestsPerRoom ?? roomType.capacity,
                  basePrice: dto.price ?? current.price,
                  isAvailable: true,
                }),
              ),
            });
          }
        }
      }
    });

    return this.findById(id, requesterId);
  }

  async remove(id: string, requesterId: string) {
    await this.assertCanManage(id, requesterId);
    const property = await this.prisma.property.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!property) throw new NotFoundException('Property not found');

    await this.prisma.$transaction([
      this.prisma.property.update({
        where: { id },
        data: { status: PropertyStatus.EXPIRED },
      }),
      this.prisma.listing.updateMany({
        where: { propertyId: id },
        data: {
          status: ListingStatus.REMOVED,
          publicationStatus: ListingPublicationStatus.UNPUBLISHED,
        },
      }),
    ]);

    return { id, status: PropertyStatus.EXPIRED };
  }

  async repost(id: string, requesterId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const rows = await transaction.$queryRaw<
        Array<{ id: string }>
      >`SELECT id FROM "Property" WHERE id = ${id} FOR UPDATE`;
      if (!rows.length) throw new NotFoundException('Property not found');
      const property = await transaction.property.findUnique({
        where: { id },
        include: {
          images: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
          amenities: { select: { amenityId: true } },
          listings: { orderBy: { createdAt: 'desc' }, take: 1 },
        },
      });
      if (!property) throw new NotFoundException('Property not found');
      if (property.ownerId !== requesterId)
        throw new ForbiddenException(
          'Only the property owner can repost this property',
        );
      if (property.verificationStatus !== VerificationStatus.APPROVED)
        throw new BadRequestException(
          'Only verified properties can be reposted',
        );
      const usesHotelInventory = HOTEL_PROPERTY_TYPES.has(
        property.propertyType,
      );
      const hotel = usesHotelInventory
        ? await transaction.hotel.findUnique({
            where: { propertyId: property.id },
            select: { id: true },
          })
        : null;
      const hotelInventory = hotel
        ? await transaction.roomType.aggregate({
            where: { hotelId: hotel.id },
            _min: { price: true },
            _sum: { numberOfRooms: true },
          })
        : null;
      const repostPrice = hotelInventory?._min.price ?? property.price;
      const hotelRoomCount = hotelInventory?._sum.numberOfRooms ?? 0;
      if (
        usesHotelInventory &&
        hotelInventory?._min.price != null &&
        repostPrice !== property.price
      ) {
        await transaction.property.update({
          where: { id: property.id },
          data: { price: repostPrice, rentalMode: RentalDuration.NIGHTLY },
        });
      }
      const activeAgreement = await transaction.agreement.findFirst({
        where: {
          propertyId: id,
          status: {
            in: [
              AgreementStatus.ACTIVE,
              AgreementStatus.PENDING,
              AgreementStatus.DRAFT,
            ],
          },
        },
        select: { id: true },
      });
      if (activeAgreement)
        throw new BadRequestException(
          'Reposting is available after the previous agreement has ended or been cancelled.',
        );
      const activeListing = await transaction.listing.findFirst({
        where: {
          propertyId: id,
          status: { in: [ListingStatus.PUBLISHED, ListingStatus.PENDING] },
        },
        select: { id: true },
      });
      if (activeListing)
        throw new BadRequestException(
          'This property already has an active listing.',
        );
      const latestApproved = await transaction.verificationSubmission.findFirst(
        {
          where: {
            propertyId: id,
            kind: VerificationKind.PROPERTY,
            status: VerificationStatus.APPROVED,
          },
          orderBy: { reviewedAt: 'desc' },
          select: { details: true },
        },
      );
      const approvedPhotos =
        latestApproved?.details &&
        typeof latestApproved.details === 'object' &&
        !Array.isArray(latestApproved.details) &&
        'approvedPhotoUrls' in latestApproved.details
          ? latestApproved.details.approvedPhotoUrls
          : undefined;
      const currentUrls = property.images.map((image) => image.url);
      const photosDiffer =
        !Array.isArray(approvedPhotos) ||
        approvedPhotos.length !== currentUrls.length ||
        approvedPhotos.some((url, index) => url !== currentUrls[index]);
      const status = photosDiffer
        ? ListingStatus.PENDING
        : ListingStatus.PUBLISHED;
      const hostelRoomCount = Math.max(1, property.listings[0]?.roomCount ?? 1);
      const hostelBedsPerRoom = Math.max(1, property.hostelBedsPerRoom ?? 1);
      const created = await transaction.listing.create({
        data: {
          propertyId: property.id,
          title: property.title,
          description: property.description ?? '',
          rules: property.rules,
          area: property.area ?? '',
          city: property.city ?? '',
          address: property.address,
          type: property.propertyType,
          bedrooms:
            property.propertyType === PropertyType.HOSTEL || usesHotelInventory
              ? 0
              : property.bedrooms,
          bathrooms:
            property.propertyType === PropertyType.HOSTEL || usesHotelInventory
              ? 0
              : property.bathrooms,
          unitCount: 1,
          roomCount:
            property.propertyType === PropertyType.HOSTEL
              ? hostelRoomCount
              : usesHotelInventory
                ? hotelRoomCount
                : property.bedrooms,
          sqft: property.areaSizeSqft ?? 0,
          rent: repostPrice,
          deposit: property.securityDeposit,
          estimatedUtilities: property.estimatedUtilities,
          utilitiesIncluded: property.utilitiesIncluded,
          rentalDuration: usesHotelInventory
            ? RentalDuration.NIGHTLY
            : property.rentalMode,
          listingMode: this.toListingMode(
            usesHotelInventory ? RentalDuration.NIGHTLY : property.rentalMode,
          ),
          latitude: property.latitude,
          longitude: property.longitude,
          nearbyLandmarks: property.nearbyLandmarks as Prisma.InputJsonValue,
          status,
          publicationStatus: photosDiffer
            ? ListingPublicationStatus.UNPUBLISHED
            : ListingPublicationStatus.PUBLISHED,
          availability: ListingAvailability.AVAILABLE,
          furnishedStatus: property.furnishedStatus,
          photos: currentUrls,
          landlordId: property.ownerId,
          locationId: property.locationId,
          ...(property.propertyType === PropertyType.HOSTEL
            ? {
                hostelDetails: {
                  create: {
                    buildingName: property.title,
                    genderPolicy:
                      property.hostelGenderPolicy ?? HostelGenderPolicy.MIXED,
                    bedCapacity: hostelRoomCount * hostelBedsPerRoom,
                    availableBeds: hostelRoomCount * hostelBedsPerRoom,
                    messIncluded: property.mealsIncluded,
                  },
                },
                hostelRooms: {
                  create: Array.from(
                    { length: hostelRoomCount },
                    (_, roomIndex) => ({
                      roomNumber: `Room ${roomIndex + 1}`,
                      roomType: 'STANDARD',
                      capacity: hostelBedsPerRoom,
                      availableBeds: hostelBedsPerRoom,
                      genderPolicy:
                        property.hostelGenderPolicy ?? HostelGenderPolicy.MIXED,
                      price: property.hostelRentPerBed ?? property.price,
                      beds: {
                        create: Array.from(
                          { length: hostelBedsPerRoom },
                          (_, bedIndex) => ({
                            bedNumber: String(bedIndex + 1),
                            status: HostelBedStatus.AVAILABLE,
                          }),
                        ),
                      },
                    }),
                  ),
                },
              }
            : {}),
        },
      });
      if (property.images.length)
        await transaction.propertyImage.updateMany({
          where: { propertyId: id },
          data: { listingId: created.id },
        });
      for (const amenity of property.amenities)
        await transaction.propertyAmenity.create({
          data: { listingId: created.id, amenityId: amenity.amenityId },
        });
      await transaction.property.update({
        where: { id },
        data: {
          status: PropertyStatus.ACTIVE,
          availability: ListingAvailability.AVAILABLE,
        },
      });
      return {
        listingId: created.id,
        status: photosDiffer ? 'PENDING_REVIEW' : 'ACTIVE',
        message: photosDiffer
          ? 'The photos or video need a quick admin review before this repost goes live.'
          : 'The verified property has been reposted.',
      };
    });
  }

  async updateStatus(id: string, status: PropertyStatus) {
    const property = await this.prisma.property.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!property) throw new NotFoundException('Property not found');

    await this.prisma.$transaction([
      this.prisma.property.update({ where: { id }, data: { status } }),
      this.prisma.listing.updateMany({
        where: { propertyId: id },
        data: {
          status: this.toListingStatus(status),
          publicationStatus: this.toPublicationStatus(status),
          availability:
            status === PropertyStatus.RENTED
              ? ListingAvailability.RENTED
              : status === PropertyStatus.ACTIVE
                ? ListingAvailability.AVAILABLE
                : undefined,
        },
      }),
    ]);

    const updatedProperty = await this.prisma.property.findUnique({
      where: { id },
      include: this.propertyInclude(),
    });
    return updatedProperty
      ? this.withRentraVerified(updatedProperty)
      : updatedProperty;
  }

  async assignManager(propertyId: string, ownerId: string, managerId: string) {
    const property = await this.prisma.property.findUnique({
      where: { id: propertyId },
      select: { ownerId: true },
    });
    if (!property) throw new NotFoundException('Property not found');
    if (property.ownerId !== ownerId) {
      throw new ForbiddenException(
        'Only the property owner can assign managers',
      );
    }

    const manager = await this.prisma.user.findUnique({
      where: { id: managerId },
      select: { id: true, roles: true, isSuspended: true },
    });
    if (!manager || manager.isSuspended) {
      throw new NotFoundException('Eligible manager account not found');
    }
    const eligibleRoles: Role[] = [
      Role.LANDLORD,
      Role.AGENT,
      Role.PROPERTY_MANAGER,
      Role.HOTEL_MANAGER,
      Role.HOSTEL_MANAGER,
    ];
    if (!manager.roles.some((role) => eligibleRoles.includes(role))) {
      throw new BadRequestException(
        'User does not have a property-management role',
      );
    }

    return this.prisma.propertyManager.upsert({
      where: { propertyId_userId: { propertyId, userId: managerId } },
      create: { propertyId, userId: managerId },
      update: {},
      select: {
        propertyId: true,
        user: { select: { id: true, fullName: true } },
        createdAt: true,
      },
    });
  }

  async revokeManager(propertyId: string, ownerId: string, managerId: string) {
    const property = await this.prisma.property.findUnique({
      where: { id: propertyId },
      select: { ownerId: true },
    });
    if (!property) throw new NotFoundException('Property not found');
    if (property.ownerId !== ownerId) {
      throw new ForbiddenException(
        'Only the property owner can revoke managers',
      );
    }

    const result = await this.prisma.propertyManager.deleteMany({
      where: { propertyId, userId: managerId },
    });
    if (result.count === 0)
      throw new NotFoundException('Property manager not found');
    return { propertyId, userId: managerId, revoked: true };
  }

  async getAmenities() {
    return this.prisma.amenity.findMany({ orderBy: { name: 'asc' } });
  }

  async addImages(
    propertyId: string,
    requesterId: string,
    files: ImageUploadFile[],
    altText?: string,
    photoCategories?: string[],
  ) {
    await this.assertCanManage(propertyId, requesterId);
    if (!files.length)
      throw new BadRequestException('Upload at least one image');
    if (files.length > 15)
      throw new BadRequestException('Upload no more than 15 photos.');
    if (photoCategories && photoCategories.length !== files.length)
      throw new BadRequestException('Choose a category for each photo.');
    const categories = photoCategories ?? files.map(() => 'OTHER');
    if (categories.some((category) => !PROPERTY_PHOTO_CATEGORIES.has(category)))
      throw new BadRequestException('A photo category is invalid.');
    for (const file of files) inspectPropertyImage(file.buffer, file.mimetype);

    const [currentImageCount, listing] = await Promise.all([
      this.prisma.propertyImage.count({ where: { propertyId } }),
      this.prisma.listing.findFirst({
        where: { propertyId },
        select: { id: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);
    if (currentImageCount + files.length > 15)
      throw new BadRequestException(
        'A property can have no more than 15 photos.',
      );

    const uploaded: Array<{ secureUrl: string; publicId: string }> = [];
    try {
      for (const file of files) {
        uploaded.push(await this.uploadService.uploadToCloudinary(file));
      }
      await this.prisma.propertyImage.createMany({
        data: uploaded.map((image, index) => ({
          propertyId,
          listingId: listing?.id,
          url: image.secureUrl,
          publicId: image.publicId,
          altText: categories[index] ?? altText ?? files[index].originalname,
          sortOrder: currentImageCount + index,
          isPrimary: currentImageCount === 0 && index === 0,
        })),
      });
    } catch (error) {
      await Promise.allSettled(
        uploaded.map((image) =>
          this.uploadService.deleteFromCloudinary(image.publicId),
        ),
      );
      throw error;
    }

    return this.prisma.propertyImage.findMany({
      where: { propertyId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async updateImage(
    propertyId: string,
    imageId: string,
    requesterId: string,
    dto: UpdatePropertyImageDto,
  ) {
    await this.assertCanManage(propertyId, requesterId);
    if (Object.values(dto).every((value) => value === undefined)) {
      throw new BadRequestException('Provide sortOrder, isPrimary, or altText');
    }

    const image = await this.prisma.propertyImage.findFirst({
      where: { id: imageId, propertyId },
      select: { id: true },
    });
    if (!image) throw new NotFoundException('Property image not found');

    const listing = await this.prisma.listing.findFirst({
      where: { propertyId },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    });

    await this.prisma.$transaction(async (transaction) => {
      if (dto.isPrimary) {
        await transaction.propertyImage.updateMany({
          where: { propertyId },
          data: { isPrimary: false },
        });
      }
      await transaction.propertyImage.update({
        where: { id: imageId },
        data: {
          ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
          ...(dto.isPrimary !== undefined && { isPrimary: dto.isPrimary }),
          ...(dto.altText !== undefined && { altText: dto.altText }),
          ...(listing && { listingId: listing.id }),
        },
      });
    });

    return this.prisma.propertyImage.findUnique({ where: { id: imageId } });
  }

  async deleteImage(propertyId: string, imageId: string, requesterId: string) {
    await this.assertCanManage(propertyId, requesterId);
    const image = await this.prisma.propertyImage.findFirst({
      where: { id: imageId, propertyId },
    });
    if (!image) throw new NotFoundException('Property image not found');

    if (image.publicId) {
      await this.uploadService.deleteFromCloudinary(image.publicId);
    }
    await this.prisma.$transaction(async (transaction) => {
      await transaction.propertyImage.delete({ where: { id: imageId } });
      if (image.isPrimary) {
        const replacement = await transaction.propertyImage.findFirst({
          where: { propertyId },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          select: { id: true },
        });
        if (replacement) {
          await transaction.propertyImage.update({
            where: { id: replacement.id },
            data: { isPrimary: true },
          });
        }
      }
    });
    return { propertyId, imageId, deleted: true };
  }

  async addAmenities(
    propertyId: string,
    requesterId: string,
    amenityIds: string[],
  ) {
    await this.assertCanManage(propertyId, requesterId);
    const amenities = await this.prisma.amenity.findMany({
      where: { id: { in: amenityIds } },
      select: { id: true },
    });
    if (amenities.length !== new Set(amenityIds).size) {
      throw new BadRequestException('One or more amenity IDs are invalid');
    }

    const listing = await this.prisma.listing.findFirst({
      where: { propertyId },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    });

    await this.prisma.propertyAmenity.createMany({
      data: amenityIds.map((amenityId) => ({
        propertyId,
        listingId: listing?.id,
        amenityId,
      })),
      skipDuplicates: true,
    });

    return this.prisma.propertyAmenity.findMany({
      where: { propertyId },
      include: { amenity: true },
      orderBy: { amenity: { name: 'asc' } },
    });
  }

  async deleteAmenity(
    propertyId: string,
    amenityId: string,
    requesterId: string,
  ) {
    await this.assertCanManage(propertyId, requesterId);
    const result = await this.prisma.propertyAmenity.deleteMany({
      where: { propertyId, amenityId },
    });
    if (!result.count)
      throw new NotFoundException('Property amenity not found');
    return { propertyId, amenityId, deleted: true };
  }

  private propertyInclude() {
    return {
      owner: {
        select: {
          id: true,
          fullName: true,
          isVerified: true,
          trustScore: true,
        },
      },
      location: {
        include: {
          parent: {
            include: {
              parent: {
                include: { parent: { include: { parent: true } } },
              },
            },
          },
        },
      },
      listings: {
        take: 1,
        select: {
          id: true,
          status: true,
          publicationStatus: true,
          nearbyLandmarks: true,
          roomCount: true,
          hostelDetails: true,
        },
      },
      hotel: {
        include: {
          roomTypes: {
            orderBy: [{ price: 'asc' }, { name: 'asc' }],
            include: { rooms: { select: { floor: true } } },
          },
          rooms: { select: { capacity: true } },
        },
      },
      images: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
      amenities: {
        include: { amenity: true },
        orderBy: { amenity: { name: 'asc' } },
      },
      managers: {
        select: {
          user: { select: { id: true, fullName: true } },
        },
      },
    } satisfies Prisma.PropertyInclude;
  }

  private withRentraVerified<
    T extends { verificationStatus: VerificationStatus },
  >(property: T) {
    return {
      ...property,
      isRentraVerified:
        property.verificationStatus === VerificationStatus.APPROVED,
    };
  }

  private searchOrderBy(
    sort: PropertySearchSort = PropertySearchSort.RECOMMENDED,
  ): Prisma.PropertyOrderByWithRelationInput[] {
    switch (sort) {
      case PropertySearchSort.NEWEST:
        return [{ createdAt: 'desc' }, { id: 'desc' }];
      case PropertySearchSort.PRICE_ASC:
        return [{ price: 'asc' }, { id: 'desc' }];
      case PropertySearchSort.PRICE_DESC:
        return [{ price: 'desc' }, { id: 'desc' }];
      case PropertySearchSort.MOST_VIEWED:
        return [{ views: { _count: 'desc' } }, { createdAt: 'desc' }];
      case PropertySearchSort.MOST_FAVORITED:
        return [{ favorites: { _count: 'desc' } }, { createdAt: 'desc' }];
      case PropertySearchSort.RECOMMENDED:
      default:
        return [
          { owner: { trustScore: 'desc' } },
          { favorites: { _count: 'desc' } },
          { views: { _count: 'desc' } },
          { createdAt: 'desc' },
          { id: 'desc' },
        ];
    }
  }

  private async assertCanManage(propertyId: string, userId: string) {
    if (!(await this.canManage(propertyId, userId))) {
      const exists = await this.prisma.property.findUnique({
        where: { id: propertyId },
        select: { id: true },
      });
      if (!exists) throw new NotFoundException('Property not found');
      throw new ForbiddenException(
        'You can only manage properties you own or are assigned to',
      );
    }
  }

  private async canManage(propertyId: string, userId: string) {
    const property = await this.prisma.property.findFirst({
      where: {
        id: propertyId,
        OR: [{ ownerId: userId }, { managers: { some: { userId } } }],
      },
      select: { id: true },
    });
    return !!property;
  }

  private validateCoordinates(latitude?: number, longitude?: number) {
    if ((latitude === undefined) !== (longitude === undefined)) {
      throw new BadRequestException('Provide both latitude and longitude');
    }
    if (
      latitude !== undefined &&
      longitude !== undefined &&
      (!Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180)
    ) {
      throw new BadRequestException(
        'Latitude or longitude is outside valid map coordinates',
      );
    }
  }

  private hashViewIdentity(identity: string) {
    const secret =
      process.env.SESSION_HASH_SECRET ??
      process.env.JWT_SECRET ??
      'rentra-view-session';
    return createHmac('sha256', secret).update(identity).digest('hex');
  }

  private toListingMode(mode: RentalDuration) {
    return mode === RentalDuration.DAILY ||
      mode === RentalDuration.NIGHTLY ||
      mode === RentalDuration.WEEKLY
      ? 'SHORT_TERM'
      : 'LONG_TERM';
  }

  private toListingStatus(status: PropertyStatus) {
    switch (status) {
      case PropertyStatus.DRAFT:
        return ListingStatus.DRAFT;
      case PropertyStatus.ACTIVE:
      case PropertyStatus.RENTED:
        return ListingStatus.PUBLISHED;
      case PropertyStatus.REJECTED:
      case PropertyStatus.SUSPENDED:
      case PropertyStatus.EXPIRED:
        return ListingStatus.REMOVED;
      case PropertyStatus.PENDING_VERIFICATION:
        return ListingStatus.PENDING;
    }
  }

  private toPublicationStatus(status: PropertyStatus) {
    return status === PropertyStatus.ACTIVE
      ? ListingPublicationStatus.PUBLISHED
      : ListingPublicationStatus.UNPUBLISHED;
  }
}
