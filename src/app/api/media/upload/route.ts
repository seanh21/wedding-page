import { NextRequest, NextResponse } from "next/server";
import {
  ensureAdminApi,
  isValidPerspective,
  isValidSide,
} from "@/lib/api-helpers";
import { galleryRepository } from "@/lib/repository";
import { getStorageAdapter } from "@/lib/storage";
import type { MediaKind } from "@/types/gallery";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a photo or video file to upload." },
        { status: 400 }
      );
    }

    const sectionId = String(formData.get("sectionId") || "").trim();
    if (!sectionId) {
      return NextResponse.json(
        { error: "Target sectionId is required." },
        { status: 400 }
      );
    }

    const mimeType = file.type || "application/octet-stream";
    const kind: MediaKind = mimeType.startsWith("video/") ? "video" : "image";
    const arrayBuffer = await file.arrayBuffer();
    const bytes = Buffer.from(arrayBuffer);

    const adapter = getStorageAdapter();
    const uploadResult = await adapter.uploadFile({
      fileName: file.name,
      mimeType,
      bytes,
      kind,
    });

    const titleRaw = String(formData.get("title") || "").trim();
    const fallbackTitle = file.name.replace(/\.[^/.]+$/, "").replace(/[-_]+/g, " ");
    const caption = String(formData.get("caption") || "").trim();
    const credit = String(formData.get("credit") || "").trim();
    const sideRaw = formData.get("side");
    const perspectiveRaw = formData.get("perspective");
    const visibleRaw = formData.get("visible");
    const aspectRatioRaw = String(formData.get("aspectRatio") || "landscape");

    const created = await galleryRepository.createMedia({
      sectionId,
      kind,
      title: titleRaw || fallbackTitle || "Untitled Moment",
      caption,
      alt: titleRaw || fallbackTitle || "Wedding gallery moment",
      url: uploadResult.url,
      thumbnailUrl: uploadResult.thumbnailUrl,
      aspectRatio:
        aspectRatioRaw === "portrait" ||
        aspectRatioRaw === "square" ||
        aspectRatioRaw === "wide"
          ? aspectRatioRaw
          : "landscape",
      visible: visibleRaw === null ? true : String(visibleRaw) !== "false",
      side: isValidSide(sideRaw) ? sideRaw : "both",
      perspective: isValidPerspective(perspectiveRaw)
        ? perspectiveRaw
        : "main-event",
      storageProvider: uploadResult.storageProvider,
      storageKey: uploadResult.storageKey,
      streamUid: uploadResult.streamUid,
      credit: credit || undefined,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Upload failed unexpectedly.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
