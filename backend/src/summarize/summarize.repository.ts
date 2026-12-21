import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, eq, gt, inArray } from 'drizzle-orm';
import { DRIZZLE, type AppDatabase } from '../db/db.module';
import {
  summarizeJobs,
  summaries,
  type SummarizeJobStatus,
} from '../db/schema';
import type { ErrorCode } from '../common/errors/error-codes';
import type { SummaryResult } from '../llm/summary-result.schema';

export type SummarizeJobRecord = typeof summarizeJobs.$inferSelect;

@Injectable()
export class SummarizeRepository {
  private readonly logger = new Logger(SummarizeRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: AppDatabase) {}

  async getCachedResult(cacheKey: string): Promise<SummaryResult | null> {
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

  async findInflightJobId(
    cacheKey: string,
    notOlderThan: Date,
  ): Promise<string | null> {
    const rows = await this.db
      .select({ id: summarizeJobs.id })
      .from(summarizeJobs)
      .where(
        and(
          eq(summarizeJobs.cacheKey, cacheKey),
          inArray(summarizeJobs.status, ['queued', 'running']),
          gt(summarizeJobs.createdAt, notOlderThan),
        ),
      )
      .limit(1);
    return rows[0]?.id ?? null;
  }

  async insertJob(id: string, cacheKey: string): Promise<void> {
    await this.db.insert(summarizeJobs).values({
      id,
      cacheKey,
      status: 'queued',
    });
  }

  async getJob(id: string): Promise<SummarizeJobRecord | null> {
    const rows = await this.db
      .select()
      .from(summarizeJobs)
      .where(eq(summarizeJobs.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  async updateJob(
    id: string,
    fields: {
      status: SummarizeJobStatus;
      result?: SummaryResult;
      errorCode?: ErrorCode;
    },
  ): Promise<void> {
    await this.db
      .update(summarizeJobs)
      .set({ ...fields, updatedAt: new Date() })
      .where(eq(summarizeJobs.id, id));
  }

  async storeInCache(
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
