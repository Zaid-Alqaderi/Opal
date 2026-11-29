import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import type {
  StorageAdapter,
  UploadImageInput,
  UploadImageResult,
} from "./types";

declare global {
  // eslint-disable-next-line no-var
  var __opalR2Client: S3Client | undefined;
}

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID?.trim() &&
      process.env.R2_ACCESS_KEY_ID?.trim() &&
      process.env.R2_SECRET_ACCESS_KEY?.trim() &&
      process.env.R2_BUCKET_NAME?.trim() &&
      process.env.R2_PUBLIC_URL?.trim()
  );
}

function getR2Config() {
  return {
    accountId: process.env.R2_ACCOUNT_ID?.trim() || "",
    accessKeyId: process.env.R2_ACCESS_KEY_ID?.trim() || "",
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY?.trim() || "",
    bucket: process.env.R2_BUCKET_NAME?.trim() || "",
    publicUrl: (process.env.R2_PUBLIC_URL?.trim() || "").replace(/\/+$/, ""),
  };
}

function getR2Client(): S3Client {
  const cfg = getR2Config();
  if (!globalThis.__opalR2Client) {
    globalThis.__opalR2Client = new S3Client({
      region: "auto",
      endpoint: `https://${cfg.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
    });
  }
  return globalThis.__opalR2Client;
}

export const r2StorageAdapter: StorageAdapter = {
  id: "r2",
  async uploadImage({
    buffer,
    contentType,
    filename,
  }: UploadImageInput): Promise<UploadImageResult> {
    const cfg = getR2Config();
    if (!isR2Configured()) {
      throw new Error(
        "Cloudflare R2 credentials (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, R2_PUBLIC_URL) are not configured."
      );
    }

    const key = `products/${filename}`;
    const client = getR2Client();

    await client.send(
      new PutObjectCommand({
        Bucket: cfg.bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
        CacheControl: "public, max-age=31536000, immutable",
      })
    );

    return {
      url: `${cfg.publicUrl}/${key}`,
      key,
      provider: "r2",
    };
  },

  async deleteImageByUrl(url: string): Promise<void> {
    const cfg = getR2Config();
    if (!isR2Configured() || !url.startsWith(`${cfg.publicUrl}/`)) {
      return;
    }
    const key = url.slice(cfg.publicUrl.length + 1);
    if (!key) return;

    const client = getR2Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: cfg.bucket,
        Key: key,
      })
    );
  },
};
