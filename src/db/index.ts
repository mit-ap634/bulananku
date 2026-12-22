import { drizzle } from "drizzle-orm/d1";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import * as schema from "./schema";

export type AppDb = ReturnType<typeof createDb>;
export type D1Binding = Parameters<typeof drizzle>[0];

/**
 * Create a Drizzle D1 client from a D1Database binding.
 */
export function createDb(d1: D1Binding) {
  return drizzle(d1, { schema });
}

/**
 * Get Drizzle D1 client for the current request context.
 */
export function getDb() {
  const { env } = getCloudflareContext();
  return createDb(env.DB as unknown as D1Binding);
}

export { schema };
