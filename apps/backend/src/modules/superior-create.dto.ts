import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateSuperiorEntryDto {
  @ApiProperty({ example: 'Apartment viewing notes' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title!: string;

  @ApiProperty({ example: 'Viewing' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  category!: string;

  @ApiProperty({ example: 'Check water pressure and ask about parking.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  description!: string;
}
