CREATE TABLE "site_admins" (
	"user_id" text PRIMARY KEY NOT NULL,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "site_fonts" (
	"slot" text PRIMARY KEY NOT NULL,
	"data" "bytea" NOT NULL,
	"format" text NOT NULL,
	"file_name" text NOT NULL,
	"bytes" integer NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_fonts_slot_valid" CHECK ("site_fonts"."slot" in ('display', 'body')),
	CONSTRAINT "site_fonts_format_valid" CHECK ("site_fonts"."format" in ('woff2', 'woff', 'truetype', 'opentype')),
	CONSTRAINT "site_fonts_bytes_range" CHECK ("site_fonts"."bytes" between 1 and 2097152),
	CONSTRAINT "site_fonts_bytes_match" CHECK (octet_length("site_fonts"."data") = "site_fonts"."bytes")
);
--> statement-breakpoint
CREATE TABLE "site_pictures" (
	"slot" text PRIMARY KEY NOT NULL,
	"data" "bytea" NOT NULL,
	"file_name" text NOT NULL,
	"bytes" integer NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_pictures_slot_valid" CHECK ("site_pictures"."slot" in ('pod-settings', 'invite-link', 'add-player', 'sound-on', 'sound-off')),
	CONSTRAINT "site_pictures_bytes_range" CHECK ("site_pictures"."bytes" between 1 and 65536),
	CONSTRAINT "site_pictures_bytes_match" CHECK (octet_length("site_pictures"."data") = "site_pictures"."bytes"),
	CONSTRAINT "site_pictures_size_range" CHECK ("site_pictures"."width" between 1 and 64 and "site_pictures"."height" between 1 and 64)
);
--> statement-breakpoint
CREATE TABLE "site_pixel_icons" (
	"slot" text PRIMARY KEY NOT NULL,
	"cells" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_pixel_icons_cells_array" CHECK (jsonb_typeof("site_pixel_icons"."cells") = 'array')
);
--> statement-breakpoint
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
--> statement-breakpoint
CREATE TABLE "site_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"announcement" text,
	"announcement_id" text,
	"switched_off" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_settings_one_row" CHECK ("site_settings"."id" = 1),
	CONSTRAINT "site_settings_announcement_length" CHECK ("site_settings"."announcement" is null or char_length("site_settings"."announcement") <= 280),
	CONSTRAINT "site_settings_switched_off_object" CHECK (jsonb_typeof("site_settings"."switched_off") = 'object')
);
--> statement-breakpoint
ALTER TABLE "pods" ADD COLUMN "hidden_from_leaderboard" boolean DEFAULT false NOT NULL;