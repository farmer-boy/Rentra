import { Module } from '@nestjs/common';
import { ContactService } from './contact.service';
import { ContactController } from './contact.controller';
import { PrismaModule } from '../../common/prisma/prisma.module';
import { EmailDeliveryService } from '../../common/email-delivery.service';

@Module({
  imports: [PrismaModule],
  providers: [ContactService, EmailDeliveryService],
  controllers: [ContactController],
  exports: [ContactService],
})
export class ContactModule {}
