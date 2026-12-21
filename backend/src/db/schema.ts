import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const summaries = pgTable('summaries', {
  cacheKey: text('cache_key').primaryKey(),
  result: jsonb('result').notNull(),
  model: text('model').notNull(),
  promptVersion: text('prompt_version').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const rateLimits = pgTable(
  'rate_limits',
  {
    key: text('key').primaryKey(),
    count: integer('count').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => ({
    expiresAtIdx: index('rate_limits_expires_at_idx').on(table.expiresAt),
  }),
);

export const summarizeJobStatuses = [
  'queued',
  'running',
  'done',
  'failed',
] as const;
export type SummarizeJobStatus = (typeof summarizeJobStatuses)[number];

export const summarizeJobs = pgTable(
  'summarize_jobs',
  {
    id: text('id').primaryKey(),
    cacheKey: text('cache_key').notNull(),
    status: text('status').notNull().$type<SummarizeJobStatus>(),
    result: jsonb('result').$type<Record<string, unknown> | null>(),
    errorCode: text('error_code'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    cacheKeyStatusIdx: index('summarize_jobs_cache_key_status_idx').on(
      table.cacheKey,
      table.status,
    ),
  }),
);
