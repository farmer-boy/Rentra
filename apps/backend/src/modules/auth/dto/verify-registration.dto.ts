import { IsEmail, IsString, Length, Matches } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { trimStringInput } from '../../../common/transforms';

export class VerifyRegistrationDto {
  @ApiProperty({ example: 'ali@example.com' })
  @Transform(({ value }) => {
    const normalized = trimStringInput(value);
    return typeof normalized === 'string'
      ? normalized.toLowerCase()
      : normalized;
  })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: '123456', minLength: 6, maxLength: 6 })
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  code!: string;
}

export class ResendRegistrationCodeDto {
  @ApiProperty({ example: 'ali@example.com' })
  @Transform(({ value }) => {
    const normalized = trimStringInput(value);
    return typeof normalized === 'string'
      ? normalized.toLowerCase()
      : normalized;
  })
  @IsEmail()
  email!: string;
}
