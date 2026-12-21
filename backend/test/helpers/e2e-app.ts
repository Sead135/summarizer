import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  ExpressAdapter,
  NestExpressApplication,
} from '@nestjs/platform-express';
import express, { type Express } from 'express';
import { AppModule } from '../../src/app.module';
import {
  attachBodyParsers,
  initNestOnExpress,
  JSON_BODY_LIMIT,
} from '../../src/nest-app';
import { DRIZZLE } from '../../src/db/db.module';
import { LlmService } from '../../src/llm/llm.service';
import {
  RateLimitService,
  type RateLimitDecision,
} from '../../src/rate-limit/rate-limit.service';
import { SummarizeRepository } from '../../src/summarize/summarize.repository';
import { MemorySummarizeRepository } from './memory-summarize.repository';

export type E2eAppOptions = {
  rateLimitDecision?: RateLimitDecision;
  llmSummarize?: jest.Mock;
  memoryRepository?: MemorySummarizeRepository;
};

export type E2eApp = {
  expressApp: Express;
  nestApp: INestApplication;
  llmSummarize: jest.Mock;
  memoryRepository: MemorySummarizeRepository;
};

export function createEmptyCacheDbMock(): Record<string, jest.Mock> {
  return {
    select: jest.fn().mockReturnValue({
      from: jest.fn().mockReturnValue({
        where: jest.fn().mockReturnValue({
          limit: jest.fn().mockResolvedValue([]),
        }),
      }),
    }),
    insert: jest.fn().mockReturnValue({
      values: jest.fn().mockReturnValue({
        onConflictDoNothing: jest.fn().mockResolvedValue(undefined),
      }),
    }),
    delete: jest.fn().mockReturnValue({
      where: jest.fn().mockResolvedValue(undefined),
    }),
  };
}

const defaultLlmResult = {
  summary: 'Краткое резюме встречи.',
  tasks: [
    {
      title: 'Подготовить макет',
      assignee: 'Аня',
      deadline: null,
    },
  ],
};

export async function createE2eApp(
  options: E2eAppOptions = {},
): Promise<E2eApp> {
  const llmSummarize =
    options.llmSummarize ??
    jest.fn().mockResolvedValue({
      summary: defaultLlmResult.summary,
      tasks: defaultLlmResult.tasks,
    });

  const llmServiceMock = {
    summarize: llmSummarize,
  };

  const rateLimitMock = {
    checkAndIncrement: jest
      .fn()
      .mockResolvedValue(options.rateLimitDecision ?? { allowed: true }),
  };

  const memoryRepository =
    options.memoryRepository ?? new MemorySummarizeRepository();

  const expressApp = express();
  attachBodyParsers(expressApp);

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(DRIZZLE)
    .useValue(createEmptyCacheDbMock())
    .overrideProvider(SummarizeRepository)
    .useValue(memoryRepository)
    .overrideProvider(LlmService)
    .useValue(llmServiceMock)
    .overrideProvider(RateLimitService)
    .useValue(rateLimitMock)
    .compile();

  const nestApp = moduleRef.createNestApplication<NestExpressApplication>(
    new ExpressAdapter(expressApp),
    { bodyParser: false },
  );

  await initNestOnExpress(nestApp, expressApp);

  return { expressApp, nestApp, llmSummarize, memoryRepository };
}

export { JSON_BODY_LIMIT, defaultLlmResult };

async function pollUntilDone(
  expressApp: Express,
  jobId: string,
  maxAttempts = 50,
  delayMs = 20,
): Promise<{ status: number; body: { status?: string } }> {
  const request = (await import('supertest')).default;
  for (let i = 0; i < maxAttempts; i++) {
    const response = await request(expressApp).get(
      `/api/summarize/jobs/${jobId}`,
    );
    const body = response.body as { status?: string };
    if (body.status === 'done' || body.status === 'failed') {
      return {
        status: response.status,
        body,
      };
    }
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  throw new Error(`Job ${jobId} did not finish in time`);
}

export { pollUntilDone };
