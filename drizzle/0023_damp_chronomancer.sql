CREATE TABLE "site_fonts" (
	"slot" text PRIMARY KEY NOT NULL,
	"data" "bytea" NOT NULL,
	"format" text NOT NULL,
	"file_name" text NOT NULL,
	"bytes" integer NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_fonts_slot_valid" CHECK ("site_fonts"."slot" in ('display', 'body')),
	CONSTRAINT "site_fonts_format_valid" CHECK ("site_fonts"."format" in ('woff2', 'woff', 'truetype', 'opentype')),
	CONSTRAINT "site_fonts_bytes_range" CHECK ("site_fonts"."bytes" between 1 and 2097152)
);
