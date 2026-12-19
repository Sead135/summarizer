import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { APP_CONFIG, type AppConfig } from '../config/env.schema';
import { DRIZZLE, type AppDatabase } from '../db/db.module';
import { summaries } from '../db/schema';
import { LlmService } from '../llm/llm.service';
import { PROMPT_VERSION } from '../llm/prompt';
import type { SummaryResult } from '../llm/summary-result.schema';
import { buildCacheKey } from './cache-key';
import { normalize } from './normalize';

export type SummarizeResponse = SummaryResult & { cached: boolean };

@Injectable()
export class SummarizeService {
  private readonly logger = new Logger(SummarizeService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: AppDatabase,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly llmService: LlmService,
  ) {}

  async summarize(text: string): Promise<SummarizeResponse> {
    const normalized = normalize(text);
    const model = this.config.openRouterModel;
    const cacheKey = buildCacheKey(normalized, model, PROMPT_VERSION);

    const cachedResult = await this.loadFromCache(cacheKey);
    if (cachedResult) {
      return { ...cachedResult, cached: true };
    }

    const result = await this.llmService.summarize(normalized);
    await this.storeInCache(cacheKey, result, model, PROMPT_VERSION);

    return { ...result, cached: false };
  }

  private async loadFromCache(cacheKey: string): Promise<SummaryResult | null> {
    try {
      const rows = await this.db
        .select({ result: summaries.result })
        .from(summaries)
        .where(eq(summaries.cacheKey, cacheKey))
        .limit(1);
      const row = rows[0];
      if (!row) {
        return null;
      }
      return row.result as SummaryResult;
    } catch (error) {
      this.logger.warn(
        'Cache lookup failed; continuing without cache',
        error instanceof Error ? error.message : String(error),
      );
      return null;
    }
  }

  private async storeInCache(
    cacheKey: string,
    result: SummaryResult,
    model: string,
    promptVersion: string,
  ): Promise<void> {
    try {
      await this.db
        .insert(summaries)
        .values({
          cacheKey,
          result,
          model,
          promptVersion,
        })
        .onConflictDoNothing();
    } catch (error) {
      this.logger.warn(
        'Cache store failed; continuing without cache',
        error instanceof Error ? error.message : String(error),
      );
    }
  }
}
