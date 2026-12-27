CREATE TABLE "mail_tally" (
	"day" date NOT NULL,
	"kind" text NOT NULL,
	"sent" integer NOT NULL,
	CONSTRAINT "mail_tally_day_kind_pk" PRIMARY KEY("day","kind")
);
--> statement-breakpoint
CREATE TABLE "mail_outbox" (
	"body" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"doubt_since" timestamp with time zone,
	"id" uuid PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"next_try_at" timestamp with time zone NOT NULL,
	"rank" integer NOT NULL,
	"reason" text,
	"sent_with" text,
	"state" text NOT NULL,
	"tried_at" timestamp with time zone,
	"tries" integer NOT NULL,
	"useful_until" timestamp with time zone
);
