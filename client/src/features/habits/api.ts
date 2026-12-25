import {
  type AddedHabit,
  addedHabit,
  type NewHabit,
  type TodayAnswer,
  todayAnswer,
} from "../../../../shared/habits";
import type { HabitChange, NewStatus } from "./habit";

// Something other than our server can answer, such as Vite while the server is
// down. So each function accepts only the exact answer it expects.

const send = (path: string, init?: RequestInit) =>
  fetch(path, { ...init, signal: AbortSignal.timeout(5000) });

export async function fetchToday(): Promise<TodayAnswer> {
  const res = await send("/api/today");
  if (!res.ok) throw new Error(`answer ${res.status}`);
  return todayAnswer.parse(await res.json());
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
  to: NewStatus,
): Promise<void> {
  const res = await send(`/api/habits/${id}/check-ins/${date}`, {
    method: to === "done" ? "PUT" : "DELETE",
  });
  if (res.status !== 204) throw new Error(`answer ${res.status}`);
}
