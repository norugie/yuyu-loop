import { describe, expect, it } from "vitest";
import { loadConfig } from "./config.ts";

const valid = { PORT: "4000", LOG_LEVEL: "info" };

describe("loadConfig", () => {
  it("reads valid settings", () => {
    expect(loadConfig(valid)).toEqual({ PORT: 4000, LOG_LEVEL: "info" });
  });

  it.each(["PORT", "LOG_LEVEL"])(
    "names %s when it is missing or empty",
    (name) => {
      expect(() => loadConfig({ ...valid, [name]: undefined })).toThrow(
        `${name} is missing`,
      );
      expect(() => loadConfig({ ...valid, [name]: "" })).toThrow(
        `${name} is missing`,
      );
    },
  );

  it("names every bad setting at once", () => {
    expect(() => loadConfig({})).toThrow(
      "PORT is missing, LOG_LEVEL is missing",
    );
  });

  it.each([
    ["PORT", "hunter2"],
    ["PORT", "0"],
    ["PORT", "70000"],
    ["PORT", "40.5"],
    ["LOG_LEVEL", "hunter2"],
  ])("rejects a bad %s without showing its value", (name, value) => {
    const load = () => loadConfig({ ...valid, [name]: value });
    expect(load).toThrow(`${name} is not valid`);
    expect(load).not.toThrow(value);
  });
});
