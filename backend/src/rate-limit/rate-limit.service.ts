import { Inject, Injectable, Logger } from '@nestjs/common';
import { lt, sql } from 'drizzle-orm';
import { APP_CONFIG, type AppConfig } from '../config/env.schema';
import { DRIZZLE, type AppDatabase } from '../db/db.module';
import { rateLimits } from '../db/schema';

export type RateLimitDecision =
  { allowed: true } | { allowed: false; retryAfterSec: number };

@Injectable()
export class RateLimitService {
  private readonly logger = new Logger(RateLimitService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: AppDatabase,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async checkAndIncrement(ip: string): Promise<RateLimitDecision> {
    const windowSec = this.config.rateLimitWindowSec;
    const max = this.config.rateLimitMax;
    const nowSec = Math.floor(Date.now() / 1000);
    const windowStart = Math.floor(nowSec / windowSec) * windowSec;
    const key = `${ip}:${windowStart}`;
    const expiresAt = new Date((windowStart + windowSec) * 1000);

    try {
      if (Math.random() < 0.01) {
        await this.cleanupExpired();
      }

      const rows = await this.db
        .insert(rateLimits)
        .values({ key, count: 1, expiresAt })
        .onConflictDoUpdate({
          target: rateLimits.key,
          set: {
            count: sql`${rateLimits.count} + 1`,
          },
        })
        .returning({ count: rateLimits.count });

      const count = rows[0]?.count ?? 1;
      if (count > max) {
        const retryAfterSec = Math.max(1, windowStart + windowSec - nowSec);
        return { allowed: false, retryAfterSec };
      }
      return { allowed: true };
    } catch (error) {
      this.logger.warn(
        'Rate limit DB error; fail-open',
        error instanceof Error ? error.message : String(error),
      );
      return { allowed: true };
    }
  }

  private async cleanupExpired(): Promise<void> {
    await this.db
      .delete(rateLimits)
      .where(lt(rateLimits.expiresAt, sql`now()`));
  }
}
