import {
  type Measure,
  type NumbersAnswer,
  numbersAnswer,
} from "../../../../shared/numbers";

export async function fetchNumbers(date: string): Promise<NumbersAnswer> {
  const res = await fetch(`/api/numbers/${date}`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`answer ${res.status}`);
  return numbersAnswer.parse(await res.json());
}

/** Says whether the server confirmed it. Repeating it is fine. */
async function put(path: string, body: object): Promise<boolean> {
  try {
    const res = await fetch(`/api/numbers/${path}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    return res.status === 204;
  } catch {
    return false;
  }
}

export const putAmount = (kind: Measure, date: string, amount: number) =>
  put(`${kind}/amounts/${date}`, { amount });

/** From today on. Null for no target. */
export const putTarget = (kind: Measure, target: number | null) =>
  put(`${kind}/target`, { target });
