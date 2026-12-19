import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { RateLimitGuard } from '../rate-limit/rate-limit.guard';
import {
  summarizeRequestSchema,
  type SummarizeRequest,
} from './summarize-request.schema';
import { SummarizeService } from './summarize.service';

@Controller()
export class SummarizeController {
  constructor(private readonly summarizeService: SummarizeService) {}

  @Post('summarize')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  summarize(
    @Body(new ZodValidationPipe(summarizeRequestSchema)) body: SummarizeRequest,
  ) {
    return this.summarizeService.summarize(body.text);
  }
}
