import { localStorageAdapter } from "./local";
import { isR2Configured, r2StorageAdapter } from "./r2";
import type { StorageAdapter } from "./types";

export function getActiveStorageAdapter(): StorageAdapter {
  const mode = process.env.STORAGE_PROVIDER?.trim().toLowerCase();

  if (mode === "local") {
    return localStorageAdapter;
  }

  if (mode === "r2" || isR2Configured()) {
    return r2StorageAdapter;
  }

  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_LOCAL_STORAGE_FALLBACK !== "true"
  ) {
    throw new Error(
      "Cloudflare R2 storage is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, and R2_PUBLIC_URL (or STORAGE_PROVIDER=local)."
    );
  }

  return localStorageAdapter;
}

export * from "./local";
export * from "./r2";
export * from "./types";
