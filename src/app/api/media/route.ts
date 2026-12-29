import { NextRequest, NextResponse } from "next/server";
import {
  ensureAdminApi,
  isValidPerspective,
  isValidSide,
  isValidUrlOrPath,
} from "@/lib/api-helpers";
import { galleryRepository } from "@/lib/repository";
import { resolveCloudflareStreamIframeUrl } from "@/lib/storage";
import type { MediaKind, MediaStorageProviderId } from "@/types/gallery";

export const dynamic = "force-dynamic";

const VALID_PROVIDERS = new Set<MediaStorageProviderId>([
  "local",
  "s3",
  "r2",
  "cloudflare-stream",
  "external",
]);

export async function GET() {
  const denied = await ensureAdminApi();
  if (denied) return denied;
  const data = await galleryRepository.getAll();
  return NextResponse.json(data.media);
}

export async function POST(req: NextRequest) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  const body = (await req.json()) as {
    sectionId?: string;
    kind?: MediaKind;
    title?: string;
    caption?: string;
    alt?: string;
    url?: string;
    thumbnailUrl?: string;
    aspectRatio?: "landscape" | "portrait" | "square" | "wide";
    visible?: boolean;
    side?: string;
    perspective?: string;
    storageProvider?: MediaStorageProviderId;
    storageKey?: string;
    streamUid?: string;
    durationSeconds?: number;
    credit?: string;
    featured?: boolean;
  };

  if (!body.sectionId?.trim() || !body.title?.trim()) {
    return NextResponse.json(
      { error: "sectionId and title are required." },
      { status: 400 }
    );
  }

  const provider: MediaStorageProviderId =
    body.storageProvider && VALID_PROVIDERS.has(body.storageProvider)
      ? body.storageProvider
      : "external";
  const kind: MediaKind = body.kind === "video" ? "video" : "image";

  let resolvedUrl = body.url?.trim() || "";
  if (provider === "cloudflare-stream" && body.streamUid?.trim() && !resolvedUrl) {
    resolvedUrl = resolveCloudflareStreamIframeUrl(body.streamUid.trim());
  }

  if (!isValidUrlOrPath(resolvedUrl)) {
    return NextResponse.json(
      { error: "Provide a valid http(s) URL, relative path, or Cloudflare Stream UID." },
      { status: 400 }
    );
  }

  const resolvedThumb =
    body.thumbnailUrl?.trim() && isValidUrlOrPath(body.thumbnailUrl.trim())
      ? body.thumbnailUrl.trim()
      : kind === "image"
        ? resolvedUrl
        : "/media/images/hero-ceremony-garden.jpg";

  const created = await galleryRepository.createMedia({
    sectionId: body.sectionId.trim(),
    kind,
    title: body.title.trim(),
    caption: body.caption?.trim() || "",
    alt: body.alt?.trim() || body.title.trim(),
    url: resolvedUrl,
    thumbnailUrl: resolvedThumb,
    aspectRatio:
      body.aspectRatio === "portrait" ||
      body.aspectRatio === "square" ||
      body.aspectRatio === "wide"
        ? body.aspectRatio
        : "landscape",
    visible: typeof body.visible === "boolean" ? body.visible : true,
    side: isValidSide(body.side) ? body.side : "both",
    perspective: isValidPerspective(body.perspective) ? body.perspective : "main-event",
    storageProvider: provider,
    storageKey: body.storageKey?.trim() || undefined,
    streamUid: body.streamUid?.trim() || undefined,
    durationSeconds:
      typeof body.durationSeconds === "number" && Number.isFinite(body.durationSeconds)
        ? body.durationSeconds
        : undefined,
    credit: body.credit?.trim() || undefined,
    featured: Boolean(body.featured),
  });

  return NextResponse.json(created, { status: 201 });
}
