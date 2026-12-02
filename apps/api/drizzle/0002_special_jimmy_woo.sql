CREATE TYPE "public"."taste_feeling" AS ENUM('want_to_try', 'worth_trip', 'revisit', 'inner_circle', 'not_for_me');--> statement-breakpoint
CREATE TYPE "public"."taste_visibility" AS ENUM('public', 'private');--> statement-breakpoint
ALTER TYPE "public"."report_target" ADD VALUE 'taste_mark';--> statement-breakpoint
CREATE TABLE "taste_marks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"place_id" uuid NOT NULL,
	"feeling" "taste_feeling" NOT NULL,
	"taste_tags" jsonb NOT NULL,
	"memory" varchar(280) DEFAULT '' NOT NULL,
	"visibility" "taste_visibility" DEFAULT 'public' NOT NULL,
	"status" "content_status" DEFAULT 'pending' NOT NULL,
	"moderation_reason" varchar(500),
	"photo_url" varchar(800),
	"photo_storage_key" varchar(500),
	"photo_status" "content_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "taste_marks" ADD CONSTRAINT "taste_marks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "taste_marks" ADD CONSTRAINT "taste_marks_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "taste_marks_user_place_unique" ON "taste_marks" USING btree ("user_id","place_id");--> statement-breakpoint
CREATE INDEX "taste_marks_user_visibility_idx" ON "taste_marks" USING btree ("user_id","visibility","status");--> statement-breakpoint
CREATE INDEX "taste_marks_place_visibility_idx" ON "taste_marks" USING btree ("place_id","visibility","status");