export type StorageProvider = "r2" | "local";

export interface UploadImageInput {
  buffer: Buffer;
  contentType: string;
  filename: string;
}

export interface UploadImageResult {
  url: string;
  key: string;
  provider: StorageProvider;
}

export interface StorageAdapter {
  readonly id: StorageProvider;
  uploadImage(input: UploadImageInput): Promise<UploadImageResult>;
  deleteImageByUrl(url: string): Promise<void>;
}
