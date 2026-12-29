import { NextRequest, NextResponse } from "next/server";
import { ensureAdminApi } from "@/lib/api-helpers";
import {
  createPasscodeHash,
  generateGuestPasscode,
  generateGuestUsername,
  toGuestGrantSummary,
} from "@/lib/auth";
import { galleryRepository } from "@/lib/repository";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  const { id } = await context.params;
  const previous = await galleryRepository.getGuestGrantById(id);
  if (!previous) {
    return NextResponse.json(
      { error: "Guest login not found." },
      { status: 404 }
    );
  }

  // Ensure the previous grant is terminated before issuing replacements
  const revokedPrevious = previous.revokedAt
    ? previous
    : ((await galleryRepository.revokeGuestGrant(id)) ?? previous);

  const existingGrants = await galleryRepository.listGuestGrants();
  const existingUsernames = new Set(
    existingGrants.map((g) => g.username.toLowerCase())
  );

  const username = generateGuestUsername(previous.guestName, existingUsernames);
  const passcode = generateGuestPasscode();
  const { salt, hash } = createPasscodeHash(passcode);
  const expiresAt = new Date(
    Date.now() + previous.durationMinutes * 60 * 1000
  ).toISOString();

  const created = await galleryRepository.createGuestGrant({
    guestName: previous.guestName,
    username,
    passcodeSalt: salt,
    passcodeHash: hash,
    expiresAt,
    durationMinutes: previous.durationMinutes,
    maxFiles: previous.maxFiles,
    maxFileSizeMb: previous.maxFileSizeMb,
    allowedSectionIds: previous.allowedSectionIds,
    sideRule: previous.sideRule,
    perspectiveRule: previous.perspectiveRule,
    requireApproval: previous.requireApproval,
  });

  return NextResponse.json(
    {
      previousGrant: toGuestGrantSummary(revokedPrevious),
      grant: toGuestGrantSummary(created),
      credentials: {
        username: created.username,
        passcode,
        expiresAt: created.expiresAt,
        uploadPath: `/upload?user=${encodeURIComponent(created.username)}`,
      },
    },
    { status: 201 }
  );
}
