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
}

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
  sections: WeddingSection[];
  media: MediaItem[];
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
