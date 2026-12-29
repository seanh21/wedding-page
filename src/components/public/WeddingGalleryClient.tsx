"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  flattenVisibleFilteredMedia,
  getSectionMedia,
  getSortedSections,
} from "@/lib/filters";
import type {
  GalleryData,
  GalleryFilterState,
  MediaItem,
  MediaPerspective,
  MediaSide,
} from "@/types/gallery";
import { FilterDock } from "./FilterDock";
import { GallerySection } from "./GallerySection";
import { HamburgerMenu } from "./HamburgerMenu";
import { HeroShowcase } from "./HeroShowcase";
import { LightboxModal } from "./LightboxModal";

interface WeddingGalleryClientProps {
  initialData: GalleryData;
}

export function WeddingGalleryClient({ initialData }: WeddingGalleryClientProps) {
  const [filters, setFilters] = useState<GalleryFilterState>({
    side: "both",
    perspective: "both",
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [dockVisible, setDockVisible] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState<string | null>("hero");
  const [hamburgerSurface, setHamburgerSurface] = useState<"light" | "dark">("dark");
  const [lightboxItemId, setLightboxItemId] = useState<string | null>(null);

  const visibleSections = useMemo(
    () => getSortedSections(initialData.sections, false),
    [initialData.sections]
  );

  const sectionMediaMap = useMemo(() => {
    const map = new Map<string, MediaItem[]>();
    for (const section of visibleSections) {
      map.set(section.id, getSectionMedia(initialData.media, section.id, filters, false));
    }
    return map;
  }, [initialData.media, visibleSections, filters]);

  const flattenedItems = useMemo(
    () => flattenVisibleFilteredMedia(visibleSections, initialData.media, filters),
    [visibleSections, initialData.media, filters]
  );

  const sectionTitles = useMemo(() => {
    const titles: Record<string, string> = {};
    for (const section of visibleSections) {
      titles[section.id] = section.title;
    }
    return titles;
  }, [visibleSections]);

  const heroPreviews = useMemo(() => {
    return visibleSections.map((section) => {
      const allInSection = getSectionMedia(
        initialData.media,
        section.id,
        undefined,
        false
      );
      const firstThumb =
        allInSection[0]?.thumbnailUrl ||
        allInSection[0]?.url ||
        initialData.settings.heroImageUrl;
      return {
        section,
        thumbnailUrl: firstThumb,
        count: allInSection.length,
      };
    });
  }, [initialData.media, initialData.settings.heroImageUrl, visibleSections]);

  const activeLightboxIndex = useMemo(() => {
    if (!lightboxItemId) return null;
    const idx = flattenedItems.findIndex((item) => item.id === lightboxItemId);
    return idx >= 0 ? idx : null;
  }, [flattenedItems, lightboxItemId]);

  const handleNavigateSection = useCallback((slug: string) => {
    if (slug === "top") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const target = document.getElementById(`section-${slug}`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilters({ side: "both", perspective: "both" });
  }, []);

  const handleSetSide = useCallback((side: MediaSide) => {
    setFilters((prev) => ({ ...prev, side }));
  }, []);

  const handleSetPerspective = useCallback((perspective: MediaPerspective) => {
    setFilters((prev) => ({ ...prev, perspective }));
  }, []);

  // Track scroll position to reveal FilterDock past hero and adapt hamburger button surface
  useEffect(() => {
    const handleScroll = () => {
      const heroEl = document.getElementById("hero-showcase");
      const heroBottom = heroEl ? heroEl.getBoundingClientRect().bottom : 0;
      setDockVisible(heroBottom < window.innerHeight * 0.45);

      const probeY = 42; // vertical center of top-right hamburger icon
      if (heroBottom > probeY) {
        setActiveSectionId("hero");
        setHamburgerSurface("dark");
        return;
      }

      const sectionEls = Array.from(
        document.querySelectorAll<HTMLElement>("[data-section-id]")
      );
      for (const el of sectionEls) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= probeY && rect.bottom > probeY) {
          const id = el.getAttribute("data-section-id");
          const theme = el.getAttribute("data-theme") === "light" ? "light" : "dark";
          setActiveSectionId(id);
          setHamburgerSurface(theme);
          return;
        }
      }
      setHamburgerSurface("dark");
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll);
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, [visibleSections]);

  const hasActiveFilters = filters.side !== "both" || filters.perspective !== "both";

  const drawerSections = visibleSections.map((section) => ({
    ...section,
    itemCount: sectionMediaMap.get(section.id)?.length ?? 0,
  }));

  return (
    <div className="public-shell">
      {/* Strictly ONLY a hamburger icon floats on the landing viewport */}
      <HamburgerMenu
        open={menuOpen}
        onToggle={() => setMenuOpen((prev) => !prev)}
        onClose={() => setMenuOpen(false)}
        coupleNames={initialData.settings.coupleNames}
        eventDate={initialData.settings.eventDate}
        sections={drawerSections}
        activeSectionId={activeSectionId}
        buttonSurface={hamburgerSurface}
        filters={filters}
        onChangeSide={handleSetSide}
        onChangePerspective={handleSetPerspective}
        onNavigateSection={handleNavigateSection}
      />

      <main>
        <HeroShowcase
          settings={initialData.settings}
          previews={heroPreviews}
          onNavigateSection={handleNavigateSection}
        />

        {visibleSections.map((section, idx) => (
          <GallerySection
            key={section.id}
            section={section}
            index={idx}
            items={sectionMediaMap.get(section.id) ?? []}
            onSelectMedia={(item) => setLightboxItemId(item.id)}
            onResetFilters={handleResetFilters}
            hasActiveFilters={hasActiveFilters}
          />
        ))}
      </main>

      <footer className="public-footer">
        <div className="public-footer-inner">
          <p className="footer-couple">{initialData.settings.coupleNames}</p>
          <p className="footer-note">{initialData.settings.footerNote}</p>
          <div className="footer-links">
            <button
              type="button"
              className="footer-link"
              style={{ background: "none", border: "none", cursor: "pointer", padding: 0, font: "inherit" }}
              onClick={() => handleNavigateSection("top")}
            >
              Back to top
            </button>
            <Link href="/admin" className="footer-link">
              Admin Studio
            </Link>
          </div>
        </div>
      </footer>

      <FilterDock
        visible={dockVisible}
        filters={filters}
        matchCount={flattenedItems.length}
        onChangeSide={handleSetSide}
        onChangePerspective={handleSetPerspective}
        onReset={handleResetFilters}
      />

      <LightboxModal
        items={flattenedItems}
        activeIndex={activeLightboxIndex}
        sectionTitles={sectionTitles}
        onClose={() => setLightboxItemId(null)}
        onNavigate={(nextIdx) => {
          const next = flattenedItems[nextIdx];
          if (next) setLightboxItemId(next.id);
        }}
      />
    </div>
  );
}
