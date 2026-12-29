"use client";

import type { CSSProperties } from "react";
import { Music } from "lucide-react";
import type { MediaItem, WeddingSection } from "@/types/gallery";
import { MediaCard } from "./MediaCard";

interface GallerySectionProps {
  section: WeddingSection;
  index: number;
  items: MediaItem[];
  customTrackTitle?: string;
  onSelectMedia: (item: MediaItem) => void;
  onResetFilters: () => void;
  hasActiveFilters: boolean;
}

export function GallerySection({
  section,
  index,
  items,
  customTrackTitle,
  onSelectMedia,
  onResetFilters,
  hasActiveFilters,
}: GallerySectionProps) {
  const { background } = section;
  const sectionStyle: CSSProperties = {};

  if (background.type === "gradient" && background.gradient) {
    sectionStyle.background = background.gradient;
  } else {
    sectionStyle.backgroundColor =
      background.color || (background.theme === "dark" ? "#1C1917" : "#FAF6F0");
  }

  const overlayOpacity =
    typeof background.overlayOpacity === "number"
      ? background.overlayOpacity
      : background.theme === "dark"
        ? 0.68
        : 0.72;

  const overlayColor =
    background.theme === "dark"
      ? `rgba(22, 19, 16, ${overlayOpacity})`
      : `rgba(250, 246, 240, ${overlayOpacity})`;

  return (
    <section
      id={`section-${section.slug}`}
      data-section-id={section.id}
      data-theme={background.theme}
      data-bg-type={background.type}
      className="wedding-section"
      style={sectionStyle}
      aria-labelledby={`heading-${section.id}`}
    >
      {background.type === "image" && background.imageUrl && (
        <>
          <div
            className="section-bg-media"
            style={{ backgroundImage: `url("${background.imageUrl}")` }}
            aria-hidden="true"
          />
          <div
            className="section-bg-overlay"
            style={{ backgroundColor: overlayColor }}
            aria-hidden="true"
          />
        </>
      )}

      {/* Sticky Section Header — pins cleanly at top as user scrolls within this section */}
      <div className="section-sticky-header">
        <div className="section-sticky-inner">
          <div className="section-sticky-left">
            <span className="section-eyebrow">
              {section.eyebrow || `Chapter ${String(index + 1).padStart(2, "0")}`}
            </span>
            <h2 id={`heading-${section.id}`} className="section-title">
              {section.title}
            </h2>
          </div>
          <div className="section-sticky-right">
            {customTrackTitle && (
              <span className="section-audio-tag" title={`Section track: ${customTrackTitle}`}>
                <Music size={11} aria-hidden="true" />
                {customTrackTitle}
              </span>
            )}
            <span className="section-count-badge">
              {items.length} {items.length === 1 ? "moment" : "moments"}
            </span>
          </div>
        </div>
      </div>

      <div className="section-content">
        {section.subtitle && (
          <p className="section-subtitle">{section.subtitle}</p>
        )}

        {items.length > 0 ? (
          <div className="media-grid" data-layout={section.layout}>
            {items.map((item, itemIdx) => (
              <MediaCard
                key={item.id}
                item={item}
                featured={
                  (section.layout === "editorial" || section.layout === "grid") &&
                  Boolean(item.featured) &&
                  itemIdx === 0 &&
                  items.length > 1
                }
                onSelect={onSelectMedia}
              />
            ))}
          </div>
        ) : (
          <div className="section-empty-state">
            <h3 className="section-empty-title">No moments match this filter</h3>
            <p className="section-empty-desc">
              {hasActiveFilters
                ? "Try switching Side or View back to Both to see every photo and film from this chapter."
                : "New moments for this chapter will appear here once published from the Admin Studio."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                className="section-reset-btn"
                onClick={onResetFilters}
              >
                Show Both Sides &amp; Views
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
