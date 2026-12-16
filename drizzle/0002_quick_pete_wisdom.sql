CREATE TABLE "pod_members" (
	"pod_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"role" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pod_members_pkey" PRIMARY KEY("pod_id","user_id"),
	CONSTRAINT "pod_members_role_valid" CHECK ("pod_members"."role" in ('owner', 'recorder', 'member'))
);
--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "turn_count" integer;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "account_id" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "claimed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "claim_token_hash" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "claim_token_created_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "pod_members" ADD CONSTRAINT "pod_members_pod_id_pods_id_fk" FOREIGN KEY ("pod_id") REFERENCES "public"."pods"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pod_members_user_id_idx" ON "pod_members" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "players_account_id_idx" ON "players" USING btree ("account_id");--> statement-breakpoint
ALTER TABLE "games" ADD CONSTRAINT "games_turn_count_range" CHECK ("games"."turn_count" is null or ("games"."turn_count" between 1 and 99));