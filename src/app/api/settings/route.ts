import { NextRequest, NextResponse } from "next/server";
import { ensureAdminApi } from "@/lib/api-helpers";
import { galleryRepository } from "@/lib/repository";
import type { SiteSettings } from "@/types/gallery";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await galleryRepository.getAll();
  return NextResponse.json(data.settings);
}

export async function PATCH(req: NextRequest) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  const body = (await req.json()) as Partial<SiteSettings>;
  const patch: Partial<SiteSettings> = {};
  if (typeof body.coupleNames === "string") patch.coupleNames = body.coupleNames.trim();
  if (typeof body.eventDate === "string") patch.eventDate = body.eventDate.trim();
  if (typeof body.location === "string") patch.location = body.location.trim();
  if (typeof body.heroTitle === "string") patch.heroTitle = body.heroTitle.trim();
  if (typeof body.heroSubtitle === "string") patch.heroSubtitle = body.heroSubtitle.trim();
  if (typeof body.heroImageUrl === "string") patch.heroImageUrl = body.heroImageUrl.trim();
  if (typeof body.footerNote === "string") patch.footerNote = body.footerNote.trim();
  if (typeof body.heroOverlayOpacity === "number" && Number.isFinite(body.heroOverlayOpacity)) {
    patch.heroOverlayOpacity = Math.min(0.85, Math.max(0.1, body.heroOverlayOpacity));
  }

  const settings = await galleryRepository.updateSettings(patch);
  return NextResponse.json(settings);
}
