import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import type { JwtPayload } from '../common/types/jwt-payload';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { CreateSuperiorEntryDto } from './superior-create.dto';
import { UpdateSuperiorEntryDto } from './superior-update.dto';
import { SuperiorService } from './superior.service';

@ApiTags('superior')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('TENANT')
@Controller('superior')
export class SuperiorController {
  constructor(private readonly superiorService: SuperiorService) {}

  @Post()
  @ApiOperation({ summary: 'Create a tenant-owned Superior entry' })
  create(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateSuperiorEntryDto,
  ) {
    return this.superiorService.create(user.sub, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List the current tenant Superior entries' })
  list(@CurrentUser() user: JwtPayload) {
    return this.superiorService.list(user.sub);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a tenant-owned Superior entry' })
  update(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: UpdateSuperiorEntryDto,
  ) {
    return this.superiorService.update(user.sub, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a tenant-owned Superior entry' })
  remove(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.superiorService.remove(user.sub, id);
  }
}
