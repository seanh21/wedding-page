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
  "CLOUDFLARE_ACCOUNT_ID",
  "CLOUDFLARE_STREAM_API_TOKEN",
  "CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN",
] as const;

/**
 * Cloudflare Stream adapter for adaptive-bitrate wedding films & guest video clips.
 *
 * Supports iframe playback URLs, HLS manifests, poster thumbnails, and Cloudflare
 * Direct Creator Upload URLs without bundling heavy video transcoding servers.
 */
export class CloudflareStreamStorageAdapter implements MediaStorageAdapter {
  readonly provider: MediaStorageProviderId = "cloudflare-stream";
  readonly label = "Cloudflare Stream";

  private getMissingEnvVars(): string[] {
    return REQUIRED_ENV.filter((key) => !process.env[key]?.trim());
  }

  private getCustomerHost(): string {
    const raw = process.env.CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN?.trim() ?? "";
    if (!raw) return "https://iframe.videodelivery.net";
    return raw.startsWith("http")
      ? raw.replace(/\/$/, "")
      : `https://${raw.replace(/\/$/, "")}`;
  }

  isConfigured(): boolean {
    return this.getMissingEnvVars().length === 0;
  }

  getStatus(activeProvider: MediaStorageProviderId): StorageAdapterStatus {
    const missing = this.getMissingEnvVars();
    return {
      provider: this.provider,
      label: this.label,
      configured: missing.length === 0,
      active: activeProvider === this.provider,
      missingEnvVars: missing,
      summary:
        "Adaptive HLS/DASH streaming with instant thumbnails and iframe playback for long wedding films and guest video uploads.",
      capabilities: {
        directUpload: false,
        presignedUpload: true,
        videoStreaming: true,
      },
      endpointPreview: `${this.getCustomerHost()}/<stream-uid>/iframe`,
    };
  }

  async createDirectCreatorUpload(): Promise<{
    uploadURL: string;
    uid: string;
  }> {
    if (!this.isConfigured()) {
      throw new Error(
        `Cloudflare Stream is not configured. Missing: ${this.getMissingEnvVars().join(", ")}.`
      );
    }

    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID!.trim();
    const token = process.env.CLOUDFLARE_STREAM_API_TOKEN!.trim();
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/stream/direct_upload`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ maxDurationSeconds: 3600 }),
      }
    );

    if (!res.ok) {
      throw new Error(`Cloudflare Stream API error (${res.status}).`);
    }

    const payload = (await res.json()) as {
      result: { uploadURL: string; uid: string };
    };
    return payload.result;
  }

  async createPresignedUpload(): Promise<PresignedUploadResult> {
    const { uploadURL, uid } = await this.createDirectCreatorUpload();
    return {
      uploadUrl: uploadURL,
      publicUrl: this.buildIframeUrl(uid),
      storageKey: uid,
      method: "POST",
    };
  }

  async uploadFile(input: UploadInput): Promise<UploadResult> {
    if (input.kind !== "video") {
      throw new Error(
        "Cloudflare Stream handles videos only. Pair it with Local Disk, Amazon S3, or Cloudflare R2 for photos and audio tracks."
      );
    }
    const { uploadURL, uid } = await this.createDirectCreatorUpload();
    const form = new FormData();
    form.append(
      "file",
      new Blob([new Uint8Array(input.bytes)], { type: input.mimeType }),
      input.fileName
    );
    const uploadRes = await fetch(uploadURL, { method: "POST", body: form });
    if (!uploadRes.ok) {
      throw new Error(`Cloudflare Stream upload failed (${uploadRes.status}).`);
    }

    return {
      url: this.buildIframeUrl(uid),
      thumbnailUrl: this.buildThumbnailUrl(uid),
      storageProvider: "cloudflare-stream",
      storageKey: uid,
      streamUid: uid,
    };
  }

  buildIframeUrl(uid: string): string {
    return `${this.getCustomerHost()}/${uid}/iframe`;
  }

  buildThumbnailUrl(uid: string): string {
    return `${this.getCustomerHost()}/${uid}/thumbnails/thumbnail.jpg?time=1s`;
  }

  buildHlsUrl(uid: string): string {
    return `${this.getCustomerHost()}/${uid}/manifest/video.m3u8`;
  }

  resolvePlaybackUrl(item: {
    url: string;
    storageKey?: string;
    streamUid?: string;
    kind: MediaKind | "audio";
  }): string {
    if (item.streamUid) return this.buildIframeUrl(item.streamUid);
    if (item.url) return item.url;
    return "";
  }

  async deleteObject(storageKey?: string): Promise<boolean> {
    if (!this.isConfigured() || !storageKey) return false;
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID!.trim();
    const token = process.env.CLOUDFLARE_STREAM_API_TOKEN!.trim();
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/stream/${storageKey}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    return res.ok;
  }
}
