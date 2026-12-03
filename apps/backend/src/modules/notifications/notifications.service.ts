import { Injectable, Logger } from '@nestjs/common';
import { NotificationType, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: Prisma.InputJsonValue;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async notifyAdmins(input: {
    title: string;
    message: string;
    href: string;
    event: string;
    entityId: string;
  }) {
    try {
      const admins = await this.prisma.user.findMany({
        where: { roles: { has: Role.ADMIN }, isSuspended: false },
        select: { id: true },
      });
      if (!admins.length) return { notified: 0 };

      const result = await this.prisma.notification.createMany({
        data: admins.map(({ id }) => ({
          userId: id,
          type: NotificationType.SYSTEM,
          title: input.title,
          message: input.message,
          data: {
            href: input.href,
            event: input.event,
            entityId: input.entityId,
          },
        })),
      });
      return { notified: result.count };
    } catch (error) {
      this.logger.warn(
        `Could not notify administrators about ${input.event}: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      return { notified: 0 };
    }
  }

  list(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  unreadCount(userId: string) {
    return this.prisma.notification
      .count({ where: { userId, isRead: false } })
      .then((unreadCount) => ({ unreadCount }));
  }

  async create(input: CreateNotificationInput) {
    return this.prisma.notification.create({ data: input });
  }

  async markRead(userId: string, notificationId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { isRead: true },
    });
    return { id: notificationId, read: result.count === 1 };
  }

  async markAllRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return { updated: result.count };
  }

  async clearAll(userId: string) {
    const result = await this.prisma.notification.deleteMany({
      where: { userId },
    });
    return { deleted: result.count };
  }
}
