import { PartialType } from '@nestjs/swagger';
import { CreateSuperiorEntryDto } from './superior-create.dto';

export class UpdateSuperiorEntryDto extends PartialType(
  CreateSuperiorEntryDto,
) {}
