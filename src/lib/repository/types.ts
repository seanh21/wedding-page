import type {
  GalleryData,
  MediaItem,
  SiteSettings,
  WeddingSection,
} from "@/types/gallery";

/**
 * Persistence contract for gallery data.
 *
 * The boilerplate ships with `JsonFileGalleryRepository` storing data in
 * `data/gallery.json`. To migrate to Postgres (Prisma/Drizzle), Supabase,
 * Firestore, or MongoDB, implement this interface and swap the export in
 * `src/lib/repository/index.ts`.
 */
export interface GalleryRepository {
  getAll(): Promise<GalleryData>;
  getPublic(): Promise<GalleryData>;
  updateSettings(patch: Partial<SiteSettings>): Promise<SiteSettings>;

  createSection(
    input: Omit<WeddingSection, "id" | "order"> & { order?: number }
  ): Promise<WeddingSection>;
  updateSection(
    id: string,
    patch: Partial<Omit<WeddingSection, "id">>
  ): Promise<WeddingSection | null>;
  deleteSection(
    id: string,
    options?: { reassignToSectionId?: string }
  ): Promise<{ deleted: boolean; reassignedCount: number; removedMediaCount: number }>;
  reorderSections(orderedIds: string[]): Promise<WeddingSection[]>;

  createMedia(
    input: Omit<MediaItem, "id" | "order" | "createdAt"> & { order?: number }
  ): Promise<MediaItem>;
  updateMedia(
    id: string,
    patch: Partial<Omit<MediaItem, "id" | "createdAt">>
  ): Promise<MediaItem | null>;
  deleteMedia(id: string): Promise<MediaItem | null>;
  reorderMedia(sectionId: string, orderedIds: string[]): Promise<MediaItem[]>;

  resetToSeed(): Promise<GalleryData>;
}
