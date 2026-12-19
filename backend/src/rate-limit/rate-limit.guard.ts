import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AppError } from '../common/errors/app-error';
import { ErrorCode } from '../common/errors/error-codes';
import { getClientIp } from './client-ip';
import { RateLimitService } from './rate-limit.service';

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(private readonly rateLimitService: RateLimitService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const ip = getClientIp(request);

    const decision = await this.rateLimitService.checkAndIncrement(ip);
    if (!decision.allowed) {
      response.setHeader('Retry-After', String(decision.retryAfterSec));
      throw new AppError(ErrorCode.RATE_LIMITED, 429);
    }
    return true;
  }
}
