import { NextRequest, NextResponse } from "next/server";
import {
  ensureAdminApi,
  isValidPerspective,
  isValidSide,
  isValidUrlOrPath,
} from "@/lib/api-helpers";
import { galleryRepository } from "@/lib/repository";
import { getStorageAdapter } from "@/lib/storage";
import type { MediaItem } from "@/types/gallery";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  const { id } = await context.params;
  const body = (await req.json()) as Partial<MediaItem>;
  const patch: Partial<Omit<MediaItem, "id" | "createdAt">> = {};

  if (typeof body.sectionId === "string" && body.sectionId.trim()) {
    patch.sectionId = body.sectionId.trim();
  }
  if (typeof body.title === "string" && body.title.trim()) {
    patch.title = body.title.trim();
  }
  if (typeof body.caption === "string") patch.caption = body.caption.trim();
  if (typeof body.alt === "string") patch.alt = body.alt.trim();
  if (typeof body.credit === "string") patch.credit = body.credit.trim();
  if (typeof body.visible === "boolean") patch.visible = body.visible;
  if (typeof body.featured === "boolean") patch.featured = body.featured;
  if (isValidSide(body.side)) patch.side = body.side;
  if (isValidPerspective(body.perspective)) patch.perspective = body.perspective;
  if (body.kind === "image" || body.kind === "video") patch.kind = body.kind;
  if (
    body.aspectRatio === "landscape" ||
    body.aspectRatio === "portrait" ||
    body.aspectRatio === "square" ||
    body.aspectRatio === "wide"
  ) {
    patch.aspectRatio = body.aspectRatio;
  }
  if (body.url && isValidUrlOrPath(body.url)) patch.url = body.url.trim();
  if (body.thumbnailUrl && isValidUrlOrPath(body.thumbnailUrl)) {
    patch.thumbnailUrl = body.thumbnailUrl.trim();
  }
  if (typeof body.streamUid === "string") patch.streamUid = body.streamUid.trim();
  if (typeof body.order === "number" && Number.isFinite(body.order)) {
    patch.order = body.order;
  }
  if (
    body.storageProvider === "local" ||
    body.storageProvider === "s3" ||
    body.storageProvider === "r2" ||
    body.storageProvider === "cloudflare-stream" ||
    body.storageProvider === "external"
  ) {
    patch.storageProvider = body.storageProvider;
  }

  const updated = await galleryRepository.updateMedia(id, patch);
  if (!updated) {
    return NextResponse.json({ error: "Media item not found." }, { status: 404 });
  }
  return NextResponse.json(updated);
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  const { id } = await context.params;
  const removed = await galleryRepository.deleteMedia(id);
  if (!removed) {
    return NextResponse.json({ error: "Media item not found." }, { status: 404 });
  }

  // Only attempt physical file deletion for uploaded local files (never seed /media/assets)
  if (removed.storageProvider === "local" && removed.storageKey && removed.url.startsWith("/uploads/")) {
    await getStorageAdapter("local").deleteObject(removed.storageKey);
  }

  return NextResponse.json({ deleted: true, id });
}
