import { JsonFileGalleryRepository } from "./json-file-repository";
import type { GalleryRepository } from "./types";

const globalForRepo = globalThis as unknown as {
  __weddingGalleryRepository?: GalleryRepository;
};

/**
 * Singleton repository instance.
 * Swap `new JsonFileGalleryRepository()` for your database adapter when deploying at scale.
 */
export const galleryRepository: GalleryRepository =
  globalForRepo.__weddingGalleryRepository ?? new JsonFileGalleryRepository();

if (process.env.NODE_ENV !== "production") {
  globalForRepo.__weddingGalleryRepository = galleryRepository;
}

export type { GalleryRepository } from "./types";
