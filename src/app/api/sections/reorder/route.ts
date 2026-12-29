import { NextRequest, NextResponse } from "next/server";
import { ensureAdminApi } from "@/lib/api-helpers";
import { galleryRepository } from "@/lib/repository";

export async function PUT(req: NextRequest) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  const body = (await req.json()) as { orderedIds?: unknown };
  if (!Array.isArray(body.orderedIds)) {
    return NextResponse.json(
      { error: "orderedIds array is required." },
      { status: 400 }
    );
  }
  const orderedIds = body.orderedIds.filter(
    (item): item is string => typeof item === "string"
  );
  const sections = await galleryRepository.reorderSections(orderedIds);
  return NextResponse.json(sections);
}
