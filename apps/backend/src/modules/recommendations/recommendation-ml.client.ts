import { Injectable, Logger } from '@nestjs/common';

export type RecommendationMlFeatures = Record<string, number>;

type MlRankItem = { index: number; relevanceScore: number };

@Injectable()
export class RecommendationMlClient {
  private readonly logger = new Logger(RecommendationMlClient.name);

  private get config() {
    const baseUrl = process.env.RENTRA_AI_SERVICE_URL?.trim().replace(
      /\/$/,
      '',
    );
    const token = process.env.RENTRA_AI_INTERNAL_TOKEN?.trim();
    return baseUrl && token ? { baseUrl, token } : null;
  }

  isConfigured() {
    return Boolean(this.config);
  }

  async status() {
    const config = this.config;
    if (!config) {
      return {
        configured: false,
        modelActive: false,
        dataStatus: 'AI_SERVICE_NOT_CONFIGURED',
        accuracyClaimed: false,
      };
    }
    try {
      const response = await fetch(`${config.baseUrl}/recommendations/status`, {
        headers: { 'X-Rentra-Internal-Token': config.token },
        signal: AbortSignal.timeout(3_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return {
        configured: true,
        ...((await response.json()) as Record<string, unknown>),
      };
    } catch {
      return {
        configured: true,
        modelActive: false,
        dataStatus: 'AI_SERVICE_UNAVAILABLE',
        accuracyClaimed: false,
      };
    }
  }

  async rank(features: RecommendationMlFeatures[]) {
    const config = this.config;
    if (!config || features.length === 0) return null;
    try {
      const response = await fetch(`${config.baseUrl}/recommendations/rank`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Rentra-Internal-Token': config.token,
        },
        body: JSON.stringify({
          items: features.map((itemFeatures, index) => ({
            index,
            features: itemFeatures,
          })),
        }),
        signal: AbortSignal.timeout(1_500),
      });
      if (!response.ok) return null;
      const payload = (await response.json()) as { items?: MlRankItem[] };
      if (
        !Array.isArray(payload.items) ||
        payload.items.length !== features.length
      )
        return null;
      const seen = new Set<number>();
      for (const item of payload.items) {
        if (
          !Number.isInteger(item.index) ||
          item.index < 0 ||
          item.index >= features.length ||
          seen.has(item.index) ||
          !Number.isFinite(item.relevanceScore) ||
          item.relevanceScore < 0 ||
          item.relevanceScore > 1
        )
          return null;
        seen.add(item.index);
      }
      return payload.items;
    } catch {
      return null;
    }
  }

  async train(examples: Array<Record<string, unknown>>, uniqueUsers: number) {
    const config = this.config;
    if (!config) {
      return {
        status: 'AI_SERVICE_NOT_CONFIGURED',
        modelActive: false,
        examples: examples.length,
        uniqueUsers,
        accuracyClaimed: false,
      };
    }
    try {
      const response = await fetch(`${config.baseUrl}/recommendations/train`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Rentra-Internal-Token': config.token,
        },
        body: JSON.stringify({
          examples,
          unique_users: uniqueUsers,
          dataset_created_at: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(60_000),
      });
      if (!response.ok) {
        this.logger.warn(
          `Recommendation model training service returned HTTP ${response.status}.`,
        );
        return {
          status: 'AI_SERVICE_UNAVAILABLE',
          modelActive: false,
          examples: examples.length,
          uniqueUsers,
          accuracyClaimed: false,
        };
      }
      return (await response.json()) as Record<string, unknown>;
    } catch {
      return {
        status: 'AI_SERVICE_UNAVAILABLE',
        modelActive: false,
        examples: examples.length,
        uniqueUsers,
        accuracyClaimed: false,
      };
    }
  }
}
