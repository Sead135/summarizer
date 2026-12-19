import { Global, Module } from '@nestjs/common';
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { APP_CONFIG, type AppConfig } from '../config/env.schema';
import * as schema from './schema';

export const DRIZZLE = Symbol('DRIZZLE');

export type AppDatabase = ReturnType<typeof createDrizzle>;

function createDrizzle(databaseUrl: string) {
  const sql = neon(databaseUrl);
  return drizzle(sql, { schema });
}

@Global()
@Module({
  providers: [
    {
      provide: DRIZZLE,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => createDrizzle(config.databaseUrl),
    },
  ],
  exports: [DRIZZLE],
})
export class DbModule {}
