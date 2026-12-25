import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./index.css", import.meta.url), "utf8");

const tokens = new Map(
  [...css.matchAll(/--([\w-]+): light-dark\((#\w{6}), (#\w{6})\);/g)].map(
    ([, name, light, dark]) => [name, { light, dark }],
  ),
);

// WCAG 2 contrast: https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [dark = 0, light = 0] = [luminance(a), luminance(b)].sort(
    (x, y) => x - y,
  );
  return (light + 0.05) / (dark + 0.05);
}

const text: [string, string][] = [
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["primary-foreground", "primary"],
  ["primary-foreground", "primary-hover"],
  ["secondary-foreground", "secondary"],
  ["secondary-foreground", "secondary-hover"],
  ["highlight-foreground", "highlight"],
  ["destructive", "background"],
  ["destructive", "card"],
];
const shapes: [string, string][] = [
  ["input", "background"],
  ["input", "card"],
  ["ring", "background"],
  ["ring", "card"],
  ["dumpling", "dumpling-outline"],
  ["sticker", "input"], // the thin edge around the sticker
  ["primary", "secondary"], // the filled part of a progress bar
];

describe.each(["light", "dark"] as const)("%s mode", (mode) => {
  const color = (name: string) => {
    const value = tokens.get(name)?.[mode];
    if (!value) throw new Error(`index.css has no color --${name}`);
    return value;
  };

  it.each(text)("%s text is readable on %s (4.5:1)", (front, back) => {
    expect(contrast(color(front), color(back))).toBeGreaterThanOrEqual(4.5);
  });

  // Contrast only counts light and dark, so this also holds in grayscale.
  it("AC18.5: a month's colors go evenly from pale to strong", () => {
    const steps = [0, 1, 2, 3, 4].map((step) => color(`month-${step}`));
    const fromCard = steps.map((step) => contrast(step, color("card")));
    expect(fromCard).toEqual(fromCard.toSorted((a, b) => a - b));
    for (const [i, step] of steps.slice(1).entries()) {
      expect(contrast(step, steps[i] ?? "")).toBeGreaterThanOrEqual(1.25);
    }
  });

  it("AC18.1: a day with nothing done isn't mistaken for one to come", () => {
    const [none, toCome] = [color("month-0"), color("month-to-come")];
    expect(contrast(none, color("card"))).toBeGreaterThanOrEqual(1.7);
    expect(contrast(none, toCome)).toBeGreaterThanOrEqual(1.4);
    expect(contrast(toCome, color("card"))).toBeGreaterThanOrEqual(1.1);
  });

  it.each(shapes)("%s stands out from %s (3:1)", (front, back) => {
    expect(contrast(color(front), color(back))).toBeGreaterThanOrEqual(3);
  });
});

it("calculates contrast the way WCAG does", () => {
  expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
  expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
});
