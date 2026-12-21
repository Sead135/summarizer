import { Module } from '@nestjs/common';
import { LlmService } from '../llm/llm.service';
import { RateLimitGuard } from '../rate-limit/rate-limit.guard';
import { RateLimitService } from '../rate-limit/rate-limit.service';
import { SummarizeController } from './summarize.controller';
import { SummarizeRepository } from './summarize.repository';
import { SummarizeService } from './summarize.service';

@Module({
  controllers: [SummarizeController],
  providers: [
    SummarizeService,
    SummarizeRepository,
    LlmService,
    RateLimitService,
    RateLimitGuard,
  ],
})
export class SummarizeModule {}
