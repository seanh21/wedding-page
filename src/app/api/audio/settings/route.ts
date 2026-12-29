import { NextRequest, NextResponse } from "next/server";
import { ensureAdminApi } from "@/lib/api-helpers";
import { galleryRepository } from "@/lib/repository";
import type { AudioSettings } from "@/types/gallery";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await ensureAdminApi();
  if (denied) return denied;
  const data = await galleryRepository.getAll();
  return NextResponse.json(data.audioSettings);
}

export async function PATCH(req: NextRequest) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  const body = (await req.json()) as Partial<AudioSettings>;
  const patch: Partial<AudioSettings> = {};

  if (typeof body.enabled === "boolean") {
    patch.enabled = body.enabled;
  }
  if (body.universalTrackId === null) {
    patch.universalTrackId = null;
  } else if (typeof body.universalTrackId === "string") {
    const trimmed = body.universalTrackId.trim();
    if (!trimmed) {
      patch.universalTrackId = null;
    } else {
      const data = await galleryRepository.getAll();
      if (!data.audioTracks.some((t) => t.id === trimmed)) {
        return NextResponse.json(
          { error: "Selected universal track does not exist." },
          { status: 400 }
        );
      }
      patch.universalTrackId = trimmed;
    }
  }
  if (typeof body.crossfadeMs === "number" && Number.isFinite(body.crossfadeMs)) {
    patch.crossfadeMs = Math.round(Math.min(5000, Math.max(400, body.crossfadeMs)));
  }
  if (typeof body.defaultVolume === "number" && Number.isFinite(body.defaultVolume)) {
    patch.defaultVolume = Number(
      Math.min(1, Math.max(0.05, body.defaultVolume)).toFixed(2)
    );
  }

  const updated = await galleryRepository.updateAudioSettings(patch);
  return NextResponse.json(updated);
}
