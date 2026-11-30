import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { EstimateRentDto } from './dto/estimate-rent.dto';

export interface RentEstimateResult {
  fair_rent: number;
  badge: 'Fair' | 'Overpriced' | 'Good deal' | null;
  confidence_range: { lower: number; upper: number };
  notice: string;
}

@Injectable()
export class RentEstimateService {
  private readonly logger = new Logger(RentEstimateService.name);
  private readonly serviceUrl: string;

  constructor(
    private readonly httpService: HttpService,
    configService: ConfigService,
  ) {
    this.serviceUrl = (
      configService.get<string>('ML_SERVICE_URL') ?? 'http://127.0.0.1:8001'
    ).replace(/\/+$/, '');
  }

  async estimate(input: EstimateRentDto): Promise<RentEstimateResult> {
    let response: RentEstimateResult;
    try {
      const result = await this.httpService.axiosRef.post<RentEstimateResult>(
        `${this.serviceUrl}/predict`,
        {
          city: input.city,
          area: input.area,
          bedrooms: input.bedrooms,
          bathrooms: input.bathrooms,
          size_marla: input.sizeMarla,
          furnished: input.furnished,
          listed_rent:
            input.listedRent && input.listedRent > 0
              ? input.listedRent
              : undefined,
        },
        { timeout: 5000 },
      );
      response = result.data;
    } catch (error) {
      if (this.hasClientErrorStatus(error)) {
        throw new BadGatewayException(
          'The rent estimation service rejected the listing details.',
        );
      }
      this.logger.warn('ML rent estimator is unavailable');
      throw new ServiceUnavailableException(
        'Rent estimation is temporarily unavailable. Please try again later.',
      );
    }

    if (
      !Number.isFinite(response?.fair_rent) ||
      response.fair_rent <= 0 ||
      !Number.isFinite(response?.confidence_range?.lower) ||
      !Number.isFinite(response?.confidence_range?.upper) ||
      response.confidence_range.lower > response.confidence_range.upper ||
      ![null, 'Fair', 'Good deal', 'Overpriced'].includes(response?.badge)
    ) {
      this.logger.warn('ML rent estimator returned an invalid response');
      throw new ServiceUnavailableException(
        'Rent estimation is temporarily unavailable. Please try again later.',
      );
    }
    return response;
  }

  async estimateForListing(input: EstimateRentDto) {
    if (
      input.city.trim().length < 2 ||
      input.city.length > 100 ||
      input.area.trim().length < 2 ||
      input.area.length > 100 ||
      !Number.isInteger(input.bedrooms) ||
      input.bedrooms < 0 ||
      input.bedrooms > 30 ||
      !Number.isInteger(input.bathrooms) ||
      input.bathrooms < 0 ||
      input.bathrooms > 30 ||
      !Number.isFinite(input.sizeMarla) ||
      input.sizeMarla < 0.1 ||
      input.sizeMarla > 1000 ||
      (input.listedRent !== undefined &&
        (!Number.isInteger(input.listedRent) || input.listedRent < 0))
    ) {
      this.logger.warn(
        'Listing rent estimate skipped because its details are outside the model input bounds',
      );
      return null;
    }

    try {
      const estimate = await this.estimate(input);
      return {
        estimatedRent: Math.round(estimate.fair_rent),
        priceBadge: estimate.badge,
      };
    } catch (error) {
      if (!(error instanceof ServiceUnavailableException)) throw error;
      this.logger.warn(
        'Listing saved without a rent estimate because the ML service is unavailable',
      );
      return null;
    }
  }

  private hasClientErrorStatus(error: unknown): boolean {
    if (typeof error !== 'object' || error === null || !('response' in error)) {
      return false;
    }
    const response = error.response;
    return (
      typeof response === 'object' &&
      response !== null &&
      'status' in response &&
      typeof response.status === 'number' &&
      response.status >= 400 &&
      response.status < 500
    );
  }
}
