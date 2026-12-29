import type { Metadata } from "next";
import { AdminStudio } from "@/components/admin/AdminStudio";
import {
  getSuperAdminAuthConfig,
  isAdminAuthenticated,
  toGuestGrantSummary,
} from "@/lib/auth";
import { galleryRepository } from "@/lib/repository";
import { getStorageOverview } from "@/lib/storage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Studio — Wedding Gallery",
  description:
    "Manage wedding sections, backgrounds, visibility, soundtrack, guest upload logins, and pending media approvals.",
};

export default async function AdminPage() {
  const authCfg = getSuperAdminAuthConfig();
  const authenticated = await isAdminAuthenticated();

  let initialData = null;
  let initialStorage = null;
  let initialGrants = null;

  if (authenticated) {
    const full = await galleryRepository.getAll();
    const { guestGrants: rawGrants, ...safeData } = full;
    initialData = safeData;
    initialStorage = getStorageOverview();
    initialGrants = (rawGrants ?? []).map((g) => toGuestGrantSummary(g));
  }

  return (
    <AdminStudio
      initialConfigured={authCfg.configured}
      initialUsingDevFallback={authCfg.usingDevFallback}
      initialAuthenticated={authenticated}
      initialUsername={authenticated ? authCfg.username : ""}
      initialData={initialData}
      initialStorage={initialStorage}
      initialGrants={initialGrants}
    />
  );
}
