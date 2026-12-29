import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { galleryRepository } from "@/lib/repository";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const includeHidden = req.nextUrl.searchParams.get("includeHidden") === "1";
  if (includeHidden) {
    const authed = await isAdminAuthenticated();
    if (!authed) {
      return NextResponse.json(
        { error: "Admin authentication required to view hidden items." },
        { status: 401 }
      );
    }
    const data = await galleryRepository.getAll();
    const { guestGrants: _omit, ...safeData } = data;
    void _omit;
    return NextResponse.json(safeData);
  }
  const data = await galleryRepository.getPublic();
  return NextResponse.json(data);
}
