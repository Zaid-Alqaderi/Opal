import fs from "node:fs/promises";
import path from "node:path";
import type {
  StorageAdapter,
  UploadImageInput,
  UploadImageResult,
} from "./types";

export const localStorageAdapter: StorageAdapter = {
  id: "local",
  async uploadImage({
    buffer,
    filename,
  }: UploadImageInput): Promise<UploadImageResult> {
    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(uploadsDir, { recursive: true });
    await fs.writeFile(path.join(uploadsDir, filename), buffer);

    return {
      url: `/uploads/${filename}`,
      key: `uploads/${filename}`,
      provider: "local",
    };
  },

  async deleteImageByUrl(url: string): Promise<void> {
    if (!url.startsWith("/uploads/")) return;
    const filename = path.basename(url);
    const target = path.join(process.cwd(), "public", "uploads", filename);
    try {
      await fs.unlink(target);
    } catch {
      // ignore if file already removed
    }
  },
};
