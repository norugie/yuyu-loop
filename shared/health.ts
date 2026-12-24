/** What GET /api/health answers. The server sends it, the browser reads it. */
export type HealthResponse =
  { status: "ok" } | { status: "database not responding" };
