export type MediaSide = "bride" | "groom" | "both";
export type MediaPerspective = "main-event" | "guest-view" | "both";
export type MediaKind = "image" | "video";

export type MediaStorageProviderId =
  | "local"
  | "s3"
  | "r2"
  | "cloudflare-stream"
  | "external";

export type BackgroundType = "color" | "gradient" | "image" | "texture";
export type SectionTheme = "light" | "dark";
export type SectionLayout = "editorial" | "grid" | "cinematic";

export interface SectionBackground {
  type: BackgroundType;
  color?: string;
  gradient?: string;
  imageUrl?: string;
  overlayOpacity?: number; // 0 to 0.9
  theme: SectionTheme;
}

export interface AudioTrack {
  id: string;
  title: string;
  artist?: string;
  url: string;
  storageProvider: MediaStorageProviderId;
  storageKey?: string;
  durationSeconds?: number;
  createdAt: string;
}

export interface AudioSettings {
  enabled: boolean;
  universalTrackId: string | null;
  crossfadeMs: number;
  defaultVolume: number; // 0.05 to 1.0
}

export interface WeddingSection {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  eyebrow: string;
  order: number;
  visible: boolean;
  layout: SectionLayout;
  background: SectionBackground;
  /**
   * Optional per-section soundtrack assignment:
   * - `null` / `undefined`: inherit Universal Song
   * - `"none"`: silence (fade out) on this section
   * - `<trackId>`: play specific track from `audioTracks`
   */
  audioTrackId?: string | null;
}

export type MediaApprovalStatus = "approved" | "pending";
export type GuestGrantStatus = "active" | "expired" | "revoked" | "limit-reached";

export interface GuestUploadGrant {
  id: string;
  guestName: string;
  username: string;
  passcodeSalt: string;
  passcodeHash: string;
  createdAt: string;
  expiresAt: string;
  durationMinutes: number;
  revokedAt?: string;
  maxFiles: number;
  maxFileSizeMb: number;
  uploadedCount: number;
  allowedSectionIds: string[];
  sideRule: MediaSide;
  perspectiveRule: MediaPerspective;
  requireApproval: boolean;
  lastUsedAt?: string;
}

export type GuestGrantSummary = Omit<
  GuestUploadGrant,
  "passcodeSalt" | "passcodeHash"
> & {
  status: GuestGrantStatus;
  remainingFiles: number;
  remainingMs: number;
};

export interface MediaItem {
  id: string;
  sectionId: string;
  kind: MediaKind;
  title: string;
  caption: string;
  alt: string;
  url: string;
  thumbnailUrl: string;
  aspectRatio: "landscape" | "portrait" | "square" | "wide";
  order: number;
  visible: boolean;
  side: MediaSide;
  perspective: MediaPerspective;
  storageProvider: MediaStorageProviderId;
  storageKey?: string;
  streamUid?: string;
  durationSeconds?: number;
  credit?: string;
  capturedAt?: string;
  featured?: boolean;
  approvalStatus?: MediaApprovalStatus;
  uploadedByGuestId?: string;
  uploadedByGuestName?: string;
  createdAt: string;
}

export interface SiteSettings {
  coupleNames: string;
  eventDate: string;
  location: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroOverlayOpacity: number;
  footerNote: string;
}

export interface GalleryData {
  settings: SiteSettings;
  audioSettings: AudioSettings;
  audioTracks: AudioTrack[];
  sections: WeddingSection[];
  media: MediaItem[];
  guestGrants?: GuestUploadGrant[];
}

export interface GalleryFilterState {
  side: MediaSide;
  perspective: MediaPerspective;
}

export interface StorageAdapterStatus {
  provider: MediaStorageProviderId;
  label: string;
  configured: boolean;
  active: boolean;
  missingEnvVars: string[];
  summary: string;
  capabilities: {
    directUpload: boolean;
    presignedUpload: boolean;
    videoStreaming: boolean;
  };
  endpointPreview?: string;
}
