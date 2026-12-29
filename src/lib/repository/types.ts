import type {
  AudioSettings,
  AudioTrack,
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

  updateAudioSettings(patch: Partial<AudioSettings>): Promise<AudioSettings>;
  createAudioTrack(
    input: Omit<AudioTrack, "id" | "createdAt">
  ): Promise<AudioTrack>;
  updateAudioTrack(
    id: string,
    patch: Partial<Omit<AudioTrack, "id" | "createdAt">>
  ): Promise<AudioTrack | null>;
  deleteAudioTrack(id: string): Promise<AudioTrack | null>;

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
