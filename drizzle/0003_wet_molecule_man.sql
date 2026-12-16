CREATE TABLE "trophy_awards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pod_id" uuid NOT NULL,
	"trophy_id" text NOT NULL,
	"owner" text NOT NULL,
	"player_id" uuid,
	"owner_key" text NOT NULL,
	"tier" integer NOT NULL,
	"game_id" uuid,
	"first_earned_at" timestamp with time zone DEFAULT now() NOT NULL,
	"earned_at" timestamp with time zone DEFAULT now() NOT NULL,
	"from_archive" boolean DEFAULT false NOT NULL,
	CONSTRAINT "trophy_awards_owner_valid" CHECK ("trophy_awards"."owner" in ('pod', 'player'))
);
--> statement-breakpoint
ALTER TABLE "pods" ADD COLUMN "disabled_trophies" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "pods" ADD COLUMN "trophies_started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "trophy_awards" ADD CONSTRAINT "trophy_awards_pod_id_pods_id_fk" FOREIGN KEY ("pod_id") REFERENCES "public"."pods"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trophy_awards" ADD CONSTRAINT "trophy_awards_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "trophy_awards_pod_trophy_owner_unique" ON "trophy_awards" USING btree ("pod_id","trophy_id","owner_key");--> statement-breakpoint
CREATE INDEX "trophy_awards_pod_id_idx" ON "trophy_awards" USING btree ("pod_id");