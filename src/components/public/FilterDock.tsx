"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, RotateCcw, SlidersHorizontal } from "lucide-react";
import type {
  GalleryFilterState,
  MediaPerspective,
  MediaSide,
} from "@/types/gallery";

interface FilterDockProps {
  visible: boolean;
  filters: GalleryFilterState;
  matchCount: number;
  onChangeSide: (side: MediaSide) => void;
  onChangePerspective: (perspective: MediaPerspective) => void;
  onReset: () => void;
}

const SIDE_OPTIONS: Array<{ value: MediaSide; label: string }> = [
  { value: "both", label: "Both" },
  { value: "bride", label: "Bride's Side" },
  { value: "groom", label: "Groom's Side" },
];

const PERSPECTIVE_OPTIONS: Array<{ value: MediaPerspective; label: string }> = [
  { value: "both", label: "Both" },
  { value: "main-event", label: "Main Event" },
  { value: "guest-view", label: "Guest View" },
];

export function FilterDock({
  visible,
  filters,
  matchCount,
  onChangeSide,
  onChangePerspective,
  onReset,
}: FilterDockProps) {
  const [collapsed, setCollapsed] = useState(true);
  const isFiltered = filters.side !== "both" || filters.perspective !== "both";

  return (
    <div
      id="floating-filter-dock"
      className="filter-dock"
      data-visible={visible ? "true" : "false"}
      data-collapsed={collapsed ? "true" : "false"}
      role="region"
      aria-label="Gallery view filters"
    >
      <button
        type="button"
        className="dock-mobile-toggle"
        onClick={() => setCollapsed((prev) => !prev)}
        aria-expanded={!collapsed}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
          <SlidersHorizontal size={14} />
          Filters {isFiltered ? "(Active)" : ""}
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", color: "var(--bronze)" }}>
          {matchCount} {matchCount === 1 ? "moment" : "moments"}
          {collapsed ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </span>
      </button>

      <div className="dock-expanded-content">
        <div className="dock-group">
          <span className="dock-label">Side</span>
          <div className="dock-pills" role="group" aria-label="Filter by bride or groom side">
            {SIDE_OPTIONS.map((option) => (
              <button
                key={option.value}
                id={`filter-side-${option.value}`}
                type="button"
                className="dock-pill-btn"
                data-active={filters.side === option.value ? "true" : "false"}
                aria-pressed={filters.side === option.value}
                onClick={() => onChangeSide(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <span className="dock-divider" aria-hidden="true" />

        <div className="dock-group">
          <span className="dock-label">View</span>
          <div className="dock-pills" role="group" aria-label="Filter by main event or guest view">
            {PERSPECTIVE_OPTIONS.map((option) => (
              <button
                key={option.value}
                id={`filter-perspective-${option.value}`}
                type="button"
                className="dock-pill-btn"
                data-active={filters.perspective === option.value ? "true" : "false"}
                aria-pressed={filters.perspective === option.value}
                onClick={() => onChangePerspective(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <span className="dock-divider" aria-hidden="true" />

        <div className="dock-meta">
          <span id="filter-match-count" className="dock-count">
            {matchCount} {matchCount === 1 ? "moment" : "moments"}
          </span>
          {isFiltered && (
            <button
              id="filter-reset-btn"
              type="button"
              className="dock-reset-btn"
              title="Reset filters to Both"
              aria-label="Reset filters"
              onClick={onReset}
            >
              <RotateCcw size={13} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
