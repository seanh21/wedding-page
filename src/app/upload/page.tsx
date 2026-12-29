import type { Metadata } from "next";
import { GuestUploadPortal } from "@/components/guest/GuestUploadPortal";
import {
  getActiveGuestGrantFromSession,
  toGuestGrantSummary,
} from "@/lib/auth";
import { galleryRepository } from "@/lib/repository";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Guest Upload — Wedding Gallery",
  description:
    "Sign in with your temporary guest credentials to upload wedding photos and videos.",
};

export default async function GuestUploadPage({
  searchParams,
}: {
  searchParams: Promise<{ user?: string }>;
}) {
  const params = await searchParams;
  const prefillUsername = typeof params.user === "string" ? params.user : "";

  const [session, data] = await Promise.all([
    getActiveGuestGrantFromSession(),
    galleryRepository.getAll(),
  ]);

  if (!session.authenticated) {
    return (
      <GuestUploadPortal
        coupleNames={data.settings.coupleNames}
        eventDate={data.settings.eventDate}
        prefillUsername={prefillUsername}
        initialAuthenticated={false}
        initialReason={session.reason}
        initialGrant={null}
        initialAllowedSections={[]}
        initialUploadedItems={[]}
      />
    );
  }

  const allowedSet = new Set(session.grant.allowedSectionIds);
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
    .filter((item) => item.uploadedByGuestId === session.grant.id)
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
      approvalStatus: item.approvalStatus ?? ("approved" as const),
      visible: item.visible,
      createdAt: item.createdAt,
    }));

  return (
    <GuestUploadPortal
      coupleNames={data.settings.coupleNames}
      eventDate={data.settings.eventDate}
      prefillUsername={prefillUsername}
      initialAuthenticated={true}
      initialGrant={toGuestGrantSummary(session.grant)}
      initialAllowedSections={allowedSections}
      initialUploadedItems={uploadedItems}
    />
  );
}
