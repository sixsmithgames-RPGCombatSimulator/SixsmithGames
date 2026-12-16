CREATE TABLE IF NOT EXISTS "growth_board" (
	"key" text PRIMARY KEY NOT NULL,
	"revision" integer NOT NULL,
	"payload" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
