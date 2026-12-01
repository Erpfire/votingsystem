CREATE TYPE "public"."suggestion_status" AS ENUM('PENDING', 'APPROVED', 'REJECTED');--> statement-breakpoint
CREATE TABLE "matchup_suggestions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"submitted_by" text NOT NULL,
	"category_id" uuid NOT NULL,
	"first_id" uuid NOT NULL,
	"second_id" uuid NOT NULL,
	"description" text NOT NULL,
	"status" "suggestion_status" DEFAULT 'PENDING' NOT NULL,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"comparison_id" uuid,
	"published_from_suggestion" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "matchup_suggestions_ordered_pair" CHECK ("matchup_suggestions"."first_id" < "matchup_suggestions"."second_id")
);
--> statement-breakpoint
ALTER TABLE "matchup_suggestions" ADD CONSTRAINT "matchup_suggestions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matchup_suggestions" ADD CONSTRAINT "matchup_suggestions_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matchup_suggestions" ADD CONSTRAINT "matchup_suggestions_first_id_contestants_id_fk" FOREIGN KEY ("first_id") REFERENCES "public"."contestants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matchup_suggestions" ADD CONSTRAINT "matchup_suggestions_second_id_contestants_id_fk" FOREIGN KEY ("second_id") REFERENCES "public"."contestants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matchup_suggestions" ADD CONSTRAINT "matchup_suggestions_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matchup_suggestions" ADD CONSTRAINT "matchup_suggestions_comparison_id_comparisons_id_fk" FOREIGN KEY ("comparison_id") REFERENCES "public"."comparisons"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "matchup_suggestions_status_idx" ON "matchup_suggestions" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "matchup_suggestions_user_idx" ON "matchup_suggestions" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "matchup_suggestions_pending_pair_idx" ON "matchup_suggestions" USING btree ("user_id","first_id","second_id") WHERE "matchup_suggestions"."status" = 'PENDING';--> statement-breakpoint
CREATE UNIQUE INDEX "matchup_suggestions_attribution_idx" ON "matchup_suggestions" USING btree ("comparison_id") WHERE "matchup_suggestions"."published_from_suggestion" = true;