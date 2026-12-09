import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, PropertyStatus, PropertyType } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateRoomTypeDto } from './dto/create-room-type.dto';
import { UpdateRoomTypeDto } from './dto/update-room-type.dto';

@Injectable()
export class RoomTypesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(propertyId: string, userId: string, dto: CreateRoomTypeDto) {
    await this.assertCanManage(propertyId, userId);
    this.validateFloorRoomCounts(dto.floorRoomCounts, dto.numberOfRooms);
    const roomType = await this.prisma
      .$transaction(async (transaction) => {
        await this.lockPropertyInventory(transaction, propertyId);
        const hotel = await this.ensureHotel(transaction, propertyId);
        const created = await transaction.roomType.create({
          data: {
            hotelId: hotel.id,
            name: dto.name.trim(),
            bedType: dto.bedType ?? 'DOUBLE',
            category: dto.category ?? 'STANDARD',
            attachedBathroom: dto.attachedBathroom ?? false,
            floors: dto.floorRoomCounts?.length
              ? [
                  ...new Set(
                    dto.floorRoomCounts
                      .filter((item) => item.numberOfRooms > 0)
                      .map((item) => item.floor.trim()),
                  ),
                ]
              : (dto.floors ?? []),
            capacity: dto.capacity,
            price: dto.price,
            mealPlan: dto.mealPlan ?? 'ROOM_ONLY',
            numberOfRooms: dto.numberOfRooms,
            amenities: dto.amenities ?? [],
          },
        });
        const existingRooms = await transaction.hotelRoom.findMany({
          where: { hotelId: hotel.id },
          select: { roomNumber: true },
        });
        const roomNumbers = this.generateRoomNumbers(
          dto.name.trim(),
          dto.numberOfRooms,
          existingRooms.map((room) => room.roomNumber),
        );
        const assignedFloors = dto.floorRoomCounts?.length
          ? dto.floorRoomCounts.flatMap((item) =>
              Array.from({ length: item.numberOfRooms }, () =>
                item.floor.trim(),
              ),
            )
          : [];
        await transaction.hotelRoom.createMany({
          data: roomNumbers.map((roomNumber, index) => ({
            hotelId: hotel.id,
            roomTypeId: created.id,
            roomNumber,
            floor: assignedFloors.length
              ? assignedFloors[index]
              : dto.floors?.length
                ? dto.floors[(existingRooms.length + index) % dto.floors.length]
                : null,
            capacity: dto.capacity,
            basePrice: dto.price,
          })),
        });
        await this.syncStartingPrice(transaction, propertyId, hotel.id);
        return created;
      })
      .catch((error: unknown) => {
        this.throwRoomTypeConflict(error);
      });
    return this.findById(roomType.id, userId);
  }

  async list(propertyId: string, userId: string) {
    await this.assertCanView(propertyId, userId);
    const hotel = await this.prisma.hotel.findUnique({
      where: { propertyId },
      select: { id: true },
    });
    if (!hotel) return [];
    return this.prisma.roomType.findMany({
      where: { hotelId: hotel.id },
      orderBy: { name: 'asc' },
      include: {
        rooms: {
          select: {
            id: true,
            roomNumber: true,
            floor: true,
            capacity: true,
            basePrice: true,
            isAvailable: true,
            rentalRequests: {
              where: { status: 'PENDING' },
              select: { id: true },
            },
          },
          orderBy: { roomNumber: 'asc' },
        },
      },
    });
  }

  async update(id: string, userId: string, dto: UpdateRoomTypeDto) {
    const ownedRoomType = await this.getOwnedRoomType(id, userId);
    await this.prisma
      .$transaction(async (transaction) => {
        await this.lockPropertyInventory(
          transaction,
          ownedRoomType.hotel.propertyId,
        );
        const roomType = await transaction.roomType.findUnique({
          where: { id },
        });
        if (!roomType) throw new NotFoundException('Room type not found');

        const targetCount = dto.numberOfRooms ?? roomType.numberOfRooms;
        this.validateFloorRoomCounts(dto.floorRoomCounts, targetCount);
        if (targetCount < 1)
          throw new BadRequestException('numberOfRooms must be at least 1');

        const rooms = await transaction.hotelRoom.findMany({
          where: { roomTypeId: id },
          orderBy: { roomNumber: 'asc' },
          include: {
            bookings: {
              where: {
                status: {
                  in: ['PENDING', 'PAYMENT_PENDING', 'HELD', 'CONFIRMED'],
                },
              },
              select: { id: true, guests: true },
            },
          },
        });
        const targetCapacity = dto.capacity ?? roomType.capacity;
        const floorsChanged =
          dto.floors !== undefined &&
          JSON.stringify(dto.floors) !== JSON.stringify(roomType.floors);
        if (
          floorsChanged &&
          rooms.some((room) => room.bookings.length > 0 || !room.isAvailable)
        ) {
          throw new BadRequestException(
            'Cannot change room floor assignments while rooms in this type have active bookings',
          );
        }
        if (
          dto.capacity !== undefined &&
          rooms.some(
            (room) =>
              !room.isAvailable ||
              room.bookings.some((booking) => booking.guests > targetCapacity),
          )
        ) {
          throw new BadRequestException(
            'Cannot reduce capacity below the guest count of an active booking',
          );
        }

        if (targetCount < rooms.length) {
          const roomsToRemove = rooms.length - targetCount;
          const removableRooms = rooms
            .filter((room) => room.bookings.length === 0 && room.isAvailable)
            .slice(0, roomsToRemove);
          if (removableRooms.length !== roomsToRemove) {
            throw new BadRequestException(
              'Cannot remove rooms with active bookings',
            );
          }
          await transaction.hotelRoom.deleteMany({
            where: { id: { in: removableRooms.map((room) => room.id) } },
          });
        } else if (targetCount > rooms.length) {
          const existingRooms = await transaction.hotelRoom.findMany({
            where: { hotelId: roomType.hotelId },
            select: { roomNumber: true },
          });
          const roomNumbers = this.generateRoomNumbers(
            dto.name?.trim() ?? roomType.name,
            targetCount - rooms.length,
            existingRooms.map((room) => room.roomNumber),
          );
          await transaction.hotelRoom.createMany({
            data: roomNumbers.map((roomNumber, index) => ({
              hotelId: roomType.hotelId,
              roomTypeId: id,
              roomNumber,
              floor: (dto.floors ?? roomType.floors).length
                ? (dto.floors ?? roomType.floors)[
                    (rooms.length + index) %
                      (dto.floors ?? roomType.floors).length
                  ]
                : null,
              capacity: targetCapacity,
              basePrice: dto.price ?? roomType.price,
            })),
          });
        }

        await transaction.roomType.update({
          where: { id },
          data: {
            ...(dto.name !== undefined && { name: dto.name.trim() }),
            ...(dto.bedType !== undefined && { bedType: dto.bedType }),
            ...(dto.category !== undefined && { category: dto.category }),
            ...(dto.attachedBathroom !== undefined && {
              attachedBathroom: dto.attachedBathroom,
            }),
            ...((dto.floors !== undefined ||
              dto.floorRoomCounts !== undefined) && {
              floors: dto.floorRoomCounts
                ? [
                    ...new Set(
                      dto.floorRoomCounts
                        .filter((item) => item.numberOfRooms > 0)
                        .map((item) => item.floor.trim()),
                    ),
                  ]
                : dto.floors,
            }),
            ...(dto.capacity !== undefined && { capacity: dto.capacity }),
            ...(dto.price !== undefined && { price: dto.price }),
            ...(dto.mealPlan !== undefined && { mealPlan: dto.mealPlan }),
            numberOfRooms: targetCount,
            ...(dto.amenities !== undefined && { amenities: dto.amenities }),
          },
        });
        if (floorsChanged) {
          const finalRooms = await transaction.hotelRoom.findMany({
            where: { roomTypeId: id },
            orderBy: { roomNumber: 'asc' },
            select: { id: true },
          });
          await Promise.all(
            finalRooms.map((room, index) =>
              transaction.hotelRoom.update({
                where: { id: room.id },
                data: {
                  floor: dto.floors!.length
                    ? dto.floors![index % dto.floors!.length]
                    : null,
                },
              }),
            ),
          );
        }
        if (dto.capacity !== undefined || dto.price !== undefined) {
          await transaction.hotelRoom.updateMany({
            where: { roomTypeId: id },
            data: {
              ...(dto.capacity !== undefined && { capacity: dto.capacity }),
              ...(dto.price !== undefined && { basePrice: dto.price }),
            },
          });
        }
        if (dto.floorRoomCounts?.length) {
          const requested = new Map(
            dto.floorRoomCounts.map((item) => [
              item.floor.trim(),
              item.numberOfRooms,
            ]),
          );
          const lockedIds = new Set(
            rooms
              .filter((room) => room.bookings.length > 0 || !room.isAvailable)
              .map((room) => room.id),
          );
          const finalRooms = await transaction.hotelRoom.findMany({
            where: { roomTypeId: id },
            orderBy: { roomNumber: 'asc' },
            select: { id: true, floor: true },
          });
          const lockedCounts = new Map<string, number>();
          for (const room of finalRooms.filter((item) =>
            lockedIds.has(item.id),
          )) {
            const floor = room.floor ?? '';
            lockedCounts.set(floor, (lockedCounts.get(floor) ?? 0) + 1);
          }
          for (const [floor, count] of lockedCounts) {
            if (count > (requested.get(floor) ?? 0)) {
              throw new BadRequestException(
                `Cannot move or remove ${count} reserved/booked room(s) from ${floor || 'an unassigned floor'}`,
              );
            }
          }
          const remainingByFloor = new Map(requested);
          for (const [floor, count] of lockedCounts)
            remainingByFloor.set(
              floor,
              (remainingByFloor.get(floor) ?? 0) - count,
            );
          const remainingFloors = [...remainingByFloor].flatMap(
            ([floor, count]) => Array.from({ length: count }, () => floor),
          );
          const mutableRooms = finalRooms.filter(
            (room) => !lockedIds.has(room.id),
          );
          if (remainingFloors.length !== mutableRooms.length) {
            throw new BadRequestException(
              'Floor room counts must match the room type inventory',
            );
          }
          await Promise.all(
            mutableRooms.map((room, index) =>
              transaction.hotelRoom.update({
                where: { id: room.id },
                data: { floor: remainingFloors[index] },
              }),
            ),
          );
        }
        await this.syncStartingPrice(
          transaction,
          ownedRoomType.hotel.propertyId,
          roomType.hotelId,
        );
      })
      .catch((error: unknown) => {
        this.throwRoomTypeConflict(error);
      });
    return this.findById(id, userId);
  }

  async remove(id: string, userId: string) {
    const roomType = await this.getOwnedRoomType(id, userId);
    await this.prisma.$transaction(async (transaction) => {
      await this.lockPropertyInventory(transaction, roomType.hotel.propertyId);
      const roomTypeCount = await transaction.roomType.count({
        where: { hotelId: roomType.hotelId },
      });
      if (roomTypeCount <= 1)
        throw new BadRequestException(
          'A hotel must keep at least one room type',
        );
      const activeBooking = await transaction.booking.findFirst({
        where: {
          hotelRoom: { roomTypeId: id },
          status: { in: ['PENDING', 'PAYMENT_PENDING', 'HELD', 'CONFIRMED'] },
        },
        select: { id: true },
      });
      const reservedOrOccupiedRoom = await transaction.hotelRoom.findFirst({
        where: { roomTypeId: id, isAvailable: false },
        select: { id: true },
      });
      if (reservedOrOccupiedRoom)
        throw new BadRequestException(
          'Cannot delete a room type with reserved or booked rooms',
        );
      if (activeBooking)
        throw new BadRequestException(
          'Cannot delete a room type with active bookings',
        );
      await transaction.hotelRoom.deleteMany({ where: { roomTypeId: id } });
      await transaction.roomType.delete({ where: { id } });
      await this.syncStartingPrice(
        transaction,
        roomType.hotel.propertyId,
        roomType.hotelId,
      );
    });
    return { id, deleted: true };
  }

  private async findById(id: string, userId: string) {
    await this.getOwnedRoomType(id, userId);
    return this.prisma.roomType.findUnique({
      where: { id },
      include: { rooms: { orderBy: { roomNumber: 'asc' } } },
    });
  }

  private async ensureHotel(
    transaction: Prisma.TransactionClient,
    propertyId: string,
  ) {
    const property = await transaction.property.findUnique({
      where: { id: propertyId },
      select: { propertyType: true, hotel: true },
    });
    if (!property) throw new NotFoundException('Property not found');
    if (
      property.propertyType !== PropertyType.HOTEL &&
      property.propertyType !== PropertyType.GUEST_HOUSE &&
      property.propertyType !== PropertyType.RESORT
    ) {
      throw new BadRequestException(
        'Room types are only available for hotels and guest houses',
      );
    }
    return property.hotel ?? transaction.hotel.create({ data: { propertyId } });
  }

  private async lockPropertyInventory(
    transaction: Prisma.TransactionClient,
    propertyId: string,
  ) {
    await transaction.$executeRaw(
      Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${propertyId}))`,
    );
  }

  private generateRoomNumbers(
    _roomTypeName: string,
    count: number,
    existingRoomNumbers: string[],
  ) {
    const used = new Set(existingRoomNumbers);
    const roomNumbers: string[] = [];
    for (let suffix = 1; roomNumbers.length < count; suffix += 1) {
      const roomNumber = `Room ${suffix}`;
      if (!used.has(roomNumber)) {
        used.add(roomNumber);
        roomNumbers.push(roomNumber);
      }
    }
    return roomNumbers;
  }

  private validateFloorRoomCounts(
    floorRoomCounts: CreateRoomTypeDto['floorRoomCounts'],
    expectedTotal: number,
  ) {
    if (!floorRoomCounts) return;
    const floors = floorRoomCounts.map((item) => item.floor.trim());
    if (
      floors.some((floor) => !floor) ||
      new Set(floors).size !== floors.length
    ) {
      throw new BadRequestException('Floor names must be present and unique');
    }
    const total = floorRoomCounts.reduce(
      (sum, item) => sum + item.numberOfRooms,
      0,
    );
    if (total !== expectedTotal) {
      throw new BadRequestException(
        `Floor room counts must add up to ${expectedTotal}`,
      );
    }
  }

  private async syncStartingPrice(
    transaction: Prisma.TransactionClient,
    propertyId: string,
    hotelId: string,
  ) {
    const lowest = await transaction.roomType.aggregate({
      where: { hotelId },
      _min: { price: true },
    });
    if (lowest._min.price == null) return;
    const inventory = await transaction.roomType.aggregate({
      where: { hotelId },
      _sum: { numberOfRooms: true },
    });
    await transaction.property.update({
      where: { id: propertyId },
      data: { price: lowest._min.price },
    });
    await transaction.listing.updateMany({
      where: { propertyId },
      data: {
        rent: lowest._min.price,
        roomCount: inventory._sum.numberOfRooms ?? 0,
      },
    });
  }

  private throwRoomTypeConflict(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(
        'A room type or room number with these details already exists',
      );
    }
    throw error;
  }

  private async getOwnedRoomType(id: string, userId: string) {
    const roomType = await this.prisma.roomType.findUnique({
      where: { id },
      include: {
        hotel: { include: { property: { include: { managers: true } } } },
      },
    });
    if (!roomType) throw new NotFoundException('Room type not found');
    const property = roomType.hotel.property;
    if (
      property.ownerId !== userId &&
      !property.managers.some((manager) => manager.userId === userId)
    ) {
      throw new ForbiddenException(
        'Only the property owner or manager can manage room types',
      );
    }
    return roomType;
  }

  private async assertCanManage(propertyId: string, userId: string) {
    const property = await this.prisma.property.findFirst({
      where: {
        id: propertyId,
        OR: [{ ownerId: userId }, { managers: { some: { userId } } }],
      },
      select: { id: true },
    });
    if (!property)
      throw new ForbiddenException(
        'Only the property owner or manager can manage room types',
      );
  }

  private async assertCanView(propertyId: string, userId: string) {
    const property = await this.prisma.property.findUnique({
      where: { id: propertyId },
      select: { status: true },
    });
    if (!property) throw new NotFoundException('Property not found');
    if (property.status !== PropertyStatus.ACTIVE)
      await this.assertCanManage(propertyId, userId);
  }
}
