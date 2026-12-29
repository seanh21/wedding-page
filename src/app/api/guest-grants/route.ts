import { NextRequest, NextResponse } from "next/server";
import {
  ensureAdminApi,
  isValidPerspective,
  isValidSide,
} from "@/lib/api-helpers";
import {
  createPasscodeHash,
  generateGuestPasscode,
  generateGuestUsername,
  normalizeGuestUsername,
  toGuestGrantSummary,
} from "@/lib/auth";
import { galleryRepository } from "@/lib/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await ensureAdminApi();
  if (denied) return denied;
  const grants = await galleryRepository.listGuestGrants();
  return NextResponse.json({
    grants: grants.map((grant) => toGuestGrantSummary(grant)),
  });
}

export async function POST(req: NextRequest) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  const body = (await req.json()) as {
    guestName?: string;
    username?: string;
    maxFiles?: number;
    maxFileSizeMb?: number;
    durationMinutes?: number;
    allowedSectionIds?: string[];
    sideRule?: string;
    perspectiveRule?: string;
    requireApproval?: boolean;
  };

  const guestName = body.guestName?.trim() || "";
  if (!guestName) {
    return NextResponse.json(
      { error: "Guest name is required." },
      { status: 400 }
    );
  }

  const allData = await galleryRepository.getAll();
  const validSectionIds = new Set(allData.sections.map((s) => s.id));
  const allowedSectionIds = Array.isArray(body.allowedSectionIds)
    ? Array.from(
        new Set(body.allowedSectionIds.filter((id) => validSectionIds.has(id)))
      )
    : [];

  if (allowedSectionIds.length === 0) {
    return NextResponse.json(
      { error: "Select at least one allowed section for the guest." },
      { status: 400 }
    );
  }

  const existingGrants = await galleryRepository.listGuestGrants();
  const existingUsernames = new Set(
    existingGrants.map((g) => g.username.toLowerCase())
  );

  let username = "";
  if (body.username?.trim()) {
    const requested = normalizeGuestUsername(body.username);
    if (!requested || requested.length < 3) {
      return NextResponse.json(
        { error: "Custom username must be at least 3 letters or numbers." },
        { status: 400 }
      );
    }
    if (existingUsernames.has(requested)) {
      return NextResponse.json(
        { error: "That username is already in use. Choose another or leave blank to auto-generate." },
        { status: 409 }
      );
    }
    username = requested;
  } else {
    username = generateGuestUsername(guestName, existingUsernames);
  }

  const rawMaxFiles = Number(body.maxFiles ?? 10);
  const maxFiles = Number.isFinite(rawMaxFiles)
    ? Math.round(Math.min(200, Math.max(1, rawMaxFiles)))
    : 10;

  const rawMaxMb = Number(body.maxFileSizeMb ?? 10);
  const maxFileSizeMb = Number.isFinite(rawMaxMb)
    ? Math.round(Math.min(100, Math.max(1, rawMaxMb)))
    : 10;

  const rawDuration = Number(body.durationMinutes ?? 120);
  const durationMinutes = Number.isFinite(rawDuration)
    ? Math.round(Math.min(10080, Math.max(5, rawDuration)))
    : 120;

  const passcode = generateGuestPasscode();
  const { salt, hash } = createPasscodeHash(passcode);
  const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000).toISOString();

  const created = await galleryRepository.createGuestGrant({
    guestName,
    username,
    passcodeSalt: salt,
    passcodeHash: hash,
    expiresAt,
    durationMinutes,
    maxFiles,
    maxFileSizeMb,
    allowedSectionIds,
    sideRule: isValidSide(body.sideRule) ? body.sideRule : "both",
    perspectiveRule: isValidPerspective(body.perspectiveRule)
      ? body.perspectiveRule
      : "guest-view",
    requireApproval:
      typeof body.requireApproval === "boolean" ? body.requireApproval : true,
  });

  return NextResponse.json(
    {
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
