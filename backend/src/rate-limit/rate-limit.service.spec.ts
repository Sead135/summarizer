import type { AppConfig } from '../config/env.schema';
import { RateLimitService } from './rate-limit.service';

describe('RateLimitService', () => {
  const config = {
    rateLimitMax: 2,
    rateLimitWindowSec: 60,
  } as AppConfig;

  it('allows when under limit', async () => {
    const db = {
      insert: jest.fn().mockReturnValue({
        values: jest.fn().mockReturnValue({
          onConflictDoUpdate: jest.fn().mockReturnValue({
            returning: jest.fn().mockResolvedValue([{ count: 1 }]),
          }),
        }),
      }),
      delete: jest.fn(),
    };
    const service = new RateLimitService(db as never, config);
    await expect(service.checkAndIncrement('1.2.3.4')).resolves.toEqual({
      allowed: true,
    });
  });

  it('denies when over limit', async () => {
    const db = {
      insert: jest.fn().mockReturnValue({
        values: jest.fn().mockReturnValue({
          onConflictDoUpdate: jest.fn().mockReturnValue({
            returning: jest.fn().mockResolvedValue([{ count: 3 }]),
          }),
        }),
      }),
      delete: jest.fn(),
    };
    const service = new RateLimitService(db as never, config);
    const decision = await service.checkAndIncrement('1.2.3.4');
    expect(decision.allowed).toBe(false);
    if (!decision.allowed) {
      expect(decision.retryAfterSec).toBeGreaterThan(0);
    }
  });

  it('fail-opens on DB error', async () => {
    const db = {
      insert: jest.fn().mockReturnValue({
        values: jest.fn().mockReturnValue({
          onConflictDoUpdate: jest.fn().mockReturnValue({
            returning: jest.fn().mockRejectedValue(new Error('db down')),
          }),
        }),
      }),
      delete: jest.fn(),
    };
    const service = new RateLimitService(db as never, config);
    await expect(service.checkAndIncrement('1.2.3.4')).resolves.toEqual({
      allowed: true,
    });
  });
});
