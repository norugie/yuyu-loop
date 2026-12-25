import {
  type AddedHabit,
  addedHabit,
  type NewHabit,
  type TodayAnswer,
  todayAnswer,
} from "../../../../shared/habits";
import type { NewStatus } from "./habit";

// Something other than our server can answer, such as Vite while the server is
// down. So each function accepts only the exact answer it expects.

const send = (path: string, init?: RequestInit) =>
  fetch(path, { ...init, signal: AbortSignal.timeout(5000) });

export async function fetchToday(): Promise<TodayAnswer> {
  const res = await send("/api/today");
  if (!res.ok) throw new Error(`answer ${res.status}`);
  return todayAnswer.parse(await res.json());
}

export async function saveHabit(habit: NewHabit): Promise<AddedHabit> {
  const res = await send("/api/habits", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(habit),
  });
  if (res.status !== 201) throw new Error(`answer ${res.status}`);
  return addedHabit.parse(await res.json());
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
