import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateRentalRequestDto {
  @ApiPropertyOptional({ example: '2026-11-01', format: 'date' })
  @IsOptional()
  @IsDateString()
  moveInDate?: string;

  @ApiPropertyOptional({
    example: 12,
    minimum: 1,
    description: 'Requested rental duration in months.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  duration?: number;

  @ApiPropertyOptional({ example: 3, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  occupants = 1;

  @ApiPropertyOptional({
    description:
      'Hostel room to reserve. For the whole room, omit selectedHostelBedId; for a single seat, provide both IDs.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  selectedHostelRoomId?: string;

  @ApiPropertyOptional({
    description: 'One available hostel bed within selectedHostelRoomId.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  selectedHostelBedId?: string;

  @ApiPropertyOptional({
    description:
      'Exact hotel, guest-house, or resort room to reserve for a long-term agreement.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  selectedHotelRoomId?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  message?: string;
}
