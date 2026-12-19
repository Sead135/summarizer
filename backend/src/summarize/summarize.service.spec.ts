import type { AppConfig } from '../config/env.schema';
import { LlmService } from '../llm/llm.service';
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

  beforeEach(() => {
    jest.clearAllMocks();
    summarizeLlm.mockResolvedValue(llmResult);
  });

  it('returns cached result on cache hit', async () => {
    const db = {
      select: jest.fn().mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue([{ result: llmResult }]),
          }),
        }),
      }),
      insert: jest.fn(),
    };

    const service = new SummarizeService(db as never, config, llmService);
    const response = await service.summarize('  hello  ');

    expect(response).toEqual({ ...llmResult, cached: true });
    expect(summarizeLlm).not.toHaveBeenCalled();
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('calls LLM and stores on cache miss', async () => {
    const onConflictDoNothing = jest.fn().mockResolvedValue(undefined);
    const values = jest.fn().mockReturnValue({ onConflictDoNothing });
    const insert = jest.fn().mockReturnValue({ values });
    const db = {
      select: jest.fn().mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue([]),
          }),
        }),
      }),
      insert,
    };

    const service = new SummarizeService(db as never, config, llmService);
    const response = await service.summarize('hello');

    expect(response).toEqual({ ...llmResult, cached: false });
    expect(summarizeLlm).toHaveBeenCalledTimes(1);
    expect(insert).toHaveBeenCalled();
    expect(onConflictDoNothing).toHaveBeenCalled();
  });

  it('continues without cache when DB fails', async () => {
    const db = {
      select: jest.fn().mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            limit: jest.fn().mockRejectedValue(new Error('db down')),
          }),
        }),
      }),
      insert: jest.fn().mockReturnValue({
        values: jest.fn().mockReturnValue({
          onConflictDoNothing: jest
            .fn()
            .mockRejectedValue(new Error('db down')),
        }),
      }),
    };

    const service = new SummarizeService(db as never, config, llmService);
    const response = await service.summarize('hello');

    expect(response).toEqual({ ...llmResult, cached: false });
    expect(summarizeLlm).toHaveBeenCalled();
  });
});
