import { Inject, Injectable, Logger } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/env.schema';
import { AppError } from '../common/errors/app-error';
import { ErrorCode } from '../common/errors/error-codes';
import { JSON_SCHEMA, SYSTEM_PROMPT } from './prompt';
import {
  SummaryResultSchema,
  type SummaryResult,
} from './summary-result.schema';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

type ResponseFormat =
  | { type: 'json_schema'; json_schema: typeof JSON_SCHEMA }
  | { type: 'json_object' };

type OpenRouterChoice = {
  message?: { content?: string };
};

type OpenRouterResponse = {
  choices?: OpenRouterChoice[];
  error?: { message?: string; code?: number };
};

@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  async summarize(normalizedTranscript: string): Promise<SummaryResult> {
    const deadline = Date.now() + this.config.llmTimeoutMs;
    const signal = this.deadlineAbortSignal(deadline);

    let format: ResponseFormat = {
      type: 'json_schema',
      json_schema: JSON_SCHEMA,
    };
    let content: string;
    try {
      content = await this.chatCompletion(normalizedTranscript, format, signal);
    } catch (error) {
      if (this.isResponseFormatRejected(error)) {
        this.logger.warn(
          'json_schema rejected by provider; falling back to json_object',
        );
        format = { type: 'json_object' };
        content = await this.chatCompletion(
          normalizedTranscript,
          format,
          this.deadlineAbortSignal(deadline),
        );
      } else {
        throw this.mapToAppError(error);
      }
    }

    for (let attempt = 0; attempt < 2; attempt++) {
      const parsed = this.parseAssistantJson(content);
      const validated = SummaryResultSchema.safeParse(parsed);
      if (validated.success) {
        return validated.data;
      }
      if (attempt === 0) {
        this.logger.warn('Invalid LLM output; retrying once');
        content = await this.chatCompletion(
          normalizedTranscript,
          format,
          this.deadlineAbortSignal(deadline),
        );
        continue;
      }
    }

    throw new AppError(ErrorCode.LLM_ERROR, 502);
  }

  private async chatCompletion(
    transcript: string,
    responseFormat: ResponseFormat,
    signal: AbortSignal,
  ): Promise<string> {
    const body = {
      model: this.config.openRouterModel,
      temperature: 0.2,
      response_format: responseFormat,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: `Meeting transcript:\n\n${transcript}`,
        },
      ],
    };

    const response = await fetch(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.config.openRouterApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal,
    });

    const payload = (await response.json()) as OpenRouterResponse;

    if (!response.ok) {
      const err = new Error('openrouter_http_error');
      Object.assign(err, { status: response.status, payload });
      throw err;
    }

    const content = payload.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || content.trim() === '') {
      const err = new Error('openrouter_empty_content');
      Object.assign(err, { status: response.status, payload });
      throw err;
    }

    return content;
  }

  private parseAssistantJson(content: string): unknown {
    try {
      return JSON.parse(content) as unknown;
    } catch {
      return null;
    }
  }

  private deadlineAbortSignal(deadlineMs: number): AbortSignal {
    const remaining = deadlineMs - Date.now();
    if (remaining <= 0) {
      return AbortSignal.abort();
    }
    return AbortSignal.timeout(remaining);
  }

  private isResponseFormatRejected(error: unknown): boolean {
    if (!(error instanceof Error)) {
      return false;
    }
    const status = (error as { status?: number }).status;
    const payload = (error as { payload?: OpenRouterResponse }).payload;
    if (status !== 400) {
      return false;
    }
    const blob = JSON.stringify(payload ?? {}).toLowerCase();
    return (
      blob.includes('response_format') ||
      blob.includes('json_schema') ||
      blob.includes('json schema')
    );
  }

  private mapToAppError(error: unknown): AppError {
    if (error instanceof AppError) {
      return error;
    }
    if (this.isAbortError(error)) {
      return new AppError(ErrorCode.LLM_TIMEOUT, 504);
    }
    const status = (error as { status?: number }).status;
    if (status === 404 || status === 429 || status === 503) {
      return new AppError(ErrorCode.LLM_UNAVAILABLE, 503);
    }
    return new AppError(ErrorCode.LLM_ERROR, 502);
  }

  private isAbortError(error: unknown): boolean {
    return (
      error instanceof Error &&
      (error.name === 'AbortError' ||
        error.message.toLowerCase().includes('aborted'))
    );
  }
}
