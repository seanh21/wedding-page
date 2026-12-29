import { NextResponse } from "next/server";
import { ensureAdminApi } from "@/lib/api-helpers";
import { getStorageOverview } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await ensureAdminApi();
  if (denied) return denied;
  return NextResponse.json(getStorageOverview());
}
