import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../db/schema";

// Netlify DB exposes NETLIFY_DATABASE_URL; prefer an explicit DATABASE_URL when set.
const url = process.env.DATABASE_URL || process.env.NETLIFY_DATABASE_URL;

// prepare:false — Neon's pooled endpoint runs pgbouncer, which doesn't support prepared statements.
const client = url ? postgres(url, { prepare: false, max: 10 }) : null;

export const hasDatabase = Boolean(client);

export const db = client
  ? drizzle(client, { schema })
  : (new Proxy({} as ReturnType<typeof drizzle<typeof schema>>, {
      get() {
        throw new Error("DATABASE_URL is not configured");
      },
    }) as ReturnType<typeof drizzle<typeof schema>>);
