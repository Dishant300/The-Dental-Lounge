import { drizzle } from "drizzle-orm/netlify-db";
import * as schema from "./schema";

// Netlify Database configures the connection automatically at runtime,
// so no connection string is needed and nothing is required at build time.
export const db = drizzle({ schema });
