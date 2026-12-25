CREATE TABLE "habit_schedules" (
	"habit_id" integer NOT NULL,
	"start_date" date NOT NULL,
	"weekdays" smallint[] NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	CONSTRAINT "habit_schedules_habit_id_start_date_pk" PRIMARY KEY("habit_id","start_date"),
	CONSTRAINT "habit_schedules_weekdays_valid" CHECK (cardinality("habit_schedules"."weekdays") > 0 and "habit_schedules"."weekdays" <@ '{0,1,2,3,4,5,6}'::smallint[]
        and cardinality("habit_schedules"."weekdays") = (0 = any("habit_schedules"."weekdays"))::int + (1 = any("habit_schedules"."weekdays"))::int + (2 = any("habit_schedules"."weekdays"))::int + (3 = any("habit_schedules"."weekdays"))::int + (4 = any("habit_schedules"."weekdays"))::int + (5 = any("habit_schedules"."weekdays"))::int + (6 = any("habit_schedules"."weekdays"))::int)
);
--> statement-breakpoint
ALTER TABLE "habits" ADD COLUMN "request_id" uuid;--> statement-breakpoint
ALTER TABLE "habit_schedules" ADD CONSTRAINT "habit_schedules_habit_id_habits_id_fk" FOREIGN KEY ("habit_id") REFERENCES "public"."habits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "habits" ADD CONSTRAINT "habits_request_id_unique" UNIQUE("request_id");--> statement-breakpoint
-- Written by hand from here to the drops: carries over the habits that exist.
-- The app never made weekly habits, and they have no equal in the new form.
DO $$ BEGIN
	IF EXISTS (SELECT FROM "habits" WHERE "schedule_type" = 'weekly') THEN
		RAISE EXCEPTION 'Nothing was changed: habits with a weekly target can''t be carried over. Their ids: %',
			(SELECT string_agg("id"::text, ', ' ORDER BY "id") FROM "habits" WHERE "schedule_type" = 'weekly');
	END IF;
END $$;--> statement-breakpoint
-- The first row of each habit. A habit archived by its first day was never due.
INSERT INTO "habit_schedules" ("habit_id", "start_date", "weekdays", "archived")
SELECT "id", "start_date",
	CASE "schedule_type"
		WHEN 'daily' THEN '{0,1,2,3,4,5,6}'::smallint[]
		-- The old table allowed the same day twice
		ELSE (SELECT array_agg(DISTINCT "day" ORDER BY "day") FROM unnest("weekdays") AS "day")
	END,
	coalesce("archived_at"::date <= "start_date", false)
FROM "habits";--> statement-breakpoint
-- A second row for a habit archived later, from that day on.
INSERT INTO "habit_schedules" ("habit_id", "start_date", "weekdays", "archived")
SELECT "habits"."id", "habits"."archived_at"::date, "first"."weekdays", true
FROM "habits" JOIN "habit_schedules" AS "first" ON "first"."habit_id" = "habits"."id"
WHERE "habits"."archived_at"::date > "habits"."start_date";--> statement-breakpoint
ALTER TABLE "habits" DROP CONSTRAINT "habits_weekdays_fit_schedule";--> statement-breakpoint
ALTER TABLE "habits" DROP CONSTRAINT "habits_weekly_target_fits_schedule";--> statement-breakpoint
ALTER TABLE "habits" DROP COLUMN "schedule_type";--> statement-breakpoint
ALTER TABLE "habits" DROP COLUMN "weekdays";--> statement-breakpoint
ALTER TABLE "habits" DROP COLUMN "weekly_target";--> statement-breakpoint
ALTER TABLE "habits" DROP COLUMN "start_date";--> statement-breakpoint
ALTER TABLE "habits" DROP COLUMN "archived_at";--> statement-breakpoint
DROP TYPE "public"."schedule_type";