import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { cookies } from "next/headers";
import { galleryRepository } from "@/lib/repository";
import type {
  GuestGrantStatus,
  GuestGrantSummary,
  GuestUploadGrant,
} from "@/types/gallery";

export const ADMIN_SESSION_COOKIE = "wedding_admin_session";
export const GUEST_SESSION_COOKIE = "wedding_guest_session";
const ADMIN_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days
const GUEST_PASSCODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Super User credentials come strictly from environment variables.
 * Supports `SUPER_ADMIN_USERNAME` / `SUPER_ADMIN_PASSWORD` (with fallback
 * aliases `ADMIN_USERNAME` / `ADMIN_PASSWORD`).
 *
 * In non-production dev environments without env vars configured, falls back
 * to `admin` / `wedding-admin` and flags `usingDevFallback: true` so local
 * setup works while prompting the operator to set explicit env vars.
 * In production without `SUPER_ADMIN_PASSWORD` / `ADMIN_PASSWORD`, auth fails closed.
 */
export function getSuperAdminAuthConfig(): {
  configured: boolean;
  usingDevFallback: boolean;
  username: string;
  password: string;
} {
  const envUser =
    process.env.SUPER_ADMIN_USERNAME?.trim() ||
    process.env.ADMIN_USERNAME?.trim() ||
    "";
  const envPass =
    process.env.SUPER_ADMIN_PASSWORD?.trim() ||
    process.env.ADMIN_PASSWORD?.trim() ||
    "";

  if (envPass.length > 0) {
    return {
      configured: true,
      usingDevFallback: false,
      username: envUser || "admin",
      password: envPass,
    };
  }

  if (process.env.NODE_ENV !== "production") {
    return {
      configured: true,
      usingDevFallback: true,
      username: envUser || "admin",
      password: "wedding-admin",
    };
  }

  return {
    configured: false,
    usingDevFallback: false,
    username: envUser || "admin",
    password: "",
  };
}

function getSessionSecret(): string {
  const configured = process.env.ADMIN_SESSION_SECRET?.trim();
  if (configured) return configured;
  const authCfg = getSuperAdminAuthConfig();
  const seed = `${authCfg.username}:${authCfg.password || "wedding-page-dev-secret"}`;
  return createHmac("sha256", "wedding-page-session-key")
    .update(seed)
    .digest("hex");
}

function signPayload(payload: string): string {
  return createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
}

export function verifySuperAdminCredentials(
  username: string,
  password: string
): boolean {
  const cfg = getSuperAdminAuthConfig();
  if (!cfg.configured || !cfg.password) return false;
  const userOk = safeEqual(
    username.trim().toLowerCase(),
    cfg.username.trim().toLowerCase()
  );
  const passOk = safeEqual(password, cfg.password);
  return userOk && passOk;
}

export function createSessionToken(): string {
  const expiresAt = Date.now() + ADMIN_SESSION_MAX_AGE_SECONDS * 1000;
  const payload = `super_admin.${expiresAt}`;
  const signature = signPayload(payload);
  return `${payload}.${signature}`;
}

export function verifySessionToken(token?: string | null): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [role, expiresRaw, signature] = parts;
  if (role !== "super_admin") return false;
  const expiresAt = Number(expiresRaw);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return false;
  const expected = signPayload(`${role}.${expiresRaw}`);
  return safeEqual(signature, expected);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cfg = getSuperAdminAuthConfig();
  if (!cfg.configured) return false;
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  return verifySessionToken(token);
}

export function isAuthRequired(): boolean {
  return true;
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
  };
}

// ------------------------------------------------------------------
// Transient Guest Uploader Credentials & Sessions
// ------------------------------------------------------------------

export function normalizeGuestUsername(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);
}

export function generateGuestUsername(
  guestName: string,
  existingUsernames: Set<string>
): string {
  const base = normalizeGuestUsername(guestName).slice(0, 18) || "guest";
  for (let i = 0; i < 12; i += 1) {
    const suffix = randomBytes(2).toString("hex");
    const candidate = `${base}-${suffix}`;
    if (!existingUsernames.has(candidate)) return candidate;
  }
  return `${base}-${Date.now().toString(36).slice(-5)}`;
}

