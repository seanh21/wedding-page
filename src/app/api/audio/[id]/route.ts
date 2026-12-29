import { NextRequest, NextResponse } from "next/server";
import { ensureAdminApi, isValidUrlOrPath } from "@/lib/api-helpers";
import { galleryRepository } from "@/lib/repository";
import { getStorageAdapter } from "@/lib/storage";
import type { AudioTrack, MediaStorageProviderId } from "@/types/gallery";

const VALID_PROVIDERS = new Set<MediaStorageProviderId>([
  "local",
  "s3",
  "r2",
  "external",
]);

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  const { id } = await context.params;
  const body = (await req.json()) as Partial<AudioTrack>;
  const patch: Partial<Omit<AudioTrack, "id" | "createdAt">> = {};

  if (typeof body.title === "string" && body.title.trim()) {
    patch.title = body.title.trim();
  }
  if (typeof body.artist === "string") {
    patch.artist = body.artist.trim() || undefined;
  }
  if (body.url && isValidUrlOrPath(body.url)) {
    patch.url = body.url.trim();
  }
  if (body.storageProvider && VALID_PROVIDERS.has(body.storageProvider)) {
    patch.storageProvider = body.storageProvider;
  }

  const updated = await galleryRepository.updateAudioTrack(id, patch);
  if (!updated) {
    return NextResponse.json({ error: "Audio track not found." }, { status: 404 });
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
  const removed = await galleryRepository.deleteAudioTrack(id);
  if (!removed) {
    return NextResponse.json({ error: "Audio track not found." }, { status: 404 });
  }

  // Only remove physical local files from /uploads/ (never bundled /media/audio/ demos)
  if (
    removed.storageProvider === "local" &&
    removed.storageKey &&
    removed.url.startsWith("/uploads/")
  ) {
    await getStorageAdapter("local").deleteObject(removed.storageKey);
  }

  return NextResponse.json({ deleted: true, id });
}
