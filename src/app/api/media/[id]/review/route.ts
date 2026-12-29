import { NextRequest, NextResponse } from "next/server";
import { ensureAdminApi } from "@/lib/api-helpers";
import { galleryRepository } from "@/lib/repository";
import { getStorageAdapter } from "@/lib/storage";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  const { id } = await context.params;
  const body = (await req.json()) as {
    action?: "approve" | "reject";
    publish?: boolean;
  };

  if (body.action !== "approve" && body.action !== "reject") {
    return NextResponse.json(
      { error: 'action must be "approve" or "reject".' },
      { status: 400 }
    );
  }

  const result = await galleryRepository.reviewMedia(id, body.action, {
    publish: body.publish,
  });
  if (!result) {
    return NextResponse.json(
      { error: "Media item not found." },
      { status: 404 }
    );
  }

  if (result.action === "reject") {
    const item = result.item;
    if (
      item.storageKey &&
      (item.storageProvider !== "local" || item.url.startsWith("/uploads/"))
    ) {
      await getStorageAdapter(item.storageProvider).deleteObject(item.storageKey);
    }
    return NextResponse.json({ action: "reject", deleted: true, id });
  }

  return NextResponse.json({ action: "approve", item: result.item });
}
