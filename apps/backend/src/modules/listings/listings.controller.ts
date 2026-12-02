import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Put,
  Param,
  Body,
  UseGuards,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { ListingsService } from './listings.service';
import { AmenitiesDto } from './dto/amenities.dto';
import { CreateListingDto } from './dto/create-listing.dto';
import { ListingQueryDto } from './dto/listing-query.dto';
import { SearchHistoryQueryDto } from './dto/search-history-query.dto';
import { PropertyImageDto } from './dto/property-image.dto';
import { UpdateAvailabilityDto } from './dto/update-availability.dto';
import { UpdateHostelBedStatusDto } from './dto/update-hostel-bed-status.dto';
import { UpdateListingDto } from './dto/update-listing.dto';
import { RentEstimateDto } from './dto/rent-estimate.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../properties/guards/optional-jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/types/jwt-payload';
import { UploadService, type ImageUploadFile } from './upload.service';

@ApiTags('listings')
@Controller('listings')
export class ListingsController {
  constructor(
    private readonly listingsService: ListingsService,
    private readonly uploadService: UploadService,
  ) {}

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async createListing(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateListingDto,
  ) {
    const listing = await this.listingsService.create(user.sub, dto);
    return {
      message: 'Listing published successfully',
      data: listing,
    };
  }

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Search and filter published properties' })
  @ApiResponse({ status: 200, description: 'Paginated property results' })
  async getAllListings(
    @Query() query: ListingQueryDto,
    @CurrentUser() user?: JwtPayload,
  ) {
    const listings = await this.listingsService.findAll(query, user?.sub);
    return {
      message: 'All listings',
      data: listings.items,
      pagination: listings.pagination,
    };
  }

  @Get('search-history')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get the signed-in user's recent listing searches" })
  getSearchHistory(
    @CurrentUser() user: JwtPayload,
    @Query() query: SearchHistoryQueryDto,
  ) {
    return this.listingsService.getSearchHistory(user.sub, query.limit);
  }

  @Delete('search-history')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Clear the signed-in user's listing search history",
  })
  clearSearchHistory(@CurrentUser() user: JwtPayload) {
    return this.listingsService.clearSearchHistory(user.sub);
  }

  @Get('featured')
  @ApiOperation({
    summary:
      'Get a limited public preview of featured listings for the home page',
  })
  async getFeaturedListings() {
    return { data: await this.listingsService.findFeatured() };
  }

  @Get('rent-estimate')
  @ApiOperation({
    summary: 'Estimate rent from comparable published Rentra listings',
  })
  async estimateRent(@Query() query: RentEstimateDto) {
    return this.listingsService.estimateRent(query);
  }

  @Get('area-insights')
  @ApiOperation({
    summary: 'Rent ranges and amenities from public Rentra listings',
  })
  async areaInsights(
    @Query('city') city: string,
    @Query('area') area?: string,
  ) {
    return this.listingsService.areaInsights(city ?? '', area);
  }

  @Get('landlord/my-listings')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get the current landlord properties' })
  async getMyListings(
    @CurrentUser() user: JwtPayload,
    @Query() query: ListingQueryDto,
  ) {
    const listings = await this.listingsService.getByLandlord(user.sub, query);
    return {
      message: 'Your listings',
      data: listings.items,
      pagination: listings.pagination,
    };
  }

  @Get('landlord/analytics')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get landlord property analytics' })
  async getLandlordAnalytics(@CurrentUser() user: JwtPayload) {
    return this.listingsService.getLandlordAnalytics(user.sub);
  }

  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'View a property' })
  async getListingById(
    @Param('id') id: string,
    @CurrentUser() user?: JwtPayload,
  ) {
    const listing = await this.listingsService.findPublicById(
      id,
      user?.sub,
      user?.roles,
    );
    return {
      message: 'Listing details',
      data: listing,
    };
  }

  @Patch(':id/hostel-beds/:bedId/status')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary:
      'Update the status of a bed in a hostel owned by the current landlord',
  })
  async updateHostelBedStatus(
    @Param('id') listingId: string,
    @Param('bedId') bedId: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateHostelBedStatusDto,
  ) {
    return {
      message: 'Hostel bed status updated successfully',
      data: await this.listingsService.updateHostelBedStatus(
        listingId,
        bedId,
        user.sub,
        dto,
      ),
    };
  }

  @Post(':id/view')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Record a property view' })
  async recordPropertyView(
    @Param('id') id: string,
    @CurrentUser() user?: JwtPayload,
    @Body('sessionId') sessionId?: string,
  ) {
    return this.listingsService.recordView(id, sessionId, user?.sub);
  }

  @Patch(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async updateListing(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateListingDto,
  ) {
    const listing = await this.listingsService.update(id, user.sub, dto);
    return {
      message: 'Listing updated successfully',
      data: listing,
    };
  }

  @Patch(':id/publish')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Publish a property owned by the current landlord' })
  async publishListing(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Listing published successfully',
      data: await this.listingsService.publish(id, user.sub),
    };
  }

  @Patch(':id/unpublish')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary: 'Unpublish a property owned by the current landlord',
  })
  async unpublishListing(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return {
      message: 'Listing unpublished successfully',
      data: await this.listingsService.unpublish(id, user.sub),
    };
  }

  @Patch(':id/availability')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Mark a property available or rented' })
  async updateAvailability(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateAvailabilityDto,
  ) {
    return {
      message: 'Listing availability updated successfully',
      data: await this.listingsService.setAvailability(
        id,
        user.sub,
        dto.availability,
      ),
    };
  }

  @Post(':id/images')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Add an image URL to an owned property' })
  async addImage(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: PropertyImageDto,
  ) {
    return {
      message: 'Property image added successfully',
      data: await this.listingsService.addImage(id, user.sub, dto),
    };
  }

  @Post(':id/images/upload')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: 'Upload an image for an owned property' })
  async uploadImage(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: ImageUploadFile,
    @Body('altText') altText?: string,
    @Body('sortOrder') sortOrder?: string,
  ) {
    const uploaded = await this.uploadService.uploadToCloudinary(file);
    const image = await this.listingsService.addImage(id, user.sub, {
      url: uploaded.secureUrl,
      publicId: uploaded.publicId,
      altText,
      sortOrder: sortOrder ? Number(sortOrder) : undefined,
    });
    return { message: 'Property image uploaded successfully', data: image };
  }

  @Delete(':id/images/:imageId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Remove an image from an owned property' })
  async removeImage(
    @Param('id') id: string,
    @Param('imageId') imageId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    await this.listingsService.removeImage(id, imageId, user.sub);
    return { message: 'Property image removed successfully' };
  }

  @Put(':id/amenities')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Replace amenities for an owned property' })
  async setAmenities(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: AmenitiesDto,
  ) {
    return {
      message: 'Property amenities updated successfully',
      data: await this.listingsService.setAmenities(id, user.sub, dto),
    };
  }

  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async deleteListing(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    await this.listingsService.delete(id, user.sub);
    return {
      message: 'Listing deleted successfully',
    };
  }
}
