import { NextRequest, NextResponse } from "next/server";
import { ensureAdminApi } from "@/lib/api-helpers";
import { galleryRepository } from "@/lib/repository";
import { getStorageAdapter } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach an audio file to upload." },
        { status: 400 }
      );
    }

    const mimeType = file.type || "audio/mpeg";
    if (!mimeType.startsWith("audio/") && mimeType !== "video/webm") {
      return NextResponse.json(
        {
          error: `Unsupported audio type (${mimeType}). Upload MP3, M4A, OGG, WAV, AAC, or FLAC.`,
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const bytes = Buffer.from(arrayBuffer);

    const adapter = getStorageAdapter();
    const uploadResult = await adapter.uploadFile({
      fileName: file.name,
      mimeType,
      bytes,
      kind: "audio",
    });

    const titleRaw = String(formData.get("title") || "").trim();
    const fallbackTitle = file.name
      .replace(/\.[^/.]+$/, "")
      .replace(/[-_]+/g, " ");
    const artist = String(formData.get("artist") || "").trim();
    const setAsUniversal = String(formData.get("setAsUniversal") || "") === "true";
    const assignToSectionId = String(formData.get("assignToSectionId") || "").trim();

    const track = await galleryRepository.createAudioTrack({
      title: titleRaw || fallbackTitle || "Wedding Soundtrack",
      artist: artist || undefined,
      url: uploadResult.url,
      storageProvider: uploadResult.storageProvider,
      storageKey: uploadResult.storageKey,
    });

    if (setAsUniversal) {
      await galleryRepository.updateAudioSettings({ universalTrackId: track.id });
    }
    if (assignToSectionId) {
      await galleryRepository.updateSection(assignToSectionId, {
        audioTrackId: track.id,
      });
    }

    return NextResponse.json(track, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Audio upload failed unexpectedly.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
