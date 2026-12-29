import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";

export async function ensureAdminApi(): Promise<NextResponse | null> {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json(
      { error: "Admin authentication required." },
      { status: 401 }
    );
  }
  return null;
}

export function isValidSide(value: unknown): value is "bride" | "groom" | "both" {
  return value === "bride" || value === "groom" || value === "both";
}

export function isValidPerspective(
  value: unknown
): value is "main-event" | "guest-view" | "both" {
  return value === "main-event" || value === "guest-view" || value === "both";
}

export function isValidLayout(
  value: unknown
): value is "editorial" | "grid" | "cinematic" {
  return value === "editorial" || value === "grid" || value === "cinematic";
}

export function isValidBackgroundType(
  value: unknown
): value is "color" | "gradient" | "image" | "texture" {
  return (
    value === "color" ||
    value === "gradient" ||
    value === "image" ||
    value === "texture"
  );
}

export function isValidUrlOrPath(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith("/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://")
  );
}
