import type {
  MediaKind,
  MediaStorageProviderId,
  StorageAdapterStatus,
} from "@/types/gallery";
import type {
  MediaStorageAdapter,
  PresignedUploadResult,
  UploadInput,
  UploadResult,
} from "../types";

const REQUIRED_ENV = [
  "S3_BUCKET",
  "S3_REGION",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "S3_PUBLIC_BASE_URL",
] as const;

/**
 * Amazon S3 boilerplate storage adapter.
 *
 * To enable direct server uploads or presigned browser PUT uploads:
 * 1. Install `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`.
 * 2. Populate the `S3_*` environment variables in `.env.local`.
 * 3. Uncomment the SDK calls inside `uploadFile`, `createPresignedUpload`, and `deleteObject`.
 */
export class S3StorageAdapter implements MediaStorageAdapter {
  readonly provider: MediaStorageProviderId = "s3";
  readonly label = "Amazon S3";

  private getMissingEnvVars(): string[] {
    return REQUIRED_ENV.filter((key) => !process.env[key]?.trim());
  }

  isConfigured(): boolean {
    return this.getMissingEnvVars().length === 0;
  }

  getStatus(activeProvider: MediaStorageProviderId): StorageAdapterStatus {
    const missing = this.getMissingEnvVars();
    const publicBase = process.env.S3_PUBLIC_BASE_URL?.trim();
    return {
      provider: this.provider,
      label: this.label,
      configured: missing.length === 0,
      active: activeProvider === this.provider,
      missingEnvVars: missing,
      summary:
        "Store original high-resolution wedding photos and MP4 clips in Amazon S3 (optionally behind CloudFront).",
      capabilities: {
        directUpload: true,
        presignedUpload: true,
        videoStreaming: true,
      },
      endpointPreview: publicBase
        ? `${publicBase.replace(/\/$/, "")}/*`
        : "https://<bucket>.s3.<region>.amazonaws.com/*",
    };
  }

  async uploadFile(input: UploadInput): Promise<UploadResult> {
    if (!this.isConfigured()) {
      throw new Error(
        `Amazon S3 is not configured yet. Missing: ${this.getMissingEnvVars().join(", ")}. You can still link existing S3 URLs in the Admin Media Library.`
      );
    }

    const storageKey = `wedding/${Date.now()}-${input.fileName.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
    const baseUrl = process.env.S3_PUBLIC_BASE_URL!.replace(/\/$/, "");
    void baseUrl;
    void storageKey;

    throw new Error(
      "Install @aws-sdk/client-s3 and wire PutObjectCommand in src/lib/storage/adapters/s3.ts to enable live S3 uploads."
    );
  }

  async createPresignedUpload(
    fileName: string,
    mimeType: string
  ): Promise<PresignedUploadResult> {
    if (!this.isConfigured()) {
      throw new Error(
        `Amazon S3 presigned uploads require: ${this.getMissingEnvVars().join(", ")}.`
      );
    }
    void fileName;
    void mimeType;
    throw new Error(
      "Install @aws-sdk/s3-request-presigner and implement getSignedUrl(PutObjectCommand) in src/lib/storage/adapters/s3.ts."
    );
  }

  resolvePlaybackUrl(item: {
    url: string;
    storageKey?: string;
    streamUid?: string;
    kind: MediaKind | "audio";
  }): string {
    if (item.url) return item.url;
    const baseUrl = process.env.S3_PUBLIC_BASE_URL?.trim();
    if (baseUrl && item.storageKey) {
      return `${baseUrl.replace(/\/$/, "")}/${item.storageKey.replace(/^\//, "")}`;
    }
    return "";
  }

  async deleteObject(storageKey?: string): Promise<boolean> {
    if (!this.isConfigured() || !storageKey) return false;
    // Wire DeleteObjectCommand from @aws-sdk/client-s3 here.
    return false;
  }
}
