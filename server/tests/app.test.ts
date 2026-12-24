import { once } from "node:events";
import { type AddressInfo, connect } from "node:net";
import { Router } from "express";
import request from "supertest";
import { expect, it, vi } from "vitest";
import { createApp } from "../src/app.ts";
import { createLogger } from "../src/logging.ts";
import { healthRoutes } from "../src/routes/health.ts";

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

// The real app, plus routes that misbehave on purpose.
function setup() {
  let raw = "";
  const logger = createLogger("trace", {
    write: (line) => {
      raw += line;
    },
  });

  const testRoutes = Router();
  testRoutes.post("/api/test/echo/:name", (_req, res) => {
    res.json({ ok: true });
  });
  testRoutes.get("/api/test/fail", () => {
    throw Object.assign(new Error("secret-internals"), {
      body: "private-body",
    });
  });
  testRoutes.get("/api/test/fail-halfway", (_req, res) => {
    res.write("partial");
    throw new Error("too late");
  });
  testRoutes.get("/api/test/never-answers", () => {});

  return {
    app: createApp(logger, [healthRoutes, testRoutes]),
    rawLogs: () => raw,
    logs: () =>
      raw
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line)),
  };
}

it("answers the health route", async () => {
  const { app } = setup();
  const res = await request(app).get("/api/health");
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ status: "broken on purpose" });
});

it("AC15.1: writes one log line per request with exactly the needed fields", async () => {
  const { app, logs } = setup();
  const res = await request(app)
    .get("/api/health")
    .set("X-Request-Id", "chosen-by-the-client");

  await vi.waitFor(() => expect(logs()).toHaveLength(1));
  expect(logs()[0]).toEqual({
    level: 30,
    time: expect.any(String),
    msg: "request",
    requestId: expect.stringMatching(uuid),
    method: "GET",
    route: "/api/health",
    status: 200,
    durationMs: expect.any(Number),
  });
  expect(res.headers["x-request-id"]).toBe(logs()[0].requestId);
});

it("AC15.1: logs a request once when the client leaves early", async () => {
  const { app, logs } = setup();
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const arrived = once(server, "request");
  const socket = connect((server.address() as AddressInfo).port, "127.0.0.1");
  socket.write(
    "GET /api/test/never-answers HTTP/1.1\r\nHost: localhost\r\n\r\n",
  );
  await arrived;
  socket.destroy();

  await vi.waitFor(() => expect(logs()).toHaveLength(1));
  server.close();
  await once(server, "close");
  expect(logs()).toHaveLength(1);
  expect(logs()[0]).toMatchObject({
    route: "/api/test/never-answers",
    status: 499,
  });
});

it("AC15.2: logs an unexpected error with the id the browser gets, and no internals are sent", async () => {
  const { app, logs, rawLogs } = setup();
  const res = await request(app).get("/api/test/fail");

  expect(res.status).toBe(500);
  expect(res.body).toEqual({
    error: "Something went wrong on the server.",
    requestId: expect.stringMatching(uuid),
  });

  await vi.waitFor(() => expect(logs()).toHaveLength(2));
  const [error, line] = logs();
  expect(error).toMatchObject({
    msg: "unexpected error",
    requestId: res.body.requestId,
    stack: expect.stringContaining("secret-internals"),
  });
  expect(line).toMatchObject({
    requestId: res.body.requestId,
    route: "/api/test/fail",
    status: 500,
  });
  expect(rawLogs()).not.toContain("private-body");
});

it("AC15.2: logs an error that happens after the answer has started", async () => {
  const { app, logs } = setup();
  await expect(request(app).get("/api/test/fail-halfway")).rejects.toThrow();
  await vi.waitFor(() => expect(logs()).toHaveLength(2));
  expect(logs()[0]).toMatchObject({ msg: "unexpected error" });
});

it("AC15.3: keeps the body, URL and query string out of the logs", async () => {
  const { app, logs, rawLogs } = setup();
  await request(app)
    .post("/api/test/echo/private-name?q=private-query")
    .send({ habit: "private-habit" });
  await request(app).get("/private-path?q=private-query").expect(404);

  await vi.waitFor(() => expect(logs()).toHaveLength(2));
  expect(logs().map((line) => line.route)).toEqual([
    "/api/test/echo/:name",
    "unmatched",
  ]);
  expect(rawLogs()).not.toContain("private");
});

it("AC15.3: answers 400 to a request it cannot read, without logging its contents", async () => {
  const { app, logs, rawLogs } = setup();
  const json = await request(app)
    .post("/api/test/echo/x")
    .type("json")
    .send("private-habit {");
  expect(json.status).toBe(400);
  expect(json.body.requestId).toMatch(uuid);
  expect(json.text).not.toContain("private");

  await request(app).post("/api/test/echo/private%ZZ").expect(400);

  await vi.waitFor(() => expect(logs()).toHaveLength(4));
  expect(rawLogs()).not.toContain("private");
});
