import { NextRequest, NextResponse } from "next/server";
import {
  GUEST_SESSION_COOKIE,
  getActiveGuestGrantFromSession,
  toGuestGrantSummary,
} from "@/lib/auth";
import { isValidPerspective, isValidSide } from "@/lib/api-helpers";
import { galleryRepository } from "@/lib/repository";
import { getStorageAdapter } from "@/lib/storage";
import type { MediaKind, MediaPerspective, MediaSide } from "@/types/gallery";

export const dynamic = "force-dynamic";

function clearGuestCookie(res: NextResponse) {
  res.cookies.set(GUEST_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}

export async function POST(req: NextRequest) {
  const session = await getActiveGuestGrantFromSession();
  if (!session.authenticated) {
    const message =
      session.reason === "revoked"
        ? "Your guest access was terminated by the host."
        : session.reason === "expired"
          ? "Your guest upload link has expired. Ask the host for new credentials."
          : "Guest sign-in required.";
    return clearGuestCookie(NextResponse.json({ error: message }, { status: 401 }));
  }

  const grant = session.grant;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a photo or video file." },
        { status: 400 }
      );
    }

    const mimeType = file.type || "";
    if (!mimeType.startsWith("image/") && !mimeType.startsWith("video/")) {
      return NextResponse.json(
        {
          error:
            "Only photo and video files are accepted (JPG, PNG, WebP, AVIF, GIF, MP4, WebM, MOV).",
        },
        { status: 400 }
      );
    }

    const maxBytes = grant.maxFileSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      return NextResponse.json(
        {
          error: `File exceeds your ${grant.maxFileSizeMb} MB per-file limit.`,
        },
        { status: 413 }
      );
    }

    const sectionId = String(formData.get("sectionId") || "").trim();
    if (!sectionId || !grant.allowedSectionIds.includes(sectionId)) {
      return NextResponse.json(
        { error: "You are not permitted to upload to that section." },
        { status: 403 }
      );
    }

    // Server-side enforcement of Super User's Side & Perspective rules
    const requestedSide = formData.get("side");
    let effectiveSide: MediaSide = grant.sideRule;
    if (grant.sideRule === "both" && isValidSide(requestedSide)) {
      effectiveSide = requestedSide;
    }

    const requestedPerspective = formData.get("perspective");
    let effectivePerspective: MediaPerspective = grant.perspectiveRule;
    if (
      grant.perspectiveRule === "both" &&
      isValidPerspective(requestedPerspective)
    ) {
      effectivePerspective = requestedPerspective;
    }

    // Atomically reserve a file slot inside the repository write queue
    const reserved = await galleryRepository.reserveGuestUploadSlot(grant.id);
    if (!reserved.ok) {
      if (reserved.reason === "limit_reached") {
        return NextResponse.json(
          {
            error: `Upload limit reached (${grant.maxFiles} files maximum for this login).`,
          },
          { status: 403 }
        );
      }
      return clearGuestCookie(
        NextResponse.json(
          {
            error:
              reserved.reason === "revoked"
                ? "Your guest access was terminated by the host."
                : "Your guest upload session is no longer valid.",
          },
          { status: 401 }
        )
      );
    }

    let uploadResult;
    const kind: MediaKind = mimeType.startsWith("video/") ? "video" : "image";
    try {
      const arrayBuffer = await file.arrayBuffer();
      const bytes = Buffer.from(arrayBuffer);
      const adapter = getStorageAdapter();
      uploadResult = await adapter.uploadFile({
        fileName: file.name,
        mimeType,
        bytes,
        kind,
        maxBytes,
      });
    } catch (uploadError) {
      await galleryRepository.releaseGuestUploadSlot(grant.id);
      const message =
        uploadError instanceof Error
          ? uploadError.message
          : "File upload failed.";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const titleRaw = String(formData.get("title") || "").trim();
    const fallbackTitle = file.name
      .replace(/\.[^/.]+$/, "")
      .replace(/[-_]+/g, " ");
    const caption = String(formData.get("caption") || "").trim();
    const aspectRaw = String(formData.get("aspectRatio") || "landscape");

    const needsApproval = grant.requireApproval;
    const created = await galleryRepository.createMedia({
      sectionId,
      kind,
      title: titleRaw || fallbackTitle || "Guest Moment",
      caption,
      alt: titleRaw || fallbackTitle || `Shared by ${grant.guestName}`,
      url: uploadResult.url,
      thumbnailUrl: uploadResult.thumbnailUrl,
      aspectRatio:
        aspectRaw === "portrait" ||
        aspectRaw === "square" ||
        aspectRaw === "wide"
          ? aspectRaw
          : "landscape",
      visible: !needsApproval,
      side: effectiveSide,
      perspective: effectivePerspective,
      storageProvider: uploadResult.storageProvider,
      storageKey: uploadResult.storageKey,
      streamUid: uploadResult.streamUid,
      credit: `Guest · ${grant.guestName}`,
      approvalStatus: needsApproval ? "pending" : "approved",
      uploadedByGuestId: grant.id,
      uploadedByGuestName: grant.guestName,
    });

    return NextResponse.json(
      {
        item: created,
        grant: toGuestGrantSummary(reserved.grant),
      },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Upload failed unexpectedly.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
