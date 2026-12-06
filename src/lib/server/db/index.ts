import { hashPassword } from "./helpers";
import { createPostgresExecutor, initPostgresSchema } from "./postgres";
import { seedData } from "./seed";
import { createSqliteExecutor } from "./sqlite";
import type { DbExecutor } from "./types";

declare global {
  // eslint-disable-next-line no-var
  var __opalDbPromise: Promise<DbExecutor> | undefined;
}

async function initializeDb(): Promise<DbExecutor> {
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (databaseUrl) {
    const { pool, executor } = createPostgresExecutor(databaseUrl);
    const { addedIsFeaturedColumn } = await initPostgresSchema(pool);
    await seedData(executor, hashPassword, {
      seedDefaultFeatured: addedIsFeaturedColumn,
    });
    return executor;
  }

  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_SQLITE_FALLBACK !== "true"
  ) {
    throw new Error(
      "DATABASE_URL is required in production. Set DATABASE_URL to a PostgreSQL connection string (or ALLOW_SQLITE_FALLBACK=true for local builds)."
    );
  }

  if (process.env.NODE_ENV !== "production") {
    console.info(
      "[opal-db] DATABASE_URL not set; using local SQLite dev fallback (data/opal.db)."
    );
  }

  const { executor, addedIsFeaturedColumn } = createSqliteExecutor();
  await seedData(executor, hashPassword, {
    seedDefaultFeatured: addedIsFeaturedColumn,
  });
  return executor;
}

export async function getDb(): Promise<DbExecutor> {
  if (!globalThis.__opalDbPromise) {
    globalThis.__opalDbPromise = initializeDb().catch((err) => {
      globalThis.__opalDbPromise = undefined;
      throw err;
    });
  }
  return globalThis.__opalDbPromise;
}

export * from "./helpers";
export * from "./types";
