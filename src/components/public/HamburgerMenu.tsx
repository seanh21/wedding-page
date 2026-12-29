"use client";

import { useEffect } from "react";
import Link from "next/link";
import {
  Menu,
  Music,
  Pause,
  Play,
  Settings2,
  Volume2,
  X,
} from "lucide-react";
import type {
  GalleryFilterState,
  MediaPerspective,
  MediaSide,
  WeddingSection,
} from "@/types/gallery";

interface DrawerSoundtrackState {
  available: boolean;
  enabled: boolean;
  isPlaying: boolean;
  isCrossfading: boolean;
  trackTitle: string | null;
  trackArtist?: string;
  contextLabel: string;
  volume: number;
  onToggle: () => void;
  onChangeVolume: (volume: number) => void;
}

interface HamburgerMenuProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  coupleNames: string;
  eventDate: string;
  sections: Array<WeddingSection & { itemCount: number }>;
  activeSectionId: string | null;
  buttonSurface: "light" | "dark";
  filters: GalleryFilterState;
  soundtrack: DrawerSoundtrackState;
  onChangeSide: (side: MediaSide) => void;
  onChangePerspective: (perspective: MediaPerspective) => void;
  onNavigateSection: (slug: string) => void;
}

const SIDE_OPTIONS: Array<{ value: MediaSide; label: string }> = [
  { value: "bride", label: "Bride's" },
  { value: "both", label: "Both" },
  { value: "groom", label: "Groom's" },
];

const PERSPECTIVE_OPTIONS: Array<{ value: MediaPerspective; label: string }> = [
  { value: "main-event", label: "Main Event" },
  { value: "both", label: "Both" },
  { value: "guest-view", label: "Guest View" },
];

export function HamburgerMenu({
  open,
  onToggle,
  onClose,
  coupleNames,
  eventDate,
  sections,
  activeSectionId,
  buttonSurface,
  filters,
  soundtrack,
  onChangeSide,
  onChangePerspective,
  onNavigateSection,
}: HamburgerMenuProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  return (
    <>
      <button
        id="hamburger-menu-btn"
        type="button"
        className="hamburger-btn"
        data-surface={buttonSurface}
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={open}
        aria-controls="wedding-nav-drawer"
        onClick={onToggle}
      >
        {open ? <X size={21} strokeWidth={1.7} /> : <Menu size={21} strokeWidth={1.7} />}
      </button>

      <div
        className="drawer-backdrop"
        data-open={open ? "true" : "false"}
        onClick={onClose}
        aria-hidden={!open}
      />

      <aside
        id="wedding-nav-drawer"
        className="nav-drawer"
        data-open={open ? "true" : "false"}
        role="dialog"
        aria-modal="true"
        aria-label="Wedding chapters navigation"
        aria-hidden={!open}
      >
        <div className="nav-drawer-header">
          <div className="nav-drawer-brand">
            <span className="nav-drawer-eyebrow">{eventDate}</span>
            <span className="nav-drawer-title">{coupleNames}</span>
          </div>
          <button
            id="drawer-close-btn"
            type="button"
            className="icon-circle-btn"
            aria-label="Close menu"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="nav-drawer-body">
          <nav aria-label="Wedding sections">
            <div className="drawer-section-label">Chapters</div>
            <ul className="drawer-nav-list">
              <li>
                <button
                  type="button"
                  className="drawer-nav-link"
                  data-active={activeSectionId === "hero" ? "true" : "false"}
                  onClick={() => {
                    onNavigateSection("top");
                    onClose();
                  }}
                >
                  <span className="drawer-chapter-num">00</span>
                  <span className="drawer-chapter-text">
                    <span className="drawer-chapter-title">Overview</span>
                    <span className="drawer-chapter-meta">Landing showcase</span>
                  </span>
                  <span className="drawer-chapter-count">↑</span>
                </button>
              </li>

              {sections.map((section, idx) => (
                <li key={section.id}>
                  <button
                    id={`drawer-nav-${section.slug}`}
                    type="button"
                    className="drawer-nav-link"
                    data-active={activeSectionId === section.id ? "true" : "false"}
                    onClick={() => {
                      onNavigateSection(section.slug);
                      onClose();
                    }}
                  >
                    <span className="drawer-chapter-num">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="drawer-chapter-text">
                      <span className="drawer-chapter-title">{section.title}</span>
                      <span className="drawer-chapter-meta">{section.eyebrow}</span>
                    </span>
                    <span className="drawer-chapter-count">{section.itemCount}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {soundtrack.available && (
            <div className="drawer-soundtrack-card" id="drawer-soundtrack-card">
              <div className="drawer-section-label" style={{ marginBottom: "0.65rem" }}>
                Soundtrack
              </div>
              <div className="drawer-soundtrack-row">
                <button
                  id="drawer-soundtrack-toggle"
                  type="button"
                  className="icon-circle-btn"
                  aria-label={soundtrack.enabled ? "Pause soundtrack" : "Play soundtrack"}
                  onClick={soundtrack.onToggle}
                >
                  {soundtrack.enabled && soundtrack.isPlaying ? (
                    <Pause size={15} />
                  ) : (
                    <Play size={15} style={{ marginLeft: 1 }} />
                  )}
                </button>
                <div className="drawer-soundtrack-meta">
                  <span className="drawer-soundtrack-title">
                    <Music size={12} aria-hidden="true" />
                    {soundtrack.trackTitle || "Silent chapter"}
                  </span>
                  <span className="drawer-soundtrack-sub">
                    {soundtrack.isCrossfading
                      ? "Smooth crossfade…"
                      : soundtrack.trackArtist
                        ? `${soundtrack.trackArtist} · ${soundtrack.contextLabel}`
                        : soundtrack.contextLabel}
                  </span>
                </div>
              </div>
              <div className="drawer-soundtrack-volume">
                <Volume2 size={14} color="var(--muted-stone)" aria-hidden="true" />
                <input
                  id="drawer-soundtrack-volume"
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  aria-label="Soundtrack volume"
                  value={soundtrack.volume}
                  onChange={(e) => soundtrack.onChangeVolume(Number(e.target.value))}
                />
                <span className="drawer-volume-readout">
                  {Math.round(soundtrack.volume * 100)}%
                </span>
              </div>
            </div>
          )}

          <div className="drawer-filters">
            <div className="drawer-section-label" style={{ marginBottom: 0 }}>
              Filter Gallery
            </div>

            <div className="segmented-group">
              <span className="segmented-label">Side</span>
              <div className="segmented-track" role="group" aria-label="Filter by wedding side">
                {SIDE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className="segmented-btn"
                    data-active={filters.side === option.value ? "true" : "false"}
                    onClick={() => onChangeSide(option.value)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="segmented-group">
              <span className="segmented-label">Perspective</span>
              <div className="segmented-track" role="group" aria-label="Filter by event perspective">
                {PERSPECTIVE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className="segmented-btn"
                    data-active={filters.perspective === option.value ? "true" : "false"}
                    onClick={() => onChangePerspective(option.value)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="nav-drawer-footer">
          <Link
            href="/upload"
            className="drawer-admin-link"
            id="drawer-guest-upload-link"
            style={{ color: "var(--muted-stone)" }}
          >
            Guest Upload
          </Link>
          <Link href="/admin" className="drawer-admin-link" id="drawer-admin-link">
            <Settings2 size={15} />
            Admin Studio
          </Link>
        </div>
      </aside>
    </>
  );
}
