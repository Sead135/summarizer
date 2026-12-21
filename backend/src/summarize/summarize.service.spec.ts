import { AppError } from '../common/errors/app-error';
import { ErrorCode } from '../common/errors/error-codes';
import type { AppConfig } from '../config/env.schema';
import { LlmService } from '../llm/llm.service';
import { SummarizeRepository } from './summarize.repository';
import { SummarizeService } from './summarize.service';

const llmResult = {
  summary: 'Итог',
  tasks: [{ title: 'Задача', assignee: null, deadline: null }],
};

describe('SummarizeService', () => {
  const config = {
    openRouterModel: 'model-x',
  } as AppConfig;

  const summarizeLlm = jest.fn<Promise<typeof llmResult>, [string]>();
  const llmService = {
    summarize: summarizeLlm,
  } as unknown as LlmService;

  const getCachedResult = jest.fn<Promise<typeof llmResult | null>, [string]>();
  const findInflightJobId = jest.fn<Promise<string | null>, [string, Date]>();
  const insertJob = jest.fn<Promise<void>, [string, string]>();
  const updateJob = jest.fn<Promise<void>, [string, object]>();
  const storeInCache = jest.fn<
    Promise<void>,
    [string, typeof llmResult, string, string]
  >();
  const getJob = jest.fn();

  const repository = {
    getCachedResult,
    findInflightJobId,
    insertJob,
    updateJob,
    storeInCache,
    getJob,
  } as unknown as SummarizeRepository;

  let service: SummarizeService;

  beforeEach(() => {
    jest.clearAllMocks();
    summarizeLlm.mockResolvedValue(llmResult);
    getCachedResult.mockResolvedValue(null);
    findInflightJobId.mockResolvedValue(null);
    insertJob.mockResolvedValue(undefined);
    updateJob.mockResolvedValue(undefined);
    storeInCache.mockResolvedValue(undefined);
    service = new SummarizeService(config, llmService, repository);
  });

  it('returns cached result on cache hit', async () => {
    getCachedResult.mockResolvedValue(llmResult);

    const response = await service.submit('  hello  ');

    expect(response).toEqual({ ...llmResult, cached: true });
    expect(summarizeLlm).not.toHaveBeenCalled();
    expect(insertJob).not.toHaveBeenCalled();
  });

  it('returns jobId on cache miss without waiting for LLM on POST path', async () => {
    const response = await service.submit('hello');

    expect('jobId' in response && response.status === 'queued').toBe(true);
    if ('jobId' in response) {
      expect(response.jobId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      );
    }
    expect(insertJob).toHaveBeenCalled();
  });

  it('worker stores cache and marks job done', async () => {
    await service.runWorker('job-1', 'normalized', 'key', 'model-x', 'v1');

    expect(updateJob).toHaveBeenCalledWith('job-1', { status: 'running' });
    expect(summarizeLlm).toHaveBeenCalledWith('normalized');
    expect(storeInCache).toHaveBeenCalledWith(
      'key',
      llmResult,
      'model-x',
      'v1',
    );
    expect(updateJob).toHaveBeenCalledWith('job-1', {
      status: 'done',
      result: llmResult,
    });
  });

  it('worker marks job failed on LLM error', async () => {
    summarizeLlm.mockRejectedValue(new AppError(ErrorCode.LLM_ERROR, 502));

    await service.runWorker('job-2', 'text', 'key', 'model-x', 'v1');

    expect(updateJob).toHaveBeenCalledWith('job-2', {
      status: 'failed',
      errorCode: ErrorCode.LLM_ERROR,
    });
    expect(updateJob).not.toHaveBeenCalledWith(
      'job-2',
      expect.objectContaining({ status: 'done' }),
    );
  });

  it('throws INTERNAL_ERROR when job insert fails', async () => {
    insertJob.mockRejectedValue(new Error('db down'));

    await expect(service.submit('hello')).rejects.toMatchObject({
      code: ErrorCode.INTERNAL_ERROR,
      statusCode: 500,
    });
  });
});
