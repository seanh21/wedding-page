import { NextResponse } from "next/server";
import { ensureAdminApi } from "@/lib/api-helpers";
import { galleryRepository } from "@/lib/repository";

export async function POST() {
  const denied = await ensureAdminApi();
  if (denied) return denied;
  const reset = await galleryRepository.resetToSeed();
  return NextResponse.json(reset);
}
