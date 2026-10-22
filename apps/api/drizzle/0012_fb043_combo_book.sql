-- FB-043 Phase 7: the Combo Book — discovered combos + seen pairings per player,
-- and per-run progress toward multi-roll combo signatures (the Fall Guy).
-- Also applied idempotently at API startup (server.ts).
ALTER TABLE "runs" ADD COLUMN IF NOT EXISTS "combo_progress" jsonb;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "discovered_combos" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "seen_pairings" text[] DEFAULT '{}'::text[] NOT NULL;
