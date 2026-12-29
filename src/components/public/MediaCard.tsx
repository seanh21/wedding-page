"use client";

import { Film, Play } from "lucide-react";
import {
  formatDuration,
  formatPerspectiveLabel,
  formatSideLabel,
} from "@/lib/filters";
import type { MediaItem } from "@/types/gallery";

interface MediaCardProps {
  item: MediaItem;
  featured?: boolean;
  onSelect: (item: MediaItem) => void;
}

export function MediaCard({ item, featured = false, onSelect }: MediaCardProps) {
  return (
    <button
      id={`media-card-${item.id}`}
      type="button"
      className="media-card"
      data-aspect={item.aspectRatio}
      data-featured={featured ? "true" : "false"}
      onClick={() => onSelect(item)}
      aria-label={`Open ${item.title} (${item.kind})`}
    >
      <div className="media-frame">
        <img
          src={item.thumbnailUrl || item.url}
          alt={item.alt || item.title}
          className="media-img"
          loading="lazy"
        />

        {item.kind === "video" && (
          <>
            <span className="video-duration-badge">
              <Film size={12} />
              {formatDuration(item.durationSeconds)}
            </span>
            <div className="video-overlay-indicator" aria-hidden="true">
              <span className="video-play-circle">
                <Play size={22} fill="currentColor" style={{ marginLeft: 2 }} />
              </span>
            </div>
          </>
        )}
      </div>

      <div className="media-card-meta">
        <div className="media-card-top">
          <h3 className="media-card-title">{item.title}</h3>
          <div className="media-card-tags">
            <span className="meta-pill">{formatSideLabel(item.side)}</span>
            <span className="meta-pill">{formatPerspectiveLabel(item.perspective)}</span>
          </div>
        </div>
        {item.caption && <p className="media-card-caption">{item.caption}</p>}
      </div>
    </button>
  );
}
