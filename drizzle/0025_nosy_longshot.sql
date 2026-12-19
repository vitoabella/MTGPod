CREATE TABLE "site_seasons" (
	"id" text PRIMARY KEY NOT NULL,
	"number" integer NOT NULL,
	"accent" text NOT NULL,
	"scene" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_seasons_number_unique" UNIQUE("number"),
	CONSTRAINT "site_seasons_id_valid" CHECK ("site_seasons"."id" ~ '^[0-9]{4}-(01|05|09)$'),
	CONSTRAINT "site_seasons_number_positive" CHECK ("site_seasons"."number" >= 1),
	CONSTRAINT "site_seasons_accent_valid" CHECK ("site_seasons"."accent" in ('gold', 'white', 'blue', 'black', 'red', 'green')),
	CONSTRAINT "site_seasons_scene_valid" CHECK ("site_seasons"."scene" in ('void', 'plains', 'island', 'swamp', 'mountain', 'forest', 'city'))
);
