import { NextRequest, NextResponse } from "next/server";
import {
  ensureAdminApi,
  isValidBackgroundType,
  isValidLayout,
} from "@/lib/api-helpers";
import { galleryRepository } from "@/lib/repository";
import type { SectionBackground } from "@/types/gallery";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await ensureAdminApi();
  if (denied) return denied;
  const data = await galleryRepository.getAll();
  return NextResponse.json(data.sections);
}

export async function POST(req: NextRequest) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  const body = (await req.json()) as {
    title?: string;
    slug?: string;
    subtitle?: string;
    eyebrow?: string;
    visible?: boolean;
    layout?: string;
    background?: Partial<SectionBackground>;
    audioTrackId?: string | null;
  };

  if (!body.title?.trim()) {
    return NextResponse.json(
      { error: "Section title is required." },
      { status: 400 }
    );
  }

  const bgInput = body.background ?? {};
  const background: SectionBackground = {
    type: isValidBackgroundType(bgInput.type) ? bgInput.type : "color",
    color: typeof bgInput.color === "string" ? bgInput.color : "#FAF6F0",
    gradient: typeof bgInput.gradient === "string" ? bgInput.gradient : undefined,
    imageUrl: typeof bgInput.imageUrl === "string" ? bgInput.imageUrl : undefined,
    overlayOpacity:
      typeof bgInput.overlayOpacity === "number"
        ? Math.min(0.9, Math.max(0, bgInput.overlayOpacity))
        : 0.62,
    theme: bgInput.theme === "dark" ? "dark" : "light",
  };

  const audioTrackId =
    typeof body.audioTrackId === "string" && body.audioTrackId.trim()
      ? body.audioTrackId.trim()
      : null;

  const created = await galleryRepository.createSection({
    title: body.title.trim(),
    slug: body.slug?.trim() || body.title.trim(),
    subtitle: body.subtitle?.trim() || "",
    eyebrow: body.eyebrow?.trim() || "Wedding Chapter",
    visible: typeof body.visible === "boolean" ? body.visible : true,
    layout: isValidLayout(body.layout) ? body.layout : "editorial",
    background,
    audioTrackId,
  });

  return NextResponse.json(created, { status: 201 });
}
