ALTER TABLE "pods" ADD COLUMN "deletion_requested_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "pods" ADD COLUMN "deletion_requested_by_user_id" text;