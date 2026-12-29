import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type {
  MediaKind,
  MediaStorageProviderId,
  StorageAdapterStatus,
} from "@/types/gallery";
import type { MediaStorageAdapter, UploadInput, UploadResult } from "../types";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");
const MAX_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/x-m4a",
  "audio/ogg",
  "audio/wav",
  "audio/x-wav",
  "audio/aac",
  "audio/webm",
  "audio/flac",
]);

function sanitizeFileName(name: string): string {
  const ext = path.extname(name).toLowerCase().replace(/[^a-z0-9.]/g, "");
  const base = path
    .basename(name, path.extname(name))
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const safeBase = base || "media";
  const safeExt = ext && ext.length <= 6 ? ext : ".bin";
  return `${Date.now()}-${randomUUID().slice(0, 8)}-${safeBase}${safeExt}`;
}

export class LocalDiskStorageAdapter implements MediaStorageAdapter {
  readonly provider: MediaStorageProviderId = "local";
  readonly label = "Local Disk Storage";

  isConfigured(): boolean {
    return true;
  }

  getStatus(activeProvider: MediaStorageProviderId): StorageAdapterStatus {
    return {
      provider: this.provider,
      label: this.label,
      configured: true,
      active: activeProvider === this.provider,
      missingEnvVars: [],
      summary:
        "Writes uploaded files to public/uploads/ for local development and single-server testing.",
      capabilities: {
        directUpload: true,
        presignedUpload: false,
        videoStreaming: true,
      },
      endpointPreview: "/uploads/*",
    };
  }

  async uploadFile(input: UploadInput): Promise<UploadResult> {
    if (!ALLOWED_MIME_TYPES.has(input.mimeType)) {
      throw new Error(
        `Unsupported file type (${input.mimeType}). Upload JPG, PNG, WebP, AVIF, GIF, MP4, WebM, MOV, MP3, M4A, OGG, WAV, AAC, or FLAC.`
      );
    }
    const limit = input.maxBytes ?? MAX_UPLOAD_BYTES;
    if (input.bytes.byteLength > limit) {
      const limitMb = Number((limit / (1024 * 1024)).toFixed(1));
      throw new Error(`File exceeds the ${limitMb} MB upload limit.`);
    }

    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    const fileName = sanitizeFileName(input.fileName);
    const resolvedPath = path.resolve(UPLOAD_DIR, fileName);
    if (!resolvedPath.startsWith(path.resolve(UPLOAD_DIR))) {
      throw new Error("Invalid upload target path.");
    }

    await fs.writeFile(resolvedPath, input.bytes);
    const publicUrl = `/uploads/${fileName}`;

    return {
      url: publicUrl,
      thumbnailUrl:
        input.kind === "image"
          ? publicUrl
          : input.kind === "audio"
            ? ""
            : "/media/images/hero-ceremony-garden.jpg",
      storageProvider: "local",
      storageKey: fileName,
    };
  }

  resolvePlaybackUrl(item: {
    url: string;
    storageKey?: string;
    streamUid?: string;
    kind: MediaKind | "audio";
  }): string {
    if (item.url) return item.url;
    if (item.storageKey) return `/uploads/${item.storageKey}`;
    return "";
  }

  async deleteObject(storageKey?: string): Promise<boolean> {
    if (!storageKey) return false;
    const base = path.basename(storageKey);
    const target = path.resolve(UPLOAD_DIR, base);
    if (!target.startsWith(path.resolve(UPLOAD_DIR))) return false;
    try {
      await fs.unlink(target);
      return true;
    } catch {
      return false;
    }
  }
}
