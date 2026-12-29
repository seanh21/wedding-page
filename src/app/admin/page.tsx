import type { Metadata } from "next";
import { AdminStudio } from "@/components/admin/AdminStudio";
import { isAdminAuthenticated, isAuthRequired } from "@/lib/auth";
import { galleryRepository } from "@/lib/repository";
import { getStorageOverview } from "@/lib/storage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Studio — Wedding Gallery",
  description: "Manage wedding sections, backgrounds, visibility, ordering, and media metadata.",
};

export default async function AdminPage() {
  const authRequired = isAuthRequired();
  const authenticated = await isAdminAuthenticated();
  const initialData = authenticated ? await galleryRepository.getAll() : null;
  const initialStorage = authenticated ? getStorageOverview() : null;

  return (
    <AdminStudio
      initialAuthRequired={authRequired}
      initialAuthenticated={authenticated}
      initialData={initialData}
      initialStorage={initialStorage}
    />
  );
}
