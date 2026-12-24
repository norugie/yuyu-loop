CREATE TYPE "public"."check_in_status" AS ENUM('done', 'skipped');--> statement-breakpoint
CREATE TYPE "public"."schedule_type" AS ENUM('daily', 'weekdays', 'weekly');--> statement-breakpoint
CREATE TABLE "check_ins" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "check_ins_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"habit_id" integer NOT NULL,
	"date" date NOT NULL,
	"status" "check_in_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "check_ins_habit_id_date_unique" UNIQUE("habit_id","date")
);
--> statement-breakpoint
CREATE TABLE "goals" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "goals_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"title" text NOT NULL,
	"target_number" numeric,
	"unit" text,
	"current_number" numeric DEFAULT 0 NOT NULL,
	"target_date" date,
	"achieved_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goals_title_not_blank" CHECK ("goals"."title" ~ '[^[:space:]]'),
	CONSTRAINT "goals_target_number_above_zero" CHECK ("goals"."target_number" > 0)
);
--> statement-breakpoint
CREATE TABLE "habits" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "habits_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"goal_id" integer,
	"name" text NOT NULL,
	"schedule_type" "schedule_type" NOT NULL,
	"weekdays" smallint[],
	"weekly_target" smallint,
	"start_date" date NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "habits_name_not_blank" CHECK ("habits"."name" ~ '[^[:space:]]'),
	CONSTRAINT "habits_weekdays_fit_schedule" CHECK (case when "habits"."schedule_type" = 'weekdays'
        then "habits"."weekdays" is not null and cardinality("habits"."weekdays") > 0 and "habits"."weekdays" <@ '{0,1,2,3,4,5,6}'::smallint[]
        else "habits"."weekdays" is null end),
	CONSTRAINT "habits_weekly_target_fits_schedule" CHECK (case when "habits"."schedule_type" = 'weekly'
        then "habits"."weekly_target" is not null and "habits"."weekly_target" between 1 and 7
        else "habits"."weekly_target" is null end)
);
--> statement-breakpoint
ALTER TABLE "check_ins" ADD CONSTRAINT "check_ins_habit_id_habits_id_fk" FOREIGN KEY ("habit_id") REFERENCES "public"."habits"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "habits" ADD CONSTRAINT "habits_goal_id_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."goals"("id") ON DELETE set null ON UPDATE no action;