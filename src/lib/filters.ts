import type {
  GalleryFilterState,
  MediaItem,
  MediaPerspective,
  MediaSide,
  WeddingSection,
} from "@/types/gallery";

export function matchesSide(itemSide: MediaSide, filter: MediaSide): boolean {
  if (filter === "both") return true;
  return itemSide === "both" || itemSide === filter;
}

export function matchesPerspective(
  itemPerspective: MediaPerspective,
  filter: MediaPerspective
): boolean {
  if (filter === "both") return true;
  return itemPerspective === "both" || itemPerspective === filter;
}

export function matchesFilters(
  item: MediaItem,
  filters: GalleryFilterState
): boolean {
  return (
    matchesSide(item.side, filters.side) &&
    matchesPerspective(item.perspective, filters.perspective)
  );
}

export function getSortedSections(
  sections: WeddingSection[],
  includeHidden = false
): WeddingSection[] {
  return [...sections]
    .filter((section) => includeHidden || section.visible)
    .sort((a, b) => a.order - b.order);
}

export function getSectionMedia(
  media: MediaItem[],
  sectionId: string,
  filters?: GalleryFilterState,
  includeHidden = false
): MediaItem[] {
  return [...media]
    .filter((item) => item.sectionId === sectionId)
    .filter((item) => includeHidden || item.visible)
    .filter((item) => (filters ? matchesFilters(item, filters) : true))
    .sort((a, b) => a.order - b.order);
}

export function flattenVisibleFilteredMedia(
  sections: WeddingSection[],
  media: MediaItem[],
  filters: GalleryFilterState
): MediaItem[] {
  const orderedSections = getSortedSections(sections, false);
  const result: MediaItem[] = [];
  for (const section of orderedSections) {
    result.push(...getSectionMedia(media, section.id, filters, false));
  }
  return result;
}

export function formatSideLabel(side: MediaSide): string {
  if (side === "bride") return "Bride's Side";
  if (side === "groom") return "Groom's Side";
  return "Both Sides";
}

export function formatPerspectiveLabel(perspective: MediaPerspective): string {
  if (perspective === "main-event") return "Main Event";
  if (perspective === "guest-view") return "Guest View";
  return "Main & Guest";
}

export function formatDuration(seconds?: number): string {
  if (!seconds || Number.isNaN(seconds)) return "0:05";
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}
