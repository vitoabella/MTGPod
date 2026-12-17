CREATE TABLE "account_settings" (
	"user_id" text PRIMARY KEY NOT NULL,
	"stats_visibility" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "account_settings_stats_visibility_valid" CHECK ("account_settings"."stats_visibility" in ('everyone', 'pods', 'private'))
);
