import assert from 'node:assert/strict';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { test } from 'node:test';
import { DisputesService } from '../src/modules/disputes/disputes.service';
import { AdminController } from '../src/modules/admin/admin.controller';
import { AdminService } from '../src/modules/admin/admin.service';
import { AdminAnalyticsService } from '../src/modules/admin/admin-analytics.service';
import { RecommendationEvaluationService } from '../src/modules/recommendations/recommendation-evaluation.service';
import { RecommendationMlService } from '../src/modules/recommendations/recommendation-ml.service';
import { JwtAuthGuard } from '../src/modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';

void test('recommendation evaluation analytics is admin-only and passes bounded filters', async () => {
  const calls: Array<{ days: number; k: number }> = [];
  const evaluationService = {
    getPlatformMetrics: async (query: { days: number; k: number }) => {
      calls.push(query);
      return {
        dataStatus: 'MEASURED',
        totals: { recommendationsGenerated: 3 },
      };
    },
  };
  const jwtGuard = {
    canActivate(context: { switchToHttp: () => { getRequest: () => any } }) {
      const request = context.switchToHttp().getRequest();
      const token = request.headers.authorization?.replace(/^Bearer\s+/i, '');
      if (!token) return false;
      request.user = {
        sub: token,
        roles: token === 'admin' ? ['ADMIN'] : ['TENANT'],
      };
      return true;
    },
  };
  const moduleRef = await Test.createTestingModule({
    controllers: [AdminController],
    providers: [
      { provide: AdminService, useValue: {} },
      { provide: AdminAnalyticsService, useValue: {} },
      { provide: DisputesService, useValue: {} },
      { provide: RecommendationEvaluationService, useValue: evaluationService },
      {
        provide: RecommendationMlService,
        useValue: {
          getStatus: async () => ({}),
          trainFromDatabase: async () => ({}),
        },
      },
      RolesGuard,
    ],
  })
    .overrideGuard(JwtAuthGuard)
    .useValue(jwtGuard)
    .compile();
  const app: INestApplication = moduleRef.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  await app.init();
  try {
    await app.listen(0, '127.0.0.1');
    const url = `${await app.getUrl()}/admin/analytics/recommendations?days=7&k=3`;
    assert.equal((await fetch(url)).status, 403);
    assert.equal(
      (await fetch(url, { headers: { Authorization: 'Bearer tenant' } }))
        .status,
      403,
    );
    const response = await fetch(url, {
      headers: { Authorization: 'Bearer admin' },
    });
    assert.equal(response.status, 200);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].days, 7);
    assert.equal(calls[0].k, 3);
  } finally {
    await app.close();
  }
});
