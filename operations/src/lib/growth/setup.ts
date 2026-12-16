import { sql } from "drizzle-orm";

// Same additive schema as 0003. Never initialize from a GET or a health probe.
export const setupGrowth = sql`CREATE TABLE IF NOT EXISTS "growth_board" (
  "key" text PRIMARY KEY NOT NULL,
  "revision" integer NOT NULL,
  "payload" jsonb NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
)`;

// Reject missing dependencies rather than letting an owner enter data into a partial install.
export const checkGrowth = sql`select to_regclass('growth_board') is not null as installed,
  to_regclass('campaigns') is not null and to_regclass('proposal_versions') is not null
  and to_regclass('approvals') is not null and to_regclass('audit_events') is not null
  and to_regclass('exceptions') is not null as ready`;
