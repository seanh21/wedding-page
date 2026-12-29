import type {
  MediaKind,
  MediaStorageProviderId,
  StorageAdapterStatus,
} from "@/types/gallery";

export interface UploadInput {
  fileName: string;
  mimeType: string;
  bytes: Buffer;
  kind: MediaKind | "audio";
  maxBytes?: number;
}

export interface UploadResult {
  url: string;
  thumbnailUrl: string;
  storageProvider: MediaStorageProviderId;
  storageKey: string;
  streamUid?: string;
}

export interface PresignedUploadResult {
  uploadUrl: string;
  publicUrl: string;
  storageKey: string;
  method: "PUT" | "POST";
  headers?: Record<string, string>;
}

/**
 * Storage-agnostic adapter interface supporting local disk development,
 * Amazon S3, Cloudflare R2, and Cloudflare Stream.
 */
export interface MediaStorageAdapter {
  readonly provider: MediaStorageProviderId;
  readonly label: string;
  isConfigured(): boolean;
  getStatus(activeProvider: MediaStorageProviderId): StorageAdapterStatus;
  uploadFile(input: UploadInput): Promise<UploadResult>;
  createPresignedUpload?(
    fileName: string,
    mimeType: string
  ): Promise<PresignedUploadResult>;
  resolvePlaybackUrl(item: {
    url: string;
    storageKey?: string;
    streamUid?: string;
    kind: MediaKind | "audio";
  }): string;
  deleteObject(storageKey?: string): Promise<boolean>;
}
