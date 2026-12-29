import { NextRequest, NextResponse } from "next/server";
import { ensureAdminApi } from "@/lib/api-helpers";
import { galleryRepository } from "@/lib/repository";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  const { id } = await context.params;
  const deleted = await galleryRepository.deleteGuestGrant(id);
  if (!deleted) {
    return NextResponse.json(
      { error: "Guest login not found." },
      { status: 404 }
    );
  }
  return NextResponse.json({ deleted: true, id });
}
