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
  "R2_ACCOUNT_ID",
  "R2_BUCKET",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_PUBLIC_BASE_URL",
] as const;

/**
 * Cloudflare R2 boilerplate storage adapter (S3-compatible, zero egress fees).
 *
 * Endpoint format:
 *   `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
 *
 * Install `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner` with `region: "auto"`
 * to enable live uploads and presigned browser PUT uploads.
 */
export class R2StorageAdapter implements MediaStorageAdapter {
  readonly provider: MediaStorageProviderId = "r2";
  readonly label = "Cloudflare R2";

  private getMissingEnvVars(): string[] {
    return REQUIRED_ENV.filter((key) => !process.env[key]?.trim());
  }

  isConfigured(): boolean {
    return this.getMissingEnvVars().length === 0;
  }

  getStatus(activeProvider: MediaStorageProviderId): StorageAdapterStatus {
    const missing = this.getMissingEnvVars();
    const publicBase = process.env.R2_PUBLIC_BASE_URL?.trim();
    return {
      provider: this.provider,
      label: this.label,
      configured: missing.length === 0,
      active: activeProvider === this.provider,
      missingEnvVars: missing,
      summary:
        "Zero-egress S3-compatible object storage ideal for high-traffic wedding galleries and downloadable originals.",
      capabilities: {
        directUpload: true,
        presignedUpload: true,
        videoStreaming: true,
      },
      endpointPreview: publicBase
        ? `${publicBase.replace(/\/$/, "")}/*`
        : "https://media.yourwedding.com/*",
    };
  }

  async uploadFile(input: UploadInput): Promise<UploadResult> {
    if (!this.isConfigured()) {
      throw new Error(
        `Cloudflare R2 is not configured yet. Missing: ${this.getMissingEnvVars().join(", ")}. You can still link R2 public URLs in the Admin Media Library.`
      );
    }
    void input;
    throw new Error(
      "Install @aws-sdk/client-s3 (endpoint: https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com, region: 'auto') in src/lib/storage/adapters/r2.ts to enable live R2 uploads."
    );
  }

  async createPresignedUpload(
    fileName: string,
    mimeType: string
  ): Promise<PresignedUploadResult> {
    if (!this.isConfigured()) {
      throw new Error(
        `Cloudflare R2 presigned uploads require: ${this.getMissingEnvVars().join(", ")}.`
      );
    }
    void fileName;
    void mimeType;
    throw new Error(
      "Install @aws-sdk/s3-request-presigner and configure the R2 endpoint in src/lib/storage/adapters/r2.ts."
    );
  }

  resolvePlaybackUrl(item: {
    url: string;
    storageKey?: string;
    streamUid?: string;
    kind: MediaKind | "audio";
  }): string {
    if (item.url) return item.url;
    const baseUrl = process.env.R2_PUBLIC_BASE_URL?.trim();
    if (baseUrl && item.storageKey) {
      return `${baseUrl.replace(/\/$/, "")}/${item.storageKey.replace(/^\//, "")}`;
    }
    return "";
  }

  async deleteObject(storageKey?: string): Promise<boolean> {
    if (!this.isConfigured() || !storageKey) return false;
    // Wire DeleteObjectCommand against the R2 S3-compatible endpoint here.
    return false;
  }
}
