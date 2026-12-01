ALTER TABLE "users" ADD COLUMN "role_ids" jsonb DEFAULT '[]' NOT NULL;--> statement-breakpoint
UPDATE "users" SET "role_ids" = jsonb_build_array("role_id") WHERE "role_id" IS NOT NULL;
