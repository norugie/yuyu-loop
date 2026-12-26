import type { Measure } from "../../../../shared/numbers";

export const names: Record<Measure, string> = {
  water: "Water",
  steps: "Steps",
  focus: "Focus",
};

const formatNumber = new Intl.NumberFormat("en-GB").format;

/** Such as "8 glasses", "10,000 steps" or "2 h 30 min" */
export function inWords(kind: Measure, amount: number): string {
  if (kind === "water") return amount === 1 ? "1 glass" : `${amount} glasses`;
  if (kind === "steps") return `${formatNumber(amount)} steps`;
  const [hours, minutes] = [Math.floor(amount / 60), amount % 60];
  if (hours === 0) return `${minutes} min`;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

/** What stands in the fields: hours and minutes for focus, else one number */
export function toFields(kind: Measure, amount: number | null): string[] {
  if (kind !== "focus") return [amount === null ? "" : String(amount)];
  if (amount === null) return ["", ""];
  return [String(Math.floor(amount / 60)), String(amount % 60)];
}

// "8,240" and "8 240" are whole numbers too, but "8.5" and "8,5" aren't.
function toNumber(field: string): number {
  const text = field.trim();
  if (/^\d{1,3}([, ]\d{3})+$/.test(text))
    return Number(text.replace(/\D/g, ""));
  return /^-?\d+$/.test(text) ? Number(text) : Number.NaN;
}

/** The amount in the fields, or NaN if it can't be read exactly */
export function fromFields(kind: Measure, fields: string[]): number {
  if (kind !== "focus") return toNumber(fields[0] ?? "");
  if (fields.every((field) => field.trim() === "")) return Number.NaN;
  // Only hours, or only minutes, is fine.
  const [hours = 0, minutes = 0] = fields.map((field) =>
    field.trim() === "" ? 0 : toNumber(field),
  );
  return hours < 0 || minutes < 0 ? -1 : hours * 60 + minutes;
}
