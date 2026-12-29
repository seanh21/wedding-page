import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  createSessionToken,
  getSessionCookieOptions,
  getSuperAdminAuthConfig,
  isAdminAuthenticated,
  verifySuperAdminCredentials,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const cfg = getSuperAdminAuthConfig();
  const authenticated = await isAdminAuthenticated();
  return NextResponse.json({
    authRequired: true,
    configured: cfg.configured,
    usingDevFallback: cfg.usingDevFallback,
    authenticated,
    username: authenticated ? cfg.username : undefined,
  });
}

export async function POST(req: NextRequest) {
  const cfg = getSuperAdminAuthConfig();
  if (!cfg.configured) {
    return NextResponse.json(
      {
        error:
          "Super User credentials are not configured. Set SUPER_ADMIN_USERNAME and SUPER_ADMIN_PASSWORD environment variables.",
      },
      { status: 503 }
    );
  }

  const body = (await req.json()) as {
    username?: string;
    password?: string;
  };
  const username = body.username?.trim() ?? "";
  const password = body.password ?? "";

  if (!username || !password || !verifySuperAdminCredentials(username, password)) {
    return NextResponse.json(
      { error: "Invalid Super User username or password." },
      { status: 401 }
    );
  }

  const token = createSessionToken();
  const res = NextResponse.json({
    authRequired: true,
    configured: true,
    usingDevFallback: cfg.usingDevFallback,
    authenticated: true,
    username: cfg.username,
  });
  res.cookies.set(ADMIN_SESSION_COOKIE, token, getSessionCookieOptions());
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.set(ADMIN_SESSION_COOKIE, "", {
    ...getSessionCookieOptions(),
    maxAge: 0,
  });
  return res;
}
