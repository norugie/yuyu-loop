import { z } from "zod";

/** What GET /api/health answers */
export const healthAnswer = z.object({
  status: z.enum(["ok", "database not responding"]),
});
export type HealthAnswer = z.infer<typeof healthAnswer>;
