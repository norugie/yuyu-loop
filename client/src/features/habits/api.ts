import {
  type AddedHabit,
  addedHabit,
  type DayAnswer,
  dayAnswer,
  type HabitStatus,
  type MonthAnswer,
  monthAnswer,
  type NewHabit,
} from "../../../../shared/habits";
import type { HabitChange } from "./habit";

// Something other than our server can answer, such as Vite while the server is
// down. So each function accepts only the exact answer it expects.

const send = (path: string, init?: RequestInit) =>
  fetch(path, { ...init, signal: AbortSignal.timeout(5000) });

/** `day` is a date, or "today" for whatever day it is on the server. */
export async function fetchDay(day: string): Promise<DayAnswer> {
  const res = await send(day === "today" ? "/api/today" : `/api/days/${day}`);
  if (!res.ok) throw new Error(`answer ${res.status}`);
  return dayAnswer.parse(await res.json());
}

export async function fetchMonth(
  habitId: number,
  month: string,
): Promise<MonthAnswer> {
  const res = await send(`/api/habits/${habitId}/months/${month}`);
  if (!res.ok) throw new Error(`answer ${res.status}`);
  return monthAnswer.parse(await res.json());
}

const sendJson = (method: string, path: string, body: object) =>
  send(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

export async function saveHabit(habit: NewHabit): Promise<AddedHabit> {
  const res = await sendJson("POST", "/api/habits", habit);
  if (res.status !== 201) throw new Error(`answer ${res.status}`);
  return addedHabit.parse(await res.json());
}

/** Each part has its own request. Repeating them all after a failure is fine. */
export async function saveChange(
  id: number,
  date: string,
  { name, weekdays, archived }: HabitChange,
): Promise<void> {
  const put = async (path: string, body: object) => {
    const res = await sendJson("PUT", `/api/habits/${id}/${path}`, body);
    if (res.status !== 204) throw new Error(`answer ${res.status}`);
  };
  if (name !== undefined) await put("name", { name });
  if (weekdays) await put(`weekdays/${date}`, { weekdays });
  if (archived !== undefined) await put(`archived/${date}`, { archived });
}

export async function saveStatus(
  id: number,
  date: string,
  to: HabitStatus,
): Promise<void> {
  const path = `/api/habits/${id}/check-ins/${date}`;
  const res =
    to === "open"
      ? await send(path, { method: "DELETE" })
      : await sendJson("PUT", path, { status: to });
  if (res.status !== 204) throw new Error(`answer ${res.status}`);
}
