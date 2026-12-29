import { NextRequest, NextResponse } from "next/server";
import {
  GUEST_SESSION_COOKIE,
  createGuestSessionToken,
  getActiveGuestGrantFromSession,
  getGuestCookieOptions,
  getGuestGrantStatus,
  toGuestGrantSummary,
  verifyGuestPasscode,
} from "@/lib/auth";
import { galleryRepository } from "@/lib/repository";

export const dynamic = "force-dynamic";

async function buildGuestPayload(grantId: string) {
  const [grant, data] = await Promise.all([
    galleryRepository.getGuestGrantById(grantId),
    galleryRepository.getAll(),
  ]);
  if (!grant) return null;
  const allowedSet = new Set(grant.allowedSectionIds);
  const allowedSections = data.sections
    .filter((section) => allowedSet.has(section.id))
    .map((section) => ({
      id: section.id,
      title: section.title,
      eyebrow: section.eyebrow,
      slug: section.slug,
      visible: section.visible,
    }));
  const uploadedItems = data.media
    .filter((item) => item.uploadedByGuestId === grant.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((item) => ({
      id: item.id,
      title: item.title,
      kind: item.kind,
      sectionId: item.sectionId,
      side: item.side,
      perspective: item.perspective,
      thumbnailUrl: item.thumbnailUrl,
      url: item.url,
      approvalStatus: item.approvalStatus ?? "approved",
      visible: item.visible,
      createdAt: item.createdAt,
    }));

  return {
    grant: toGuestGrantSummary(grant),
    allowedSections,
    uploadedItems,
  };
}

export async function GET() {
  const session = await getActiveGuestGrantFromSession();
  if (!session.authenticated) {
    const res = NextResponse.json({
      authenticated: false,
      reason: session.reason,
    });
    if (session.reason !== "none") {
      res.cookies.set(GUEST_SESSION_COOKIE, "", {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 0,
      });
    }
    return res;
  }

  const payload = await buildGuestPayload(session.grant.id);
  if (!payload) {
    return NextResponse.json({ authenticated: false, reason: "invalid" });
  }
  return NextResponse.json({ authenticated: true, ...payload });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    username?: string;
    passcode?: string;
  };
  const username = body.username?.trim() ?? "";
  const passcode = body.passcode?.trim() ?? "";

  if (!username || !passcode) {
    return NextResponse.json(
      { error: "Enter both your guest username and passcode." },
      { status: 400 }
    );
  }

  const grant = await galleryRepository.findGuestGrantByUsername(username);
  if (
    !grant ||
    !verifyGuestPasscode(passcode, grant.passcodeSalt, grant.passcodeHash)
  ) {
    return NextResponse.json(
      { error: "Invalid guest username or passcode." },
      { status: 401 }
    );
  }

  const status = getGuestGrantStatus(grant);
  if (status === "revoked") {
    return NextResponse.json(
      {
        error:
          "This guest login was terminated by the host. Please request new credentials.",
      },
      { status: 401 }
    );
  }
  if (status === "expired") {
    return NextResponse.json(
      {
        error:
          "This guest login has expired. Please ask the host to issue new credentials.",
      },
      { status: 401 }
    );
  }

  const expiresAtMs = Date.parse(grant.expiresAt);
  const token = createGuestSessionToken(grant.id, expiresAtMs);
  const payload = await buildGuestPayload(grant.id);

  const res = NextResponse.json({ authenticated: true, ...payload });
  res.cookies.set(
    GUEST_SESSION_COOKIE,
    token,
    getGuestCookieOptions(expiresAtMs)
  );
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.set(GUEST_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
