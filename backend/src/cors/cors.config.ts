import type { NestExpressApplication } from '@nestjs/platform-express';
import type { AppConfig } from '../config/env.schema';

export function configureCors(
  nestApp: NestExpressApplication,
  config: AppConfig,
): void {
  nestApp.enableCors({
    origin: [...config.allowedOrigins],
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
  });
}
