import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { largest, measures } from "../../../shared/numbers.ts";

// Calendar dates are "2026-12-24" strings, never a JS Date: a Date is a moment
// in time, so converting it could move a check-in to the day before or after.
const calendarDate = (name: string) => date(name, { mode: "string" });
const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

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
    // Made by the page for each new habit, so sending it twice saves it once
    // (AC1.9). Habits from before this existed have none.
    requestId: uuid("request_id").unique(),
    // Deleting a goal keeps its habits (AC8.7)
    goalId: integer("goal_id").references(() => goals.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    createdAt: createdAt(),
  },
  (t) => [check("habits_name_not_blank", sql`${t.name} ~ '[^[:space:]]'`)],
);

// The row in force on a day is the latest one that starts on or before it, so
// a change never touches the days before it (AC1.8).
export const habitSchedules = pgTable(
  "habit_schedules",
  {
    habitId: integer("habit_id")
      .notNull()
      .references(() => habits.id, { onDelete: "cascade" }),
    startDate: calendarDate("start_date").notNull(),
    weekdays: smallint("weekdays").array().notNull(), // 0 is Sunday, 6 is Saturday
    archived: boolean("archived").notNull().default(false),
  },
  (t) => [
    primaryKey({ columns: [t.habitId, t.startDate] }),
    // Counting how many of the seven days are in the list finds repeated days.
    check(
      "habit_schedules_weekdays_valid",
      sql`cardinality(${t.weekdays}) > 0 and ${t.weekdays} <@ '{0,1,2,3,4,5,6}'::smallint[]
        and cardinality(${t.weekdays}) = ${sql.join(
          [0, 1, 2, 3, 4, 5, 6].map(
            (day) => sql`(${sql.raw(String(day))} = any(${t.weekdays}))::int`,
          ),
          sql` + `,
        )}`,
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

// Three fixed kinds of numbers that are typed in by hand: glasses, steps and
// minutes of focus. A day without a row counts as 0.
export const measure = pgEnum("measure", measures);

/** Refuses anything outside the limits that the server and the page have too. */
const withinLimits = (
  kind: AnyPgColumn,
  value: AnyPgColumn,
  smallest: number,
) =>
  sql`${value} between ${sql.raw(String(smallest))} and case ${kind} ${sql.join(
    measures.map((name) => sql.raw(`when '${name}' then ${largest[name]}`)),
    sql` `,
  )} end`;

export const dailyNumbers = pgTable(
  "daily_numbers",
  {
    measure: measure("measure").notNull(),
    date: calendarDate("date").notNull(),
    amount: integer("amount").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.measure, t.date] }),
    check(
      "daily_numbers_amount_possible",
      withinLimits(t.measure, t.amount, 0),
    ),
  ],
);

// Like a schedule: the row in force on a day is the latest one that starts on
// or before it (AC17.5). A row without a target ends the one before.
export const dailyTargets = pgTable(
  "daily_targets",
  {
    measure: measure("measure").notNull(),
    startDate: calendarDate("start_date").notNull(),
    target: integer("target"),
  },
  (t) => [
    primaryKey({ columns: [t.measure, t.startDate] }),
    check(
      "daily_targets_target_possible",
      withinLimits(t.measure, t.target, 1),
    ),
  ],
);
