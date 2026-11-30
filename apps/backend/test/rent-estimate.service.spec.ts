import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BadGatewayException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { EstimateRentDto } from '../src/modules/rent-estimate/dto/estimate-rent.dto';
import { RentEstimateService } from '../src/modules/rent-estimate/rent-estimate.service';

const input: EstimateRentDto = {
  city: 'Lahore',
  area: 'DHA',
  bedrooms: 3,
  bathrooms: 2,
  sizeMarla: 5,
  furnished: true,
  listedRent: 100000,
};

const estimate = {
  fair_rent: 95000,
  badge: 'Fair' as const,
  confidence_range: { lower: 80000, upper: 110000 },
  notice: 'Placeholder estimate',
};

function createService(post: (...args: unknown[]) => Promise<unknown>) {
  const httpService = {
    axiosRef: { post },
  } as unknown as HttpService;
  const configService = {
    get: () => 'http://ml.internal/',
  } as unknown as ConfigService;
  return new RentEstimateService(httpService, configService);
}

void test('posts normalized property fields to the ML service', async () => {
  let requestUrl = '';
  let requestBody: Record<string, unknown> | undefined;
  const service = createService(async (url, body) => {
    requestUrl = String(url);
    requestBody = body as Record<string, unknown>;
    return { data: estimate };
  });

  assert.deepEqual(await service.estimate(input), estimate);
  assert.equal(requestUrl, 'http://ml.internal/predict');
  assert.deepEqual(requestBody, {
    city: 'Lahore',
    area: 'DHA',
    bedrooms: 3,
    bathrooms: 2,
    size_marla: 5,
    furnished: true,
    listed_rent: 100000,
  });
});

void test('returns an explicit unavailable error when the ML service is down', async () => {
  const service = createService(async () => {
    throw new Error('connection refused');
  });

  await assert.rejects(service.estimate(input), ServiceUnavailableException);
  assert.equal(await service.estimateForListing(input), null);
});

void test('maps ML service client errors to a bad gateway response', async () => {
  const service = createService(async () => {
    throw Object.assign(new Error('unprocessable'), {
      response: { status: 422 },
    });
  });

  await assert.rejects(service.estimate(input), BadGatewayException);
});

void test('skips listing estimates when details are outside model bounds', async () => {
  let requestCount = 0;
  const service = createService(async () => {
    requestCount += 1;
    return { data: estimate };
  });

  assert.equal(
    await service.estimateForListing({ ...input, sizeMarla: 0.05 }),
    null,
  );
  assert.equal(requestCount, 0);
});
