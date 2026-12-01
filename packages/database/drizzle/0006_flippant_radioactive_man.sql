CREATE TABLE "push_subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visitor_hash" varchar(64) NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" varchar(87) NOT NULL,
	"auth" varchar(22) NOT NULL,
	"locale" varchar(16) NOT NULL,
	"next_on" date NOT NULL,
	"lease_at" timestamp with time zone,
	CONSTRAINT "push_subscriptions_endpoint_unique" UNIQUE("endpoint")
);
--> statement-breakpoint
CREATE INDEX "push_subscriptions_visitor_idx" ON "push_subscriptions" USING btree ("visitor_hash");--> statement-breakpoint
CREATE INDEX "push_subscriptions_due_idx" ON "push_subscriptions" USING btree ("next_on","lease_at");