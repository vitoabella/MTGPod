ALTER TABLE "account_settings" ALTER COLUMN "stats_visibility" SET DEFAULT 'everyone';--> statement-breakpoint
ALTER TABLE "account_settings" ADD COLUMN "profile_visibility" text DEFAULT 'everyone' NOT NULL;--> statement-breakpoint
ALTER TABLE "account_settings" ADD COLUMN "show_pods" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "account_settings" ADD CONSTRAINT "account_settings_profile_visibility_valid" CHECK ("account_settings"."profile_visibility" in ('everyone', 'pods'));