import { Inject, Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { waitUntil } from '@vercel/functions';
import { AppError } from '../common/errors/app-error';
import {
  DEFAULT_ERROR_MESSAGES,
  ErrorCode,
  type ErrorCode as ErrorCodeType,
} from '../common/errors/error-codes';
import { APP_CONFIG, type AppConfig } from '../config/env.schema';
import { LlmService } from '../llm/llm.service';
import { PROMPT_VERSION } from '../llm/prompt';
import type { SummaryResult } from '../llm/summary-result.schema';
import { buildCacheKey } from './cache-key';
import { normalize } from './normalize';
import { SummarizeRepository } from './summarize.repository';

/** Matches Vercel function maxDuration (ms). */
const WORKER_DEADLINE_MS = 120_000;

export type SummarizeResponse = SummaryResult & { cached: boolean };
export type SummarizeAccepted = { jobId: string; status: 'queued' };

export type JobStatusResponse =
  | { status: 'queued' }
  | { status: 'running' }
  | {
      status: 'done';
      summary: string;
      tasks: SummaryResult['tasks'];
      cached: false;
    }
  | {
      status: 'failed';
      error: { code: ErrorCodeType; message: string };
    };

@Injectable()
export class SummarizeService {
  private readonly logger = new Logger(SummarizeService.name);

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly llmService: LlmService,
    private readonly repository: SummarizeRepository,
  ) {}

  async submit(text: string): Promise<SummarizeResponse | SummarizeAccepted> {
    const normalized = normalize(text);
    const model = this.config.openRouterModel;
    const cacheKey = buildCacheKey(normalized, model, PROMPT_VERSION);

    const cachedResult = await this.repository.getCachedResult(cacheKey);
    if (cachedResult) {
      return { ...cachedResult, cached: true };
    }

    const staleBefore = new Date(Date.now() - WORKER_DEADLINE_MS);
    const existingJobId = await this.repository.findInflightJobId(
      cacheKey,
      staleBefore,
    );
    if (existingJobId) {
      return { jobId: existingJobId, status: 'queued' };
    }

    const jobId = randomUUID();
    try {
      await this.repository.insertJob(jobId, cacheKey);
    } catch (error) {
      this.logger.error(
        'Failed to enqueue summarize job',
        error instanceof Error ? error.stack : String(error),
      );
      throw new AppError(ErrorCode.INTERNAL_ERROR, 500);
    }

    const work = this.runWorker(
      jobId,
      normalized,
      cacheKey,
      model,
      PROMPT_VERSION,
    ).catch((error: unknown) => {
      this.logger.error(
        'Background work failed',
        error instanceof Error ? error.stack : String(error),
      );
    });
    waitUntil(work);

    return { jobId, status: 'queued' };
  }

  async getJobStatus(jobId: string): Promise<JobStatusResponse> {
    const job = await this.repository.getJob(jobId);
    if (!job) {
      throw new AppError(ErrorCode.JOB_NOT_FOUND, 404);
    }

    if (job.status === 'queued' || job.status === 'running') {
      if (Date.now() - job.createdAt.getTime() > WORKER_DEADLINE_MS) {
        await this.repository.updateJob(jobId, {
          status: 'failed',
          errorCode: ErrorCode.LLM_TIMEOUT,
        });
        return this.failedJobPayload(ErrorCode.LLM_TIMEOUT);
      }
      return { status: job.status };
    }

    if (job.status === 'done' && job.result) {
      const result = job.result as SummaryResult;
      return {
        status: 'done',
        summary: result.summary,
        tasks: result.tasks,
        cached: false,
      };
    }

    if (job.status === 'failed' && job.errorCode) {
      return this.failedJobPayload(job.errorCode as ErrorCodeType);
    }

    this.logger.error(`Job ${jobId} is in an invalid state`);
    throw new AppError(ErrorCode.INTERNAL_ERROR, 500);
  }

  private failedJobPayload(code: ErrorCodeType): JobStatusResponse {
    const message =
      DEFAULT_ERROR_MESSAGES[code] ??
      DEFAULT_ERROR_MESSAGES[ErrorCode.INTERNAL_ERROR];
    return {
      status: 'failed',
      error: { code, message },
    };
  }

  async runWorker(
    jobId: string,
    normalized: string,
    cacheKey: string,
    model: string,
    promptVersion: string,
  ): Promise<void> {
    try {
      await this.repository.updateJob(jobId, { status: 'running' });
      const result = await this.llmService.summarize(normalized);
      await this.repository.storeInCache(
        cacheKey,
        result,
        model,
        promptVersion,
      );
      await this.repository.updateJob(jobId, { status: 'done', result });
    } catch (error) {
      if (error instanceof AppError) {
        await this.repository.updateJob(jobId, {
          status: 'failed',
          errorCode: error.code,
        });
        return;
      }
      this.logger.error(
        `Worker failed for job ${jobId}`,
        error instanceof Error ? error.stack : String(error),
      );
      await this.repository.updateJob(jobId, {
        status: 'failed',
        errorCode: ErrorCode.INTERNAL_ERROR,
      });
    }
  }
}
