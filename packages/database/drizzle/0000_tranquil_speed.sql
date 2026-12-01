CREATE TYPE "public"."batch_status" AS ENUM('PENDING', 'ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."comment_status" AS ENUM('VISIBLE', 'PENDING_REVIEW', 'HIDDEN', 'DELETED');--> statement-breakpoint
CREATE TYPE "public"."outbox_status" AS ENUM('PENDING', 'PUBLISHED', 'FAILED');--> statement-breakpoint
CREATE TYPE "public"."prize_payout_status" AS ENUM('UNCLAIMED', 'CONTACTED', 'PAID', 'FORFEITED');--> statement-breakpoint
CREATE TYPE "public"."publish_status" AS ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED');--> statement-breakpoint
CREATE TYPE "public"."release_event_status" AS ENUM('PENDING', 'PROCESSED', 'CANCELLED', 'FAILED');--> statement-breakpoint
CREATE TYPE "public"."schedule_type" AS ENUM('UNIFORM', 'RANDOMIZED', 'CUSTOM');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('SUPER_ADMIN', 'ADMIN', 'MODERATOR', 'EDITOR', 'USER');--> statement-breakpoint
CREATE TYPE "public"."user_status" AS ENUM('ACTIVE', 'SUSPENDED');--> statement-breakpoint
CREATE TYPE "public"."voting_policy" AS ENUM('ONE_PER_SESSION', 'ONE_PER_ACCOUNT', 'ONE_PER_INTERVAL', 'RATE_LIMITED', 'CAPTCHA_GUEST');--> statement-breakpoint
CREATE TYPE "public"."voting_status" AS ENUM('OPEN', 'PAUSED', 'CLOSED', 'SCHEDULED');--> statement-breakpoint
CREATE TABLE "admin_audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"admin_id" uuid NOT NULL,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"old_value" jsonb,
	"new_value" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"parent_id" uuid,
	"status" "publish_status" DEFAULT 'DRAFT' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "category_translations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category_id" uuid NOT NULL,
	"language_id" uuid NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"seo_title" text,
	"seo_description" text,
	CONSTRAINT "category_translations_category_id_language_id_unique" UNIQUE("category_id","language_id"),
	CONSTRAINT "category_translations_language_id_slug_unique" UNIQUE("language_id","slug")
);
--> statement-breakpoint
CREATE TABLE "comment_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comment_id" uuid NOT NULL,
	"reported_by" uuid,
	"reason" text NOT NULL,
	"resolved" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "comments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comparison_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"contestant_id" uuid,
	"body" text NOT NULL,
	"status" "comment_status" DEFAULT 'VISIBLE' NOT NULL,
	"moderated_by" uuid,
	"moderation_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "comparison_contestants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comparison_id" uuid NOT NULL,
	"contestant_id" uuid NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "comparison_contestants_comparison_id_contestant_id_unique" UNIQUE("comparison_id","contestant_id")
);
--> statement-breakpoint
CREATE TABLE "comparison_page_views" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"comparison_id" uuid NOT NULL,
	"language_id" uuid NOT NULL,
	"view_date" date NOT NULL,
	"view_count" bigint DEFAULT 0 NOT NULL,
	CONSTRAINT "comparison_page_views_comparison_id_language_id_view_date_unique" UNIQUE("comparison_id","language_id","view_date")
);
--> statement-breakpoint
CREATE TABLE "comparison_translations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comparison_id" uuid NOT NULL,
	"language_id" uuid NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"description" text NOT NULL,
	"seo_title" text,
	"seo_description" text,
	"is_manually_edited" boolean DEFAULT true NOT NULL,
	CONSTRAINT "comparison_translations_comparison_id_language_id_unique" UNIQUE("comparison_id","language_id"),
	CONSTRAINT "comparison_translations_language_id_slug_unique" UNIQUE("language_id","slug")
);
--> statement-breakpoint
CREATE TABLE "comparisons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category_id" uuid NOT NULL,
	"status" "publish_status" DEFAULT 'DRAFT' NOT NULL,
	"voting_status" "voting_status" DEFAULT 'OPEN' NOT NULL,
	"voting_policy" "voting_policy" DEFAULT 'ONE_PER_SESSION' NOT NULL,
	"voting_policy_config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"is_featured" boolean DEFAULT false NOT NULL,
	"voting_starts_at" timestamp with time zone DEFAULT now() NOT NULL,
	"voting_ends_at" timestamp with time zone NOT NULL,
	"prize_pool_enabled" boolean DEFAULT true NOT NULL,
	"winner_contestant_id" uuid,
	"closed_processed_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contestant_translations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contestant_id" uuid NOT NULL,
	"language_id" uuid NOT NULL,
	"name" text NOT NULL,
	"introduction" text NOT NULL,
	"description" text NOT NULL,
	"sections" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"specifications" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"seo_title" text,
	"seo_description" text,
	"is_manually_edited" boolean DEFAULT true NOT NULL,
	CONSTRAINT "contestant_translations_contestant_id_language_id_unique" UNIQUE("contestant_id","language_id")
);
--> statement-breakpoint
CREATE TABLE "contestants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"image_url" text,
	"image_key" text,
	"accent_color" varchar(16),
	"stats" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" "publish_status" DEFAULT 'PUBLISHED' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_verification_tokens" (
	"digest" varchar(64) PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "indian_states" (
	"code" varchar(8) PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"type" varchar(16) NOT NULL,
	"is_selectable_by_voter" boolean DEFAULT true NOT NULL,
	CONSTRAINT "indian_states_type_check" CHECK ("indian_states"."type" IN ('STATE', 'UT', 'OTHER')),
	CONSTRAINT "indian_states_unspec_check" CHECK ("indian_states"."code" <> 'UNSPEC' OR NOT "indian_states"."is_selectable_by_voter")
);
--> statement-breakpoint
CREATE TABLE "languages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(16) NOT NULL,
	"name" text NOT NULL,
	"native_name" text NOT NULL,
	"direction" varchar(3) DEFAULT 'ltr' NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"is_fallback" boolean DEFAULT false NOT NULL,
	"is_enabled" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "languages_code_unique" UNIQUE("code"),
	CONSTRAINT "languages_direction_check" CHECK ("languages"."direction" IN ('ltr', 'rtl'))
);
--> statement-breakpoint
CREATE TABLE "matchup_prize_winners" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comparison_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"rank" integer NOT NULL,
	"prize_amount_inr" integer NOT NULL,
	"claim_code" varchar(32) NOT NULL,
	"payout_status" "prize_payout_status" DEFAULT 'UNCLAIMED' NOT NULL,
	"admin_notes" text,
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "matchup_prize_winners_claim_code_unique" UNIQUE("claim_code"),
	CONSTRAINT "matchup_prize_winners_comparison_id_user_id_unique" UNIQUE("comparison_id","user_id"),
	CONSTRAINT "matchup_prize_winners_comparison_id_rank_unique" UNIQUE("comparison_id","rank")
);
--> statement-breakpoint
CREATE TABLE "outbox_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"event_type" text NOT NULL,
	"comparison_id" uuid NOT NULL,
	"payload" jsonb NOT NULL,
	"status" "outbox_status" DEFAULT 'PENDING' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "reconciliation_alerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comparison_id" uuid NOT NULL,
	"contestant_id" uuid NOT NULL,
	"expected_online" bigint NOT NULL,
	"actual_online" bigint NOT NULL,
	"expected_offline" bigint NOT NULL,
	"actual_offline" bigint NOT NULL,
	"resolved" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "state_vote_aggregates" (
	"comparison_id" uuid NOT NULL,
	"contestant_id" uuid NOT NULL,
	"state_code" varchar(8) NOT NULL,
	"total_votes" bigint DEFAULT 0 NOT NULL,
	CONSTRAINT "state_vote_aggregates_comparison_id_contestant_id_state_code_pk" PRIMARY KEY("comparison_id","contestant_id","state_code")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"email_verified_at" timestamp with time zone,
	"name" text NOT NULL,
	"password_hash" text,
	"external_auth_provider" text,
	"external_auth_id" text,
	"default_state_code" varchar(8),
	"email_opt_in" boolean DEFAULT true NOT NULL,
	"role" "user_role" DEFAULT 'USER' NOT NULL,
	"status" "user_status" DEFAULT 'ACTIVE' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_canonical_email_check" CHECK ("users"."email" = lower(btrim("users"."email")))
);
--> statement-breakpoint
CREATE TABLE "vote_aggregates" (
	"comparison_id" uuid NOT NULL,
	"contestant_id" uuid NOT NULL,
	"online_votes" bigint DEFAULT 0 NOT NULL,
	"published_offline_votes" bigint DEFAULT 0 NOT NULL,
	"total_votes" bigint DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vote_aggregates_comparison_id_contestant_id_pk" PRIMARY KEY("comparison_id","contestant_id"),
	CONSTRAINT "vote_aggregates_total_check" CHECK ("vote_aggregates"."total_votes" = "vote_aggregates"."online_votes" + "vote_aggregates"."published_offline_votes")
);
--> statement-breakpoint
CREATE TABLE "vote_batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comparison_id" uuid NOT NULL,
	"contestant_id" uuid NOT NULL,
	"state_code" varchar(8) DEFAULT 'UNSPEC' NOT NULL,
	"total_votes" integer NOT NULL,
	"published_votes" integer DEFAULT 0 NOT NULL,
	"status" "batch_status" DEFAULT 'PENDING' NOT NULL,
	"schedule_type" "schedule_type" NOT NULL,
	"schedule_config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"start_at" timestamp with time zone NOT NULL,
	"end_at" timestamp with time zone NOT NULL,
	"notes" text,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vote_batches_total_check" CHECK ("vote_batches"."total_votes" > 0),
	CONSTRAINT "vote_batches_published_check" CHECK ("vote_batches"."published_votes" BETWEEN 0 AND "vote_batches"."total_votes")
);
--> statement-breakpoint
CREATE TABLE "vote_release_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"batch_id" uuid NOT NULL,
	"sequence_number" integer NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"vote_increment" integer NOT NULL,
	"status" "release_event_status" DEFAULT 'PENDING' NOT NULL,
	"unique_job_key" varchar(160) NOT NULL,
	"processed_at" timestamp with time zone,
	"error_message" text,
	CONSTRAINT "vote_release_events_unique_job_key_unique" UNIQUE("unique_job_key"),
	CONSTRAINT "vote_release_events_batch_id_sequence_number_unique" UNIQUE("batch_id","sequence_number"),
	CONSTRAINT "vote_release_events_increment_check" CHECK ("vote_release_events"."vote_increment" > 0)
);
--> statement-breakpoint
CREATE TABLE "votes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comparison_id" uuid NOT NULL,
	"contestant_id" uuid NOT NULL,
	"state_code" varchar(8) NOT NULL,
	"user_id" uuid,
	"voter_token_hash" varchar(128),
	"idempotency_key" varchar(128) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "votes_idempotency_key_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "votes_selectable_state_check" CHECK ("votes"."state_code" <> 'UNSPEC')
);
--> statement-breakpoint
ALTER TABLE "admin_audit_logs" ADD CONSTRAINT "admin_audit_logs_admin_id_users_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "category_translations" ADD CONSTRAINT "category_translations_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "category_translations" ADD CONSTRAINT "category_translations_language_id_languages_id_fk" FOREIGN KEY ("language_id") REFERENCES "public"."languages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comment_reports" ADD CONSTRAINT "comment_reports_comment_id_comments_id_fk" FOREIGN KEY ("comment_id") REFERENCES "public"."comments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comment_reports" ADD CONSTRAINT "comment_reports_reported_by_users_id_fk" FOREIGN KEY ("reported_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_comparison_id_comparisons_id_fk" FOREIGN KEY ("comparison_id") REFERENCES "public"."comparisons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_contestant_id_contestants_id_fk" FOREIGN KEY ("contestant_id") REFERENCES "public"."contestants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_moderated_by_users_id_fk" FOREIGN KEY ("moderated_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comparison_contestants" ADD CONSTRAINT "comparison_contestants_comparison_id_comparisons_id_fk" FOREIGN KEY ("comparison_id") REFERENCES "public"."comparisons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comparison_contestants" ADD CONSTRAINT "comparison_contestants_contestant_id_contestants_id_fk" FOREIGN KEY ("contestant_id") REFERENCES "public"."contestants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comparison_page_views" ADD CONSTRAINT "comparison_page_views_comparison_id_comparisons_id_fk" FOREIGN KEY ("comparison_id") REFERENCES "public"."comparisons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comparison_page_views" ADD CONSTRAINT "comparison_page_views_language_id_languages_id_fk" FOREIGN KEY ("language_id") REFERENCES "public"."languages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comparison_translations" ADD CONSTRAINT "comparison_translations_comparison_id_comparisons_id_fk" FOREIGN KEY ("comparison_id") REFERENCES "public"."comparisons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comparison_translations" ADD CONSTRAINT "comparison_translations_language_id_languages_id_fk" FOREIGN KEY ("language_id") REFERENCES "public"."languages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comparisons" ADD CONSTRAINT "comparisons_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comparisons" ADD CONSTRAINT "comparisons_winner_contestant_id_contestants_id_fk" FOREIGN KEY ("winner_contestant_id") REFERENCES "public"."contestants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comparisons" ADD CONSTRAINT "comparisons_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contestant_translations" ADD CONSTRAINT "contestant_translations_contestant_id_contestants_id_fk" FOREIGN KEY ("contestant_id") REFERENCES "public"."contestants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contestant_translations" ADD CONSTRAINT "contestant_translations_language_id_languages_id_fk" FOREIGN KEY ("language_id") REFERENCES "public"."languages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matchup_prize_winners" ADD CONSTRAINT "matchup_prize_winners_comparison_id_comparisons_id_fk" FOREIGN KEY ("comparison_id") REFERENCES "public"."comparisons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matchup_prize_winners" ADD CONSTRAINT "matchup_prize_winners_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outbox_events" ADD CONSTRAINT "outbox_events_comparison_id_comparisons_id_fk" FOREIGN KEY ("comparison_id") REFERENCES "public"."comparisons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reconciliation_alerts" ADD CONSTRAINT "reconciliation_alerts_comparison_id_comparisons_id_fk" FOREIGN KEY ("comparison_id") REFERENCES "public"."comparisons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reconciliation_alerts" ADD CONSTRAINT "reconciliation_alerts_contestant_id_contestants_id_fk" FOREIGN KEY ("contestant_id") REFERENCES "public"."contestants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "state_vote_aggregates" ADD CONSTRAINT "state_vote_aggregates_comparison_id_comparisons_id_fk" FOREIGN KEY ("comparison_id") REFERENCES "public"."comparisons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "state_vote_aggregates" ADD CONSTRAINT "state_vote_aggregates_contestant_id_contestants_id_fk" FOREIGN KEY ("contestant_id") REFERENCES "public"."contestants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "state_vote_aggregates" ADD CONSTRAINT "state_vote_aggregates_state_code_indian_states_code_fk" FOREIGN KEY ("state_code") REFERENCES "public"."indian_states"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_default_state_code_indian_states_code_fk" FOREIGN KEY ("default_state_code") REFERENCES "public"."indian_states"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vote_aggregates" ADD CONSTRAINT "vote_aggregates_comparison_id_comparisons_id_fk" FOREIGN KEY ("comparison_id") REFERENCES "public"."comparisons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vote_aggregates" ADD CONSTRAINT "vote_aggregates_contestant_id_contestants_id_fk" FOREIGN KEY ("contestant_id") REFERENCES "public"."contestants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vote_batches" ADD CONSTRAINT "vote_batches_comparison_id_comparisons_id_fk" FOREIGN KEY ("comparison_id") REFERENCES "public"."comparisons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vote_batches" ADD CONSTRAINT "vote_batches_contestant_id_contestants_id_fk" FOREIGN KEY ("contestant_id") REFERENCES "public"."contestants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vote_batches" ADD CONSTRAINT "vote_batches_state_code_indian_states_code_fk" FOREIGN KEY ("state_code") REFERENCES "public"."indian_states"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vote_batches" ADD CONSTRAINT "vote_batches_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vote_release_events" ADD CONSTRAINT "vote_release_events_batch_id_vote_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."vote_batches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_comparison_id_comparisons_id_fk" FOREIGN KEY ("comparison_id") REFERENCES "public"."comparisons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_contestant_id_contestants_id_fk" FOREIGN KEY ("contestant_id") REFERENCES "public"."contestants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_state_code_indian_states_code_fk" FOREIGN KEY ("state_code") REFERENCES "public"."indian_states"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_comparison_contestant_fk" FOREIGN KEY ("comparison_id","contestant_id") REFERENCES "public"."comparison_contestants"("comparison_id","contestant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "email_verification_tokens_email_idx" ON "email_verification_tokens" USING btree ("email");--> statement-breakpoint
CREATE INDEX "email_verification_tokens_expiry_idx" ON "email_verification_tokens" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "languages_one_default" ON "languages" USING btree ("is_default") WHERE "languages"."is_default" = true;--> statement-breakpoint
CREATE UNIQUE INDEX "languages_one_fallback" ON "languages" USING btree ("is_fallback") WHERE "languages"."is_fallback" = true;--> statement-breakpoint
CREATE INDEX "outbox_events_pending_idx" ON "outbox_events" USING btree ("id") WHERE "outbox_events"."status" = 'PENDING';--> statement-breakpoint
CREATE INDEX "vote_release_events_pending_idx" ON "vote_release_events" USING btree ("scheduled_at") WHERE "vote_release_events"."status" = 'PENDING';--> statement-breakpoint
CREATE INDEX "votes_contestant_idx" ON "votes" USING btree ("comparison_id","contestant_id");--> statement-breakpoint
CREATE INDEX "votes_state_idx" ON "votes" USING btree ("comparison_id","state_code","contestant_id");--> statement-breakpoint
CREATE INDEX "votes_user_idx" ON "votes" USING btree ("comparison_id","user_id","created_at");--> statement-breakpoint
CREATE INDEX "votes_visitor_idx" ON "votes" USING btree ("comparison_id","voter_token_hash","created_at");