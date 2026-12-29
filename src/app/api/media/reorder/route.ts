import { NextRequest, NextResponse } from "next/server";
import { ensureAdminApi } from "@/lib/api-helpers";
import { galleryRepository } from "@/lib/repository";

export async function PUT(req: NextRequest) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  const body = (await req.json()) as {
    sectionId?: string;
    orderedIds?: unknown;
  };
  if (!body.sectionId?.trim() || !Array.isArray(body.orderedIds)) {
    return NextResponse.json(
      { error: "sectionId and orderedIds array are required." },
      { status: 400 }
    );
  }
  const orderedIds = body.orderedIds.filter(
    (item): item is string => typeof item === "string"
  );
  const items = await galleryRepository.reorderMedia(
    body.sectionId.trim(),
    orderedIds
  );
  return NextResponse.json(items);
}
