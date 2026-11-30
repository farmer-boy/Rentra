import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { EstimateRentDto } from './dto/estimate-rent.dto';
import { RentEstimateService } from './rent-estimate.service';

@ApiTags('rent-estimate')
@Controller('listings')
export class RentEstimateController {
  constructor(private readonly rentEstimateService: RentEstimateService) {}

  @Post('estimate-rent')
  @ApiOperation({ summary: 'Estimate fair rent using the Rentra ML service' })
  estimate(@Body() dto: EstimateRentDto) {
    return this.rentEstimateService.estimate(dto);
  }
}
