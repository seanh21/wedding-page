"use client";

import { ChevronDown } from "lucide-react";
import type { SiteSettings, WeddingSection } from "@/types/gallery";

interface HeroChapterPreview {
  section: WeddingSection;
  thumbnailUrl: string;
  count: number;
}

interface HeroShowcaseProps {
  settings: SiteSettings;
  previews: HeroChapterPreview[];
  onNavigateSection: (slug: string) => void;
}

export function HeroShowcase({
  settings,
  previews,
  onNavigateSection,
}: HeroShowcaseProps) {
  const firstSlug = previews[0]?.section.slug;
  const overlayAlpha = Math.min(0.85, Math.max(0.15, settings.heroOverlayOpacity ?? 0.42));

  return (
    <header id="hero-showcase" className="hero-showcase">
      <img
        src={settings.heroImageUrl}
        alt={`${settings.coupleNames} wedding ceremony garden`}
        className="hero-bg-image"
      />
      <div
        className="hero-scrim"
        style={{
          background: `linear-gradient(180deg, rgba(18, 15, 12, ${overlayAlpha + 0.1}) 0%, rgba(18, 15, 12, ${overlayAlpha * 0.65}) 42%, rgba(18, 15, 12, ${Math.min(0.88, overlayAlpha + 0.32)}) 100%)`,
        }}
      />

      <div className="hero-inner">
        <p className="hero-date-location">
          {settings.eventDate} &nbsp;·&nbsp; {settings.location}
        </p>
        <h1 className="hero-title">{settings.heroTitle || settings.coupleNames}</h1>
        <div className="hero-divider" aria-hidden="true" />
        <p className="hero-subtitle">{settings.heroSubtitle}</p>
      </div>

      <div className="hero-story-strip">
        {previews.length > 0 && (
          <div className="hero-chapter-rail" aria-label="Wedding day chapters preview">
            {previews.slice(0, 5).map(({ section, thumbnailUrl }, index) => (
              <button
                key={section.id}
                id={`hero-chapter-card-${section.slug}`}
                type="button"
                className="hero-chapter-card"
                onClick={() => onNavigateSection(section.slug)}
              >
                <img
                  src={thumbnailUrl}
                  alt={section.title}
                  className="hero-chapter-thumb"
                />
                <span className="hero-chapter-info">
                  <span className="hero-chapter-index">
                    Chapter {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="hero-chapter-name">{section.title}</span>
                </span>
              </button>
            ))}
          </div>
        )}

        {firstSlug && (
          <button
            id="hero-scroll-cue-btn"
            type="button"
            className="hero-scroll-cue"
            onClick={() => onNavigateSection(firstSlug)}
          >
            <span>Explore the day</span>
            <ChevronDown size={15} />
          </button>
        )}
      </div>
    </header>
  );
}
