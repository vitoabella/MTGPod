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
ALTER TABLE "site_fonts" ADD CONSTRAINT "site_fonts_bytes_match" CHECK (octet_length("site_fonts"."data") = "site_fonts"."bytes");