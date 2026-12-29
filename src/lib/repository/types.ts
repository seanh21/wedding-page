import type {
  AudioSettings,
  AudioTrack,
  GalleryData,
  GuestUploadGrant,
  MediaItem,
  SiteSettings,
  WeddingSection,
} from "@/types/gallery";

export type ReserveSlotResult =
  | { ok: true; grant: GuestUploadGrant }
  | { ok: false; reason: "not_found" | "revoked" | "expired" | "limit_reached" };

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
  reviewMedia(
    id: string,
    action: "approve" | "reject",
    options?: { publish?: boolean }
  ): Promise<{ action: "approve" | "reject"; item: MediaItem } | null>;
  reorderMedia(sectionId: string, orderedIds: string[]): Promise<MediaItem[]>;

  listGuestGrants(): Promise<GuestUploadGrant[]>;
  getGuestGrantById(id: string): Promise<GuestUploadGrant | null>;
  findGuestGrantByUsername(username: string): Promise<GuestUploadGrant | null>;
  createGuestGrant(
    input: Omit<GuestUploadGrant, "id" | "createdAt" | "uploadedCount">
  ): Promise<GuestUploadGrant>;
  revokeGuestGrant(id: string): Promise<GuestUploadGrant | null>;
  deleteGuestGrant(id: string): Promise<boolean>;
  reserveGuestUploadSlot(grantId: string): Promise<ReserveSlotResult>;
  releaseGuestUploadSlot(grantId: string): Promise<void>;

  resetToSeed(): Promise<GalleryData>;
}
