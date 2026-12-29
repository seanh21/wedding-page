import { WeddingGalleryClient } from "@/components/public/WeddingGalleryClient";
import { galleryRepository } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const data = await galleryRepository.getPublic();
  return <WeddingGalleryClient initialData={data} />;
}
