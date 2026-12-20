ALTER TABLE "pods" DROP CONSTRAINT "pods_slug_unique";--> statement-breakpoint
CREATE UNIQUE INDEX "pods_name_unique" ON "pods" USING btree (lower("name"));--> statement-breakpoint
ALTER TABLE "pods" DROP COLUMN "slug";--> statement-breakpoint
ALTER TABLE "pods" ADD CONSTRAINT "pods_name_valid" CHECK ("pods"."name" ~ '^[A-Za-z0-9_-]{1,60}#[A-Za-z0-9_-]{1,20}$');