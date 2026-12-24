import { describe, expect, it } from "vitest";
import { loadConfig } from "./config.ts";

const DATABASE_URL = "postgres://user:password@localhost:5432/yuyuloop_dev";
const APP_TIMEZONE = "America/Vancouver";
const valid = { APP_TIMEZONE, DATABASE_URL, PORT: "4000", LOG_LEVEL: "info" };

describe("loadConfig", () => {
  it("reads valid settings", () => {
    expect(loadConfig(valid)).toEqual({
      APP_TIMEZONE,
      DATABASE_URL,
      PORT: 4000,
      LOG_LEVEL: "info",
    });
  });

  it.each(["APP_TIMEZONE", "DATABASE_URL", "PORT", "LOG_LEVEL"])(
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
      "APP_TIMEZONE is missing, DATABASE_URL is missing, PORT is missing, LOG_LEVEL is missing",
    );
  });

  it.each([
    ["APP_TIMEZONE", "Europe/Hunter2"],
    ["APP_TIMEZONE", "-08:00"],
    ["APP_TIMEZONE", "EST"],
    ["APP_TIMEZONE", "SystemV/PST8"],
    ["APP_TIMEZONE", "Etc/GMT+8"],
    ["PORT", "hunter2"],
    ["PORT", "0"],
    ["PORT", "70000"],
    ["PORT", "40.5"],
    ["LOG_LEVEL", "hunter2"],
    ["DATABASE_URL", "hunter2"],
    ["DATABASE_URL", "postgres://user:hunter2@localhost:5432"],
    ["DATABASE_URL", "postgres://user:hunter2@localhost:5432/"],
    ["DATABASE_URL", "postgres:///hunter2"],
    ["DATABASE_URL", "postgres://user:hunter2%zz@localhost:5432/yuyuloop_dev"],
    ["DATABASE_URL", "https://user:hunter2@localhost/yuyuloop_dev"],
  ])("rejects a bad %s without showing its value", (name, value) => {
    const load = () => loadConfig({ ...valid, [name]: value });
    expect(load).toThrow(`${name} is not valid`);
    expect(load).not.toThrow(value);
  });
});