export function generateGuestPasscode(): string {
  const bytes = randomBytes(12);
  let chars = "";
  for (let i = 0; i < 12; i += 1) {
    chars += GUEST_PASSCODE_ALPHABET[bytes[i] % GUEST_PASSCODE_ALPHABET.length];
  }
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

export function normalizeGuestPasscode(input: string): string {
  return input.trim().toUpperCase();
}

export function createPasscodeHash(passcode: string): {
  salt: string;
  hash: string;
} {
  const salt = randomBytes(16).toString("hex");
  const normalized = normalizeGuestPasscode(passcode);
  const hash = scryptSync(normalized, salt, 32).toString("hex");
  return { salt, hash };
}

export function verifyGuestPasscode(
  passcode: string,
  salt: string,
  expectedHash: string
): boolean {
  try {
    const normalized = normalizeGuestPasscode(passcode);
    const derived = scryptSync(normalized, salt, 32).toString("hex");
    return safeEqual(derived, expectedHash);
  } catch {
    return false;
  }
}

export function getGuestGrantStatus(
  grant: GuestUploadGrant,
  nowMs = Date.now()
): GuestGrantStatus {
  if (grant.revokedAt) return "revoked";
  const expiresMs = Date.parse(grant.expiresAt);
  if (!Number.isFinite(expiresMs) || expiresMs <= nowMs) return "expired";
  if (grant.uploadedCount >= grant.maxFiles) return "limit-reached";
  return "active";
}

export function toGuestGrantSummary(
  grant: GuestUploadGrant,
  nowMs = Date.now()
): GuestGrantSummary {
  const expiresMs = Date.parse(grant.expiresAt);
  const status = getGuestGrantStatus(grant, nowMs);
  return {
    id: grant.id,
    guestName: grant.guestName,
    username: grant.username,
    createdAt: grant.createdAt,
    expiresAt: grant.expiresAt,
    durationMinutes: grant.durationMinutes,
    revokedAt: grant.revokedAt,
    maxFiles: grant.maxFiles,
    maxFileSizeMb: grant.maxFileSizeMb,
    uploadedCount: grant.uploadedCount,
    allowedSectionIds: [...grant.allowedSectionIds],
    sideRule: grant.sideRule,
    perspectiveRule: grant.perspectiveRule,
    requireApproval: grant.requireApproval,
    lastUsedAt: grant.lastUsedAt,
    status,
    remainingFiles: Math.max(0, grant.maxFiles - grant.uploadedCount),
    remainingMs:
      status === "revoked" || !Number.isFinite(expiresMs)
        ? 0
        : Math.max(0, expiresMs - nowMs),
  };
}

export function createGuestSessionToken(
  grantId: string,
  expiresAtMs: number
): string {
  const payload = `guest.${grantId}.${expiresAtMs}`;
  const signature = signPayload(payload);
  return `${payload}.${signature}`;
}

export function verifyGuestSessionToken(
  token?: string | null
): { grantId: string; expiresAtMs: number } | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [role, grantId, expiresRaw, signature] = parts;
  if (role !== "guest" || !grantId) return null;
  const expiresAtMs = Number(expiresRaw);
  if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) return null;
  const expected = signPayload(`${role}.${grantId}.${expiresRaw}`);
  if (!safeEqual(signature, expected)) return null;
  return { grantId, expiresAtMs };
}

export function getGuestCookieOptions(expiresAtMs: number) {
  const maxAge = Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000));
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export async function getActiveGuestGrantFromSession(): Promise<
  | { authenticated: true; grant: GuestUploadGrant }
  | { authenticated: false; reason: "none" | "invalid" | "revoked" | "expired" }
> {
  const cookieStore = await cookies();
  const token = cookieStore.get(GUEST_SESSION_COOKIE)?.value;
  if (!token) return { authenticated: false, reason: "none" };

  const parsed = verifyGuestSessionToken(token);
  if (!parsed) return { authenticated: false, reason: "invalid" };

  const grant = await galleryRepository.getGuestGrantById(parsed.grantId);
  if (!grant) return { authenticated: false, reason: "invalid" };
  if (grant.revokedAt) return { authenticated: false, reason: "revoked" };
  if (Date.parse(grant.expiresAt) <= Date.now()) {
    return { authenticated: false, reason: "expired" };
  }
  return { authenticated: true, grant };
}
