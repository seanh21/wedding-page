import { NextRequest, NextResponse } from "next/server";
import {
  ensureAdminApi,
  isValidBackgroundType,
  isValidLayout,
} from "@/lib/api-helpers";
import { galleryRepository } from "@/lib/repository";
import type { SectionBackground, WeddingSection } from "@/types/gallery";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  const { id } = await context.params;
  const body = (await req.json()) as Partial<WeddingSection>;
  const patch: Partial<Omit<WeddingSection, "id">> = {};

  if (typeof body.title === "string" && body.title.trim()) {
    patch.title = body.title.trim();
  }
  if (typeof body.slug === "string") patch.slug = body.slug.trim();
  if (typeof body.subtitle === "string") patch.subtitle = body.subtitle.trim();
  if (typeof body.eyebrow === "string") patch.eyebrow = body.eyebrow.trim();
  if (typeof body.visible === "boolean") patch.visible = body.visible;
  if (isValidLayout(body.layout)) patch.layout = body.layout;
  if (typeof body.order === "number" && Number.isFinite(body.order)) {
    patch.order = body.order;
  }
  if (body.background && typeof body.background === "object") {
    const bg: Partial<SectionBackground> = {};
    if (isValidBackgroundType(body.background.type)) bg.type = body.background.type;
    if (typeof body.background.color === "string") bg.color = body.background.color;
    if (typeof body.background.gradient === "string") bg.gradient = body.background.gradient;
    if (typeof body.background.imageUrl === "string") bg.imageUrl = body.background.imageUrl;
    if (typeof body.background.overlayOpacity === "number") {
      bg.overlayOpacity = Math.min(0.9, Math.max(0, body.background.overlayOpacity));
    }
    if (body.background.theme === "light" || body.background.theme === "dark") {
      bg.theme = body.background.theme;
    }
    patch.background = bg as SectionBackground;
  }
  if (body.audioTrackId === null) {
    patch.audioTrackId = null;
  } else if (typeof body.audioTrackId === "string") {
    patch.audioTrackId = body.audioTrackId.trim() || null;
  }

  const updated = await galleryRepository.updateSection(id, patch);
  if (!updated) {
    return NextResponse.json({ error: "Section not found." }, { status: 404 });
  }
  return NextResponse.json(updated);
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  const { id } = await context.params;
  const reassignToSectionId =
    req.nextUrl.searchParams.get("reassignToSectionId") || undefined;

  const result = await galleryRepository.deleteSection(id, {
    reassignToSectionId,
  });
  if (!result.deleted) {
    return NextResponse.json({ error: "Section not found." }, { status: 404 });
  }
  return NextResponse.json(result);
}
