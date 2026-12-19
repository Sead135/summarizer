import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/config.module';
import { DbModule } from './db/db.module';
import { HealthController } from './health/health.controller';
import { SummarizeModule } from './summarize/summarize.module';

@Module({
  imports: [AppConfigModule, DbModule, SummarizeModule],
  controllers: [HealthController],
})
export class AppModule {}
