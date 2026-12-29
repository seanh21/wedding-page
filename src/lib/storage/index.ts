import type {
  MediaStorageProviderId,
  StorageAdapterStatus,
} from "@/types/gallery";
import { CloudflareStreamStorageAdapter } from "./adapters/cloudflare-stream";
import { LocalDiskStorageAdapter } from "./adapters/local";
import { R2StorageAdapter } from "./adapters/r2";
import { S3StorageAdapter } from "./adapters/s3";
import type { MediaStorageAdapter } from "./types";

const adapters: Record<
  Exclude<MediaStorageProviderId, "external">,
  MediaStorageAdapter
> = {
  local: new LocalDiskStorageAdapter(),
  s3: new S3StorageAdapter(),
  r2: new R2StorageAdapter(),
  "cloudflare-stream": new CloudflareStreamStorageAdapter(),
};

export function getActiveStorageProviderId(): MediaStorageProviderId {
  const configured = process.env.MEDIA_STORAGE_PROVIDER?.trim().toLowerCase();
  if (
    configured === "local" ||
    configured === "s3" ||
    configured === "r2" ||
    configured === "cloudflare-stream"
  ) {
    return configured;
  }
  return "local";
}

export function getStorageAdapter(
  provider?: MediaStorageProviderId
): MediaStorageAdapter {
  const id = provider ?? getActiveStorageProviderId();
  if (id === "external") return adapters.local;
  return adapters[id] ?? adapters.local;
}

export function getStorageOverview(): {
  activeProvider: MediaStorageProviderId;
  adapters: StorageAdapterStatus[];
} {
  const activeProvider = getActiveStorageProviderId();
  return {
    activeProvider,
    adapters: Object.values(adapters).map((adapter) =>
      adapter.getStatus(activeProvider)
    ),
  };
}

export function resolveCloudflareStreamIframeUrl(streamUid: string): string {
  const adapter = adapters["cloudflare-stream"] as CloudflareStreamStorageAdapter;
  return adapter.buildIframeUrl(streamUid);
}
