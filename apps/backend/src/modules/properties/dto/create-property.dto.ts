import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsBoolean,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  IsArray,
  ArrayUnique,
  ArrayMaxSize,
  ArrayMinSize,
  ValidateNested,
  ValidateIf,
  IsNumber,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  FurnishedStatus,
  HostelGenderPolicy,
  ListingAvailability,
  PropertyType,
  RentalDuration,
} from '@prisma/client';
import { CreateRoomTypeDto } from './create-room-type.dto';

const HOTEL_PROPERTY_TYPES = new Set<PropertyType>([
  PropertyType.HOTEL,
  PropertyType.GUEST_HOUSE,
  PropertyType.RESORT,
]);

export enum NearbyLandmarkCategory {
  SCHOOL = 'SCHOOL',
  HOSPITAL = 'HOSPITAL',
  PHARMACY = 'PHARMACY',
  GROCERY = 'GROCERY',
  SHOPPING = 'SHOPPING',
  PUBLIC_TRANSPORT = 'PUBLIC_TRANSPORT',
  MOSQUE = 'MOSQUE',
  PARK = 'PARK',
  BANK = 'BANK',
  OTHER = 'OTHER',
}

export class NearbyLandmarkDto {
  @ApiProperty({ enum: NearbyLandmarkCategory })
  @IsEnum(NearbyLandmarkCategory)
  category!: NearbyLandmarkCategory;

  @ApiProperty({ example: 'City General Hospital', maxLength: 120 })
  @IsString()
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional({ example: 1.2, minimum: 0, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  distanceKm?: number;
}

export class CreatePropertyDto {
  @ApiProperty({ example: 'Bright two-bedroom apartment', maxLength: 120 })
  @IsString()
  @MaxLength(120)
  title!: string;

  @ApiPropertyOptional({ maxLength: 5000 })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiProperty({ enum: PropertyType })
  @IsEnum(PropertyType)
  type!: PropertyType;

  @ApiProperty({ enum: RentalDuration, example: RentalDuration.MONTHLY })
  @IsEnum(RentalDuration)
  rentalMode!: RentalDuration;

  @ApiProperty({ example: 85000, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  price!: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  securityDeposit?: number;

  @ApiPropertyOptional({
    minimum: 0,
    description: 'Estimated monthly utilities in PKR.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  estimatedUtilities?: number;

  @ApiPropertyOptional({
    description: 'Whether utilities are included in rent.',
  })
  @IsOptional()
  @IsBoolean()
  utilitiesIncluded?: boolean;

  @ApiProperty({ minimum: 0 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  bedrooms!: number;

  @ApiProperty({ minimum: 0 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  bathrooms!: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  areaSizeSqft?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  areaSizeMarla?: number;

  @ApiPropertyOptional({ maxLength: 24 })
  @IsOptional()
  @IsString()
  @MaxLength(24)
  areaSizeUnit?: string;

  @ApiPropertyOptional({ maxLength: 40 })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  floor?: string;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 50,
    description: 'Hostel beds in each room.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  hostelBedsPerRoom?: number;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 100,
    default: 1,
    description:
      'Number of hostel rooms. Total beds are rooms multiplied by beds per room.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  hostelRoomCount?: number;

  @ApiPropertyOptional({
    minimum: 0,
    maximum: 1000,
    default: 0,
    description: 'Beds already occupied when this hostel is first posted.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000)
  hostelInitiallyOccupiedBeds?: number;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 500,
    default: 1,
    description:
      'Total physical hotel or guest-house rooms; room type quantities must add up to this value.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  hotelRoomCount?: number;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 20,
    default: 2,
    description: 'Maximum guests in each hotel or guest-house room.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  hotelGuestsPerRoom?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  hotelStarRating?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  hotelTotalFloors?: number;

  @ApiPropertyOptional({ example: '14:00' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  hotelCheckInTime?: string;

  @ApiPropertyOptional({ example: '11:00' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  hotelCheckOutTime?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ArrayUnique()
  @IsString({ each: true })
  hotelFacilities?: string[];

  @ApiPropertyOptional({
    type: [CreateRoomTypeDto],
    description:
      'Required for new hotel, guest-house, and resort listings. Each room type has its own nightly price and room count.',
  })
  @ValidateIf(
    (dto: CreatePropertyDto) =>
      HOTEL_PROPERTY_TYPES.has(dto.type) && dto.hotelRoomTypes !== undefined,
  )
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateRoomTypeDto)
  hotelRoomTypes?: CreateRoomTypeDto[];

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  hostelRentPerBed?: number;

  @ApiPropertyOptional({ enum: HostelGenderPolicy })
  @IsOptional()
  @IsEnum(HostelGenderPolicy)
  hostelGenderPolicy?: HostelGenderPolicy;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  mealsIncluded?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  hostelWifiIncluded?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  hostelLaundryIncluded?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  hostelElectricityIncluded?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  hostelSecurityIncluded?: boolean;

  @ApiPropertyOptional({ enum: FurnishedStatus })
  @IsOptional()
  @IsEnum(FurnishedStatus)
  furnishedStatus?: FurnishedStatus;

  @ApiPropertyOptional({
    enum: ListingAvailability,
    default: ListingAvailability.AVAILABLE,
  })
  @IsOptional()
  @IsEnum(ListingAvailability)
  availability?: ListingAvailability;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  rules?: string;

  @ApiProperty({ maxLength: 300 })
  @IsString()
  @MaxLength(300)
  address!: string;

  @ApiProperty({ description: 'Country node name for the property location.' })
  @IsString()
  country!: string;

  @ApiProperty({ description: 'Province/state node name.' })
  @IsString()
  province!: string;

  @ApiProperty({ description: 'City node name.' })
  @IsString()
  city!: string;

  @ApiProperty({ description: 'Area or neighborhood node name.' })
  @IsString()
  area!: string;

  @ApiPropertyOptional({ description: 'Optional block/sector below the area.' })
  @IsOptional()
  @IsString()
  blockSector?: string;

  @ApiPropertyOptional({ example: 31.4697, minimum: -90, maximum: 90 })
  @IsOptional()
  @Type(() => Number)
  @IsLatitude()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @ApiPropertyOptional({ example: 74.2728, minimum: -180, maximum: 180 })
  @IsOptional()
  @Type(() => Number)
  @IsLongitude()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @ApiPropertyOptional({
    type: [NearbyLandmarkDto],
    description:
      'Nearby places such as schools, hospitals, and shops. Maximum 12.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => NearbyLandmarkDto)
  nearbyLandmarks?: NearbyLandmarkDto[];
}
