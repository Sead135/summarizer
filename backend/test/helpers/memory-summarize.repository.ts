import type { ErrorCode } from '../../src/common/errors/error-codes';
import type { SummaryResult } from '../../src/llm/summary-result.schema';
import type { SummarizeJobRecord } from '../../src/summarize/summarize.repository';
import { SummarizeRepository } from '../../src/summarize/summarize.repository';

export class MemorySummarizeRepository extends SummarizeRepository {
  readonly summaries = new Map<string, SummaryResult>();
  readonly jobs = new Map<string, SummarizeJobRecord>();

  constructor() {
    super(null as never);
  }

  override getCachedResult(cacheKey: string): Promise<SummaryResult | null> {
    return Promise.resolve(this.summaries.get(cacheKey) ?? null);
  }

  override findInflightJobId(
    cacheKey: string,
    notOlderThan: Date,
  ): Promise<string | null> {
    for (const job of this.jobs.values()) {
      if (
        job.cacheKey === cacheKey &&
        (job.status === 'queued' || job.status === 'running') &&
        job.createdAt > notOlderThan
      ) {
        return Promise.resolve(job.id);
      }
    }
    return Promise.resolve(null);
  }

  override insertJob(id: string, cacheKey: string): Promise<void> {
    const now = new Date();
    this.jobs.set(id, {
      id,
      cacheKey,
      status: 'queued',
      result: null,
      errorCode: null,
      createdAt: now,
      updatedAt: now,
    });
    return Promise.resolve();
  }

  override getJob(id: string): Promise<SummarizeJobRecord | null> {
    return Promise.resolve(this.jobs.get(id) ?? null);
  }

  override updateJob(
    id: string,
    fields: {
      status: SummarizeJobRecord['status'];
      result?: SummaryResult;
      errorCode?: ErrorCode;
    },
  ): Promise<void> {
    const job = this.jobs.get(id);
    if (job) {
      Object.assign(job, fields, { updatedAt: new Date() });
    }
    return Promise.resolve();
  }

  override storeInCache(
    cacheKey: string,
    result: SummaryResult,
    model: string,
    promptVersion: string,
  ): Promise<void> {
    void model;
    void promptVersion;
    if (!this.summaries.has(cacheKey)) {
      this.summaries.set(cacheKey, result);
    }
    return Promise.resolve();
  }
}
