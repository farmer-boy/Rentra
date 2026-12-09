import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateSuperiorEntryDto } from './superior-create.dto';
import { UpdateSuperiorEntryDto } from './superior-update.dto';

const entrySelect = {
  id: true,
  title: true,
  category: true,
  description: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class SuperiorService {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: string, dto: CreateSuperiorEntryDto) {
    return this.prisma.superiorEntry.create({
      data: {
        userId,
        title: dto.title.trim(),
        category: dto.category.trim(),
        description: dto.description.trim(),
      },
      select: entrySelect,
    });
  }

  list(userId: string) {
    return this.prisma.superiorEntry.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: entrySelect,
    });
  }

  async update(userId: string, id: string, dto: UpdateSuperiorEntryDto) {
    const data: { title?: string; category?: string; description?: string } =
      {};
    for (const field of ['title', 'category', 'description'] as const) {
      const value = dto[field];
      if (value === undefined) continue;
      if (typeof value !== 'string' || !value.trim()) {
        throw new BadRequestException(`${field} cannot be empty`);
      }
      data[field] = value.trim();
    }
    if (Object.keys(data).length === 0) {
      throw new BadRequestException('Provide at least one field to update');
    }

    const result = await this.prisma.superiorEntry.updateMany({
      where: { id, userId },
      data,
    });
    if (result.count === 0) {
      throw new NotFoundException('Superior entry not found');
    }

    return this.prisma.superiorEntry.findFirstOrThrow({
      where: { id, userId },
      select: entrySelect,
    });
  }

  async remove(userId: string, id: string) {
    const result = await this.prisma.superiorEntry.deleteMany({
      where: { id, userId },
    });
    if (result.count === 0) {
      throw new NotFoundException('Superior entry not found');
    }
    return { id, deleted: true };
  }
}
