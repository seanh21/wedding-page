"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AudioCrossfadeEngine,
  type AudioEngineSnapshot,
} from "@/lib/audio-engine";
import {
  flattenVisibleFilteredMedia,
  getSectionMedia,
  getSortedSections,
} from "@/lib/filters";
import type {
  AudioTrack,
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
import { SoundtrackPill } from "./SoundtrackPill";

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
  const [audioZoneId, setAudioZoneId] = useState<string>("hero");
  const [hamburgerSurface, setHamburgerSurface] = useState<"light" | "dark">("dark");
  const [lightboxItemId, setLightboxItemId] = useState<string | null>(null);

  const audioSettings = initialData.audioSettings;
  const audioTracks = initialData.audioTracks;

  const [audioState, setAudioState] = useState<AudioEngineSnapshot>({
    enabled: false,
    isPlaying: false,
    isCrossfading: false,
    isDucked: false,
    autoplayBlocked: false,
    activeTrackId: null,
    volume: audioSettings?.defaultVolume ?? 0.55,
    crossfadeMs: audioSettings?.crossfadeMs ?? 1600,
  });

  const engineRef = useRef<AudioCrossfadeEngine | null>(null);

  const visibleSections = useMemo(
    () => getSortedSections(initialData.sections, false),
    [initialData.sections]
  );

  const trackById = useMemo(() => {
    const map = new Map<string, AudioTrack>();
    for (const track of audioTracks ?? []) {
      map.set(track.id, track);
    }
    return map;
  }, [audioTracks]);

  const universalTrackId = audioSettings?.universalTrackId ?? null;
  const universalTrack = useMemo(() => {
    if (!universalTrackId) return null;
    return trackById.get(universalTrackId) ?? null;
  }, [universalTrackId, trackById]);

  const resolvedAudio = useMemo(() => {
    if (audioZoneId === "hero" || audioZoneId === "footer") {
      return {
        track: universalTrack,
        contextLabel: universalTrack ? "Universal" : "No universal song",
      };
    }
    const section = visibleSections.find((s) => s.id === audioZoneId);
    if (!section) {
      return {
        track: universalTrack,
        contextLabel: universalTrack ? "Universal" : "No soundtrack",
      };
    }
    if (section.audioTrackId === "none") {
      return { track: null, contextLabel: section.title };
    }
    if (section.audioTrackId) {
      const custom = trackById.get(section.audioTrackId);
      if (custom) {
        return { track: custom, contextLabel: section.title };
      }
    }
    return {
      track: universalTrack,
      contextLabel: universalTrack ? "Universal" : "No soundtrack",
    };
  }, [audioZoneId, trackById, universalTrack, visibleSections]);

  const hasAnySoundtrack =
    Boolean(audioSettings?.enabled) && (audioTracks?.length ?? 0) > 0;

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

  const activeLightboxItem =
    activeLightboxIndex !== null ? flattenedItems[activeLightboxIndex] ?? null : null;

  // Create and subscribe to AudioCrossfadeEngine lifecycle
  useEffect(() => {
    if (!hasAnySoundtrack) return;
    const engine = new AudioCrossfadeEngine({
      volume: audioSettings.defaultVolume,
      crossfadeMs: audioSettings.crossfadeMs,
    });
    engineRef.current = engine;
    const unsubscribe = engine.subscribe((snap) => {
      setAudioState(snap);
    });
    return () => {
      unsubscribe();
      engine.destroy();
      engineRef.current = null;
    };
  }, [hasAnySoundtrack, audioSettings.crossfadeMs, audioSettings.defaultVolume]);

  // Debounce section audio changes while rapidly scrolling so fades feel effortless
  useEffect(() => {
    if (!hasAnySoundtrack) return;
    const timer = window.setTimeout(() => {
      void engineRef.current?.setDesiredTrack(resolvedAudio.track);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [hasAnySoundtrack, resolvedAudio.track]);

  // Duck soundtrack when viewing a video inside the Lightbox modal
  useEffect(() => {
    if (!hasAnySoundtrack) return;
    void engineRef.current?.setDucked(activeLightboxItem?.kind === "video");
  }, [hasAnySoundtrack, activeLightboxItem?.kind]);

  const handleToggleSoundtrack = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    void engine.setDesiredTrack(resolvedAudio.track).then(() => engine.toggle());
  }, [resolvedAudio.track]);

  const handleChangeVolume = useCallback((volume: number) => {
    engineRef.current?.setVolume(volume);
  }, []);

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

  // Track scroll position to reveal FilterDock, adapt hamburger surface, and update audio zone
  useEffect(() => {
    const handleScroll = () => {
      const heroEl = document.getElementById("hero-showcase");
      const heroBottom = heroEl ? heroEl.getBoundingClientRect().bottom : 0;
      setDockVisible(heroBottom < window.innerHeight * 0.45);

      const probeY = 42; // vertical center of top-right hamburger icon
      const sectionEls = Array.from(
        document.querySelectorAll<HTMLElement>("[data-section-id]")
      );

      // Update top-right chrome surface & active drawer highlight
      if (heroBottom > probeY) {
        setActiveSectionId("hero");
        setHamburgerSurface("dark");
      } else {
        let matched = false;
        for (const el of sectionEls) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= probeY && rect.bottom > probeY) {
            const id = el.getAttribute("data-section-id");
            const theme = el.getAttribute("data-theme") === "light" ? "light" : "dark";
            setActiveSectionId(id);
            setHamburgerSurface(theme);
            matched = true;
            break;
          }
        }
        if (!matched) setHamburgerSurface("dark");
      }

      // Update soundtrack zone using viewport midpoint for natural crossfade timing
      const audioProbeY = window.innerHeight * 0.42;
      if (heroBottom > audioProbeY) {
        setAudioZoneId("hero");
        return;
      }
      for (const el of sectionEls) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= audioProbeY && rect.bottom > audioProbeY) {
          const id = el.getAttribute("data-section-id");
          if (id) {
            setAudioZoneId(id);
            return;
          }
        }
      }
      setAudioZoneId("footer");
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

  const soundtrackLabel = resolvedAudio.track?.title ?? null;

  return (
    <div className="public-shell">
      {/* Strictly ONLY a hamburger icon floats in the top chrome on the landing viewport */}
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
        soundtrack={{
          available: hasAnySoundtrack,
          enabled: audioState.enabled,
          isPlaying: audioState.isPlaying,
          isCrossfading: audioState.isCrossfading,
          trackTitle: soundtrackLabel,
          trackArtist: resolvedAudio.track?.artist,
          contextLabel: resolvedAudio.contextLabel,
          volume: audioState.volume,
          onToggle: handleToggleSoundtrack,
          onChangeVolume: handleChangeVolume,
        }}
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

        {visibleSections.map((section, idx) => {
          const assignedTrack =
            section.audioTrackId && section.audioTrackId !== "none"
              ? trackById.get(section.audioTrackId)
              : undefined;
          const customTrackTitle =
            assignedTrack && assignedTrack.id !== universalTrack?.id
              ? assignedTrack.title
              : undefined;

          return (
            <GallerySection
              key={section.id}
              section={section}
              index={idx}
              items={sectionMediaMap.get(section.id) ?? []}
              customTrackTitle={customTrackTitle}
              onSelectMedia={(item) => setLightboxItemId(item.id)}
              onResetFilters={handleResetFilters}
              hasActiveFilters={hasActiveFilters}
            />
          );
        })}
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

      {hasAnySoundtrack && (
        <SoundtrackPill
          surface={hamburgerSurface}
          enabled={audioState.enabled}
          isPlaying={audioState.isPlaying}
          isCrossfading={audioState.isCrossfading}
          isDucked={audioState.isDucked}
          trackTitle={soundtrackLabel}
          contextLabel={resolvedAudio.contextLabel}
          dockVisible={dockVisible}
          onToggle={handleToggleSoundtrack}
        />
      )}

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
