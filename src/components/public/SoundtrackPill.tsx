"use client";

import { Music, Pause, Play, VolumeX } from "lucide-react";

interface SoundtrackPillProps {
  surface: "light" | "dark";
  enabled: boolean;
  isPlaying: boolean;
  isCrossfading: boolean;
  isDucked: boolean;
  trackTitle: string | null;
  contextLabel: string;
  dockVisible: boolean;
  onToggle: () => void;
}

export function SoundtrackPill({
  surface,
  enabled,
  isPlaying,
  isCrossfading,
  isDucked,
  trackTitle,
  contextLabel,
  dockVisible,
  onToggle,
}: SoundtrackPillProps) {
  const showEq = enabled && isPlaying && !isDucked && Boolean(trackTitle);
  const subtitle = !trackTitle
    ? "Silent chapter"
    : isDucked
      ? "Paused for film"
      : isCrossfading
        ? "Crossfading…"
        : enabled
          ? contextLabel
          : "Play soundtrack";

  return (
    <button
      id="soundtrack-pill"
      type="button"
      className="soundtrack-pill"
      data-surface={surface}
      data-playing={showEq ? "true" : "false"}
      data-dock-visible={dockVisible ? "true" : "false"}
      aria-label={
        enabled
          ? `Pause soundtrack${trackTitle ? `: ${trackTitle}` : ""}`
          : `Play soundtrack${trackTitle ? `: ${trackTitle}` : ""}`
      }
      aria-pressed={enabled}
      onClick={onToggle}
    >
      <span className="soundtrack-pill-icon" aria-hidden="true">
        {showEq ? (
          <span className="soundtrack-eq">
            <span />
            <span />
            <span />
          </span>
        ) : !trackTitle ? (
          <VolumeX size={15} />
        ) : enabled ? (
          <Pause size={14} />
        ) : (
          <Play size={14} style={{ marginLeft: 1 }} />
        )}
      </span>

      <span className="soundtrack-pill-text">
        <span className="soundtrack-pill-title">
          {trackTitle || "Soundtrack"}
        </span>
        <span className="soundtrack-pill-sub">
          <Music size={10} aria-hidden="true" />
          {subtitle}
        </span>
      </span>
    </button>
  );
}
