import {
  type SavedHabit,
  savedHabit,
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

export async function saveHabit(name: string): Promise<SavedHabit> {
  const res = await send("/api/habits", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (res.status !== 201) throw new Error(`answer ${res.status}`);
  return savedHabit.parse(await res.json());
}

/** "outdated" means the page shows a day that is over, or a habit that is gone. */
export async function saveStatus(
  id: number,
  date: string,
  to: NewStatus,
): Promise<"saved" | "outdated"> {
  const res = await send(`/api/habits/${id}/check-ins/${date}`, {
    method: to === "done" ? "PUT" : "DELETE",
  });
  if (res.status === 204) return "saved";
  if (res.status === 404 || res.status === 409) return "outdated";
  throw new Error(`answer ${res.status}`);
}
