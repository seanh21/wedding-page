import { NextRequest, NextResponse } from "next/server";
import { ensureAdminApi } from "@/lib/api-helpers";
import { toGuestGrantSummary } from "@/lib/auth";
import { galleryRepository } from "@/lib/repository";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  const { id } = await context.params;
  const revoked = await galleryRepository.revokeGuestGrant(id);
  if (!revoked) {
    return NextResponse.json(
      { error: "Guest login not found." },
      { status: 404 }
    );
  }
  return NextResponse.json({ grant: toGuestGrantSummary(revoked) });
}
