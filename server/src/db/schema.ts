import { sql } from "drizzle-orm";
import {
  check,
  date,
  integer,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

// Calendar dates are "2026-12-24" strings, never a JS Date: a Date is a moment
// in time, so converting it could move a check-in to the day before or after.
const calendarDate = (name: string) => date(name, { mode: "string" });
const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const scheduleType = pgEnum("schedule_type", [
  "daily",
  "weekdays",
  "weekly",
]);
export const checkInStatus = pgEnum("check_in_status", ["done", "skipped"]);

export const goals = pgTable(
  "goals",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    title: text("title").notNull(),
    // numeric keeps decimals exact, such as 2.5 km
    targetNumber: numeric("target_number", { mode: "number" }),
    unit: text("unit"),
    currentNumber: numeric("current_number", { mode: "number" })
      .notNull()
      .default(0),
    targetDate: calendarDate("target_date"),
    achievedOn: calendarDate("achieved_on"),
    createdAt: createdAt(),
  },
  (t) => [
    check("goals_title_not_blank", sql`${t.title} ~ '[^[:space:]]'`),
    check("goals_target_number_above_zero", sql`${t.targetNumber} > 0`),
  ],
);

export const habits = pgTable(
  "habits",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    // Deleting a goal keeps its habits (AC8.7)
    goalId: integer("goal_id").references(() => goals.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    scheduleType: scheduleType("schedule_type").notNull(),
    weekdays: smallint("weekdays").array(), // 0 is Sunday, 6 is Saturday
    weeklyTarget: smallint("weekly_target"),
    startDate: calendarDate("start_date").notNull(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    check("habits_name_not_blank", sql`${t.name} ~ '[^[:space:]]'`),
    // A check passes when its result is null, so each one tests for null first.
    check(
      "habits_weekdays_fit_schedule",
      sql`case when ${t.scheduleType} = 'weekdays'
        then ${t.weekdays} is not null and cardinality(${t.weekdays}) > 0 and ${t.weekdays} <@ '{0,1,2,3,4,5,6}'::smallint[]
        else ${t.weekdays} is null end`,
    ),
    check(
      "habits_weekly_target_fits_schedule",
      sql`case when ${t.scheduleType} = 'weekly'
        then ${t.weeklyTarget} is not null and ${t.weeklyTarget} between 1 and 7
        else ${t.weeklyTarget} is null end`,
    ),
  ],
);

export const checkIns = pgTable(
  "check_ins",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    // Habits with history are archived, not deleted
    habitId: integer("habit_id")
      .notNull()
      .references(() => habits.id, { onDelete: "restrict" }),
    date: calendarDate("date").notNull(),
    status: checkInStatus("status").notNull(),
    createdAt: createdAt(),
  },
  // One check-in per habit per day (AC2.5)
  (t) => [unique("check_ins_habit_id_date_unique").on(t.habitId, t.date)],
);
