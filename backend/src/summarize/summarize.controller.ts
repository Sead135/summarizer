import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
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
  @UseGuards(RateLimitGuard)
  async summarize(
    @Body(new ZodValidationPipe(summarizeRequestSchema)) body: SummarizeRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.summarizeService.submit(body.text);
    res.status('jobId' in result ? 202 : 200);
    return result;
  }

  @Get('summarize/jobs/:jobId')
  getJobStatus(@Param('jobId') jobId: string) {
    return this.summarizeService.getJobStatus(jobId);
  }
}
