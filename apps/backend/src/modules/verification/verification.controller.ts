import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  StreamableFile,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
} from '@nestjs/common';
import { AnyFilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import type { JwtPayload } from '../../common/types/jwt-payload';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreatePropertyVerificationDto } from './dto/create-property-verification.dto';
import { CreateVerificationSubmissionDto } from './dto/create-verification-submission.dto';
import { ReviewVerificationDto } from './dto/review-verification.dto';
import { RevokeVerificationDto } from './dto/revoke-verification.dto';
import { VerifyPhoneDto } from './dto/verify-phone.dto';
import { VerificationService } from './verification.service';
import type { VerificationDocumentFile } from '../listings/upload.service';

@ApiTags('verification')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('verification')
export class VerificationController {
  constructor(private readonly verificationService: VerificationService) {}

  @Post('phone/send')
  @ApiOperation({ summary: 'Send a one-time code to the authenticated phone' })
  sendPhoneCode(@CurrentUser() user: JwtPayload) {
    return this.verificationService.sendPhoneCode(user.sub);
  }

  @Post('phone/confirm')
  @ApiOperation({ summary: 'Confirm the phone verification code' })
  verifyPhone(@CurrentUser() user: JwtPayload, @Body() dto: VerifyPhoneDto) {
    return this.verificationService.verifyPhone(user.sub, dto.code);
  }

  @Post('submissions')
  @UseInterceptors(
    AnyFilesInterceptor({
      limits: { files: 4, fileSize: 100 * 1024 * 1024, fields: 6 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['kind'],
      properties: {
        kind: { type: 'string', enum: ['IDENTITY', 'HOST'] },
        propertyAddress: { type: 'string' },
        isOwner: { type: 'boolean' },
        CNIC_FRONT: { type: 'string', format: 'binary' },
        CNIC_BACK: { type: 'string', format: 'binary' },
        CNIC_SELFIE: { type: 'string', format: 'binary' },
        IDENTITY_VIDEO: {
          type: 'string',
          format: 'binary',
          description:
            'Optional MP4/H.264, 20–90 seconds, 720p or 1080p; max 100 MB',
        },
        OWNERSHIP_PROOF: { type: 'string', format: 'binary' },
        UTILITY_BILL: { type: 'string', format: 'binary' },
        AUTHORIZATION_LETTER: { type: 'string', format: 'binary' },
        OWNER_CNIC: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiOperation({ summary: 'Submit identity or host evidence for review' })
  submitUserVerification(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateVerificationSubmissionDto,
    @UploadedFiles() files: VerificationDocumentFile[],
  ) {
    return this.verificationService.submitUserVerification(
      user.sub,
      dto,
      files ?? [],
    );
  }

  @Post('properties/:id')
  @UseInterceptors(
    AnyFilesInterceptor({
      limits: { files: 4, fileSize: 5 * 1024 * 1024, fields: 2 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['isOwner', 'OWNERSHIP_PROOF', 'UTILITY_BILL'],
      properties: {
        isOwner: { type: 'boolean' },
        OWNERSHIP_PROOF: { type: 'string', format: 'binary' },
        UTILITY_BILL: { type: 'string', format: 'binary' },
        AUTHORIZATION_LETTER: { type: 'string', format: 'binary' },
        OWNER_CNIC: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiOperation({ summary: 'Submit an owned property for verification' })
  submitPropertyVerification(
    @Param('id') propertyId: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreatePropertyVerificationDto,
    @UploadedFiles() files: VerificationDocumentFile[],
  ) {
    return this.verificationService.submitPropertyVerification(
      user.sub,
      propertyId,
      dto,
      files ?? [],
    );
  }

  @Get('me')
  @ApiOperation({ summary: 'Get the authenticated user verification statuses' })
  getMySubmissions(@CurrentUser() user: JwtPayload) {
    return this.verificationService.getMySubmissions(user.sub);
  }

  @Get('admin/submissions')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'List pending verification submissions (admin)' })
  listPendingSubmissions() {
    return this.verificationService.listPendingSubmissions();
  }

  @Get('admin/submissions/:id')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Review submitted identity details and evidence (admin only)',
  })
  getSubmissionForAdmin(@Param('id') id: string) {
    return this.verificationService.getSubmissionForAdmin(id);
  }

  @Get('admin/submissions/:id/documents/:index/content')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Stream a private verification document to an administrator',
  })
  async getPrivateDocumentForAdmin(
    @Param('id') id: string,
    @Param('index') rawIndex: string,
  ) {
    const index = Number(rawIndex);
    const document = await this.verificationService.getPrivateDocumentForAdmin(
      id,
      index,
    );
    return new StreamableFile(document.buffer, {
      type: document.mimeType,
      disposition: `inline; filename="${document.fileName}"`,
    });
  }

  @Patch('admin/submissions/:id')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Approve or reject a verification submission' })
  reviewSubmission(
    @Param('id') id: string,
    @CurrentUser() admin: JwtPayload,
    @Body() dto: ReviewVerificationDto,
  ) {
    return this.verificationService.reviewSubmission(admin.sub, id, dto);
  }

  @Post('admin/submissions/:id/revoke')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Revoke an approved verification submission' })
  revokeSubmission(
    @Param('id') id: string,
    @CurrentUser() admin: JwtPayload,
    @Body() dto: RevokeVerificationDto,
  ) {
    return this.verificationService.revokeSubmission(admin.sub, id, dto);
  }
}
