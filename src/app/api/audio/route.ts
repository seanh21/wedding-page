import { NextRequest, NextResponse } from "next/server";
import { ensureAdminApi, isValidUrlOrPath } from "@/lib/api-helpers";
import { galleryRepository } from "@/lib/repository";
import type { MediaStorageProviderId } from "@/types/gallery";

export const dynamic = "force-dynamic";

const VALID_PROVIDERS = new Set<MediaStorageProviderId>([
  "local",
  "s3",
  "r2",
  "external",
]);

export async function GET() {
  const denied = await ensureAdminApi();
  if (denied) return denied;
  const data = await galleryRepository.getAll();
  return NextResponse.json({
    audioSettings: data.audioSettings,
    audioTracks: data.audioTracks,
  });
}

export async function POST(req: NextRequest) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  const body = (await req.json()) as {
    title?: string;
    artist?: string;
    url?: string;
    storageProvider?: MediaStorageProviderId;
    storageKey?: string;
    durationSeconds?: number;
    setAsUniversal?: boolean;
    assignToSectionId?: string;
  };

  if (!body.title?.trim()) {
    return NextResponse.json(
      { error: "Track title is required." },
      { status: 400 }
    );
  }
  const url = body.url?.trim() || "";
  if (!isValidUrlOrPath(url)) {
    return NextResponse.json(
      { error: "Provide a valid http(s) URL or relative path to the audio file." },
      { status: 400 }
    );
  }

  const provider: MediaStorageProviderId =
    body.storageProvider && VALID_PROVIDERS.has(body.storageProvider)
      ? body.storageProvider
      : "external";

  const track = await galleryRepository.createAudioTrack({
    title: body.title.trim(),
    artist: body.artist?.trim() || undefined,
    url,
    storageProvider: provider,
    storageKey: body.storageKey?.trim() || undefined,
    durationSeconds:
      typeof body.durationSeconds === "number" && Number.isFinite(body.durationSeconds)
        ? body.durationSeconds
        : undefined,
  });

  if (body.setAsUniversal) {
    await galleryRepository.updateAudioSettings({ universalTrackId: track.id });
  }
  if (body.assignToSectionId?.trim()) {
    await galleryRepository.updateSection(body.assignToSectionId.trim(), {
      audioTrackId: track.id,
    });
  }

  return NextResponse.json(track, { status: 201 });
}
