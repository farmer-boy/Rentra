import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import {
  ListingAvailability,
  ListingPublicationStatus,
  NotificationType,
  ViewingAppointmentStatus,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class ViewingsService implements OnModuleInit, OnModuleDestroy {
  private reminderTimer?: NodeJS.Timeout;
  private readonly logger = new Logger(ViewingsService.name);
  private reminderCheckRunning = false;
  constructor(private readonly prisma: PrismaService) {}
  onModuleInit() {
    void this.runReminderCheck();
    this.reminderTimer = setInterval(
      () => void this.runReminderCheck(),
      60_000,
    );
    this.reminderTimer.unref();
  }
  onModuleDestroy() {
    if (this.reminderTimer) clearInterval(this.reminderTimer);
  }

  private async runReminderCheck() {
    if (this.reminderCheckRunning) return;
    this.reminderCheckRunning = true;
    try {
      await this.sendUpcomingReminders();
    } catch (error) {
      this.logger.warn(
        `Viewing reminder check failed: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
    } finally {
      this.reminderCheckRunning = false;
    }
  }

  private async sendUpcomingReminders() {
    const now = Date.now();
    for (const reminder of [
      {
        field: 'reminder24hSentAt' as const,
        from: 23 * 60 + 59,
        to: 24 * 60 + 1,
        label: '24 hours',
      },
      { field: 'reminder1hSentAt' as const, from: 59, to: 61, label: '1 hour' },
    ]) {
      const appointments = await this.prisma.viewingAppointment.findMany({
        where: {
          status: ViewingAppointmentStatus.CONFIRMED,
          [reminder.field]: null,
          scheduledAt: {
            gte: new Date(now + reminder.from * 60_000),
            lte: new Date(now + reminder.to * 60_000),
          },
        },
        select: {
          id: true,
          tenantId: true,
          landlordId: true,
          scheduledAt: true,
          listing: { select: { title: true } },
        },
        take: 100,
      });
      for (const appointment of appointments) {
        await this.prisma.$transaction(async (tx) => {
          const claimed = await tx.viewingAppointment.updateMany({
            where: {
              id: appointment.id,
              status: ViewingAppointmentStatus.CONFIRMED,
              [reminder.field]: null,
            },
            data: { [reminder.field]: new Date() },
          });
          if (!claimed.count) return;
          await tx.notification.createMany({
            data: [appointment.tenantId, appointment.landlordId].map(
              (userId) => ({
                userId,
                type: NotificationType.SYSTEM,
                title: 'Viewing reminder',
                message: `Your viewing for ${appointment.listing.title} is in ${reminder.label}.`,
                data: {
                  viewingAppointmentId: appointment.id,
                  scheduledAt: appointment.scheduledAt.toISOString(),
                  href: '/dashboard/viewings',
                },
              }),
            ),
          });
        });
      }
    }
  }
  async list(userId: string) {
    return this.prisma.viewingAppointment.findMany({
      where: { OR: [{ tenantId: userId }, { landlordId: userId }] },
      include: {
        listing: {
          select: {
            id: true,
            title: true,
            city: true,
            area: true,
            images: {
              orderBy: { sortOrder: 'asc' },
              take: 1,
              select: { url: true },
            },
          },
        },
        tenant: { select: { id: true, fullName: true } },
        landlord: { select: { id: true, fullName: true } },
      },
      orderBy: { scheduledAt: 'asc' },
    });
  }
  async create(
    tenantId: string,
    body: { listingId: string; scheduledAt: string; note?: string },
  ) {
    const tenant = await this.prisma.user.findUnique({
      where: { id: tenantId },
      select: { roles: true },
    });
    if (!tenant?.roles.includes('TENANT'))
      throw new ForbiddenException(
        'A tenant account is required to request a viewing',
      );
    const date = new Date(body.scheduledAt);
    if (!body.listingId || Number.isNaN(date.getTime()) || date <= new Date())
      throw new BadRequestException('Choose a valid future date and time');
    const listing = await this.prisma.listing.findFirst({
      where: {
        id: body.listingId,
        publicationStatus: ListingPublicationStatus.PUBLISHED,
        availability: ListingAvailability.AVAILABLE,
      },
      select: { id: true, landlordId: true },
    });
    if (!listing) throw new NotFoundException('Available listing not found');
    if (listing.landlordId === tenantId)
      throw new BadRequestException(
        'You cannot request a viewing for your own listing',
      );
    return this.prisma.$transaction(async (tx) => {
      const appointment = await tx.viewingAppointment.create({
        data: {
          listingId: listing.id,
          tenantId,
          landlordId: listing.landlordId,
          scheduledAt: date,
          tenantNote: body.note?.slice(0, 500),
        },
        include: { listing: { select: { id: true, title: true } } },
      });
      await tx.notification.create({
        data: {
          userId: listing.landlordId,
          type: NotificationType.SYSTEM,
          title: 'Viewing requested',
          message: `A tenant requested to view ${appointment.listing.title}.`,
          data: {
            viewingAppointmentId: appointment.id,
            href: '/dashboard/viewings',
          },
        },
      });
      return appointment;
    });
  }
  async respond(
    userId: string,
    id: string,
    body: { status: 'CONFIRMED' | 'DECLINED'; note?: string },
  ) {
    if (!['CONFIRMED', 'DECLINED'].includes(body.status))
      throw new BadRequestException('Invalid response');
    const item = await this.prisma.viewingAppointment.findUnique({
      where: { id },
    });
    if (!item) throw new NotFoundException('Viewing request not found');
    if (item.landlordId !== userId)
      throw new ForbiddenException('Only this listing landlord can respond');
    if (item.status !== ViewingAppointmentStatus.REQUESTED)
      throw new BadRequestException(
        'This viewing request has already been answered',
      );
    if (body.status === 'CONFIRMED') {
      const clash = await this.prisma.viewingAppointment.findFirst({
        where: {
          landlordId: userId,
          scheduledAt: item.scheduledAt,
          status: ViewingAppointmentStatus.CONFIRMED,
        },
      });
      if (clash)
        throw new BadRequestException(
          'You already have a confirmed viewing at this time',
        );
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.viewingAppointment.update({
        where: { id },
        data: {
          status: body.status,
          landlordNote: body.note?.slice(0, 500),
          respondedAt: new Date(),
        },
        include: { listing: { select: { title: true } } },
      });
      await tx.notification.create({
        data: {
          userId: item.tenantId,
          type: NotificationType.SYSTEM,
          title:
            body.status === 'CONFIRMED'
              ? 'Viewing confirmed'
              : 'Viewing declined',
          message: `${updated.listing.title}: your viewing request was ${body.status.toLowerCase()}.`,
          data: { viewingAppointmentId: id, href: '/dashboard/viewings' },
        },
      });
      return updated;
    });
  }
  async cancel(userId: string, id: string) {
    const item = await this.prisma.viewingAppointment.findUnique({
      where: { id },
    });
    if (!item) throw new NotFoundException('Viewing request not found');
    if (item.tenantId !== userId && item.landlordId !== userId)
      throw new ForbiddenException();
    const terminalStatuses: ViewingAppointmentStatus[] = [
      ViewingAppointmentStatus.CANCELLED,
      ViewingAppointmentStatus.COMPLETED,
    ];
    if (terminalStatuses.includes(item.status))
      throw new BadRequestException('This viewing cannot be cancelled');
    return this.prisma.viewingAppointment.update({
      where: { id },
      data: { status: ViewingAppointmentStatus.CANCELLED },
    });
  }
}
