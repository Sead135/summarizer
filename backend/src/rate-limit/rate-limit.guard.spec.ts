import { ExecutionContext } from '@nestjs/common';
import { AppError } from '../common/errors/app-error';
import { RateLimitGuard } from './rate-limit.guard';
import { RateLimitService } from './rate-limit.service';

describe('RateLimitGuard', () => {
  it('sets Retry-After when rate limited', async () => {
    const rateLimitService = {
      checkAndIncrement: jest.fn().mockResolvedValue({
        allowed: false,
        retryAfterSec: 42,
      }),
    } as unknown as RateLimitService;

    const setHeader = jest.fn();
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({
          headers: { 'x-forwarded-for': '1.2.3.4' },
          socket: { remoteAddress: '127.0.0.1' },
        }),
        getResponse: () => ({ setHeader }),
      }),
    } as unknown as ExecutionContext;

    const guard = new RateLimitGuard(rateLimitService);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(AppError);
    expect(setHeader).toHaveBeenCalledWith('Retry-After', '42');
  });
});
