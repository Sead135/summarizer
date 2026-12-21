CREATE TABLE "summarize_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"cache_key" text NOT NULL,
	"status" text NOT NULL,
	"result" jsonb,
	"error_code" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "summarize_jobs_cache_key_status_idx" ON "summarize_jobs" USING btree ("cache_key","status");