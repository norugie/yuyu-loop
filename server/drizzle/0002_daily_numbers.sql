CREATE TYPE "public"."measure" AS ENUM('water', 'steps', 'focus');--> statement-breakpoint
CREATE TABLE "daily_numbers" (
	"measure" "measure" NOT NULL,
	"date" date NOT NULL,
	"amount" integer NOT NULL,
	CONSTRAINT "daily_numbers_measure_date_pk" PRIMARY KEY("measure","date"),
	CONSTRAINT "daily_numbers_amount_possible" CHECK ("daily_numbers"."amount" between 0 and case "daily_numbers"."measure" when 'water' then 100 when 'steps' then 200000 when 'focus' then 1440 end)
);
--> statement-breakpoint
CREATE TABLE "daily_targets" (
	"measure" "measure" NOT NULL,
	"start_date" date NOT NULL,
	"target" integer,
	CONSTRAINT "daily_targets_measure_start_date_pk" PRIMARY KEY("measure","start_date"),
	CONSTRAINT "daily_targets_target_possible" CHECK ("daily_targets"."target" between 1 and case "daily_targets"."measure" when 'water' then 100 when 'steps' then 200000 when 'focus' then 1440 end)
);
