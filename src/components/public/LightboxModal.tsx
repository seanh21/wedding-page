"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { formatPerspectiveLabel, formatSideLabel } from "@/lib/filters";
import type { MediaItem } from "@/types/gallery";

interface LightboxModalProps {
  items: MediaItem[];
  activeIndex: number | null;
  sectionTitles: Record<string, string>;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.5;

export function LightboxModal({
  items,
  activeIndex,
  sectionTitles,
  onClose,
  onNavigate,
}: LightboxModalProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(
    null
  );
  const touchStartXRef = useRef<number | null>(null);

  const currentItem =
    activeIndex !== null && activeIndex >= 0 && activeIndex < items.length
      ? items[activeIndex]
      : null;

  const resetTransform = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setIsDragging(false);
    dragStartRef.current = null;
  }, []);

  const clampPan = useCallback((x: number, y: number, scale: number) => {
    if (scale <= 1) return { x: 0, y: 0 };
    const rect = stageRef.current?.getBoundingClientRect();
    const maxX = rect ? (rect.width * (scale - 1)) / 2 : 300;
    const maxY = rect ? (rect.height * (scale - 1)) / 2 : 240;
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  }, []);

  const applyZoom = useCallback(
    (nextZoom: number) => {
      const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(nextZoom.toFixed(2))));
      setZoom(clamped);
      setPan((prev) => clampPan(prev.x, prev.y, clamped));
    },
    [clampPan]
  );

  const goPrev = useCallback(() => {
    if (activeIndex === null || items.length < 2) return;
    resetTransform();
    onNavigate((activeIndex - 1 + items.length) % items.length);
  }, [activeIndex, items.length, onNavigate, resetTransform]);

  const goNext = useCallback(() => {
    if (activeIndex === null || items.length < 2) return;
    resetTransform();
    onNavigate((activeIndex + 1) % items.length);
  }, [activeIndex, items.length, onNavigate, resetTransform]);

  const handleClose = useCallback(() => {
    resetTransform();
    onClose();
  }, [onClose, resetTransform]);

  // Lock body scroll and register keyboard controls while open
  useEffect(() => {
    if (!currentItem) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
      else if (e.key === "ArrowLeft") goPrev();
      else if (e.key === "ArrowRight") goNext();
      else if (currentItem.kind === "image" && (e.key === "+" || e.key === "=")) {
        applyZoom(zoom + ZOOM_STEP);
      } else if (currentItem.kind === "image" && e.key === "-") {
        applyZoom(zoom - ZOOM_STEP);
      } else if (currentItem.kind === "image" && e.key === "0") {
        resetTransform();
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [currentItem, zoom, handleClose, goPrev, goNext, applyZoom, resetTransform]);

  if (!currentItem || activeIndex === null) return null;

  const isCloudflareStream =
    currentItem.kind === "video" &&
    (currentItem.storageProvider === "cloudflare-stream" ||
      currentItem.url.includes("/iframe"));

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (currentItem.kind !== "image") return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.35 : -0.35;
    applyZoom(zoom + delta);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLImageElement>) => {
    if (zoom <= 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLImageElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan(clampPan(dragStartRef.current.panX + dx, dragStartRef.current.panY + dy, zoom));
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (zoom > 1 || e.touches.length !== 1) return;
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (zoom > 1 || touchStartXRef.current === null || e.changedTouches.length !== 1) {
      return;
    }
    const deltaX = e.changedTouches[0].clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(deltaX) > 60) {
      if (deltaX > 0) goPrev();
      else goNext();
    }
  };

  const handleDoubleClick = () => {
    if (currentItem.kind !== "image") return;
    if (zoom > 1) resetTransform();
    else applyZoom(2.25);
  };

  const sectionTitle = sectionTitles[currentItem.sectionId] || "Gallery";

  return (
    <div
      id="lightbox-modal"
      className="lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={currentItem.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="lightbox-topbar">
        <span id="lightbox-counter" className="lightbox-counter">
          {activeIndex + 1} / {items.length}
        </span>

        <div className="lightbox-toolbar">
          {currentItem.kind === "image" && (
            <>
              <button
                id="lightbox-zoom-out"
                type="button"
                className="lightbox-tool-btn"
                aria-label="Zoom out"
                disabled={zoom <= MIN_ZOOM}
                onClick={() => applyZoom(zoom - ZOOM_STEP)}
              >
                <ZoomOut size={16} />
              </button>
              <span
                id="lightbox-zoom-readout"
                className="lightbox-tool-btn"
                style={{ cursor: "default", pointerEvents: "none" }}
                aria-live="polite"
              >
                {Math.round(zoom * 100)}%
              </span>
              <button
                id="lightbox-zoom-in"
                type="button"
                className="lightbox-tool-btn"
                aria-label="Zoom in"
                disabled={zoom >= MAX_ZOOM}
                onClick={() => applyZoom(zoom + ZOOM_STEP)}
              >
                <ZoomIn size={16} />
              </button>
              <button
                id="lightbox-zoom-reset"
                type="button"
                className="lightbox-tool-btn"
                aria-label="Reset zoom"
                disabled={zoom === 1 && pan.x === 0 && pan.y === 0}
                onClick={resetTransform}
              >
                <RotateCcw size={15} />
              </button>
            </>
          )}

          <button
            id="lightbox-close"
            type="button"
            className="lightbox-tool-btn"
            aria-label="Close lightbox"
            onClick={handleClose}
          >
            <X size={18} />
          </button>
        </div>
      </div>

      <div
        ref={stageRef}
        className="lightbox-stage"
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onClick={(e) => {
          if (e.target === e.currentTarget) handleClose();
        }}
      >
        {items.length > 1 && (
          <button
            id="lightbox-prev"
            type="button"
            className="lightbox-nav-arrow"
            data-dir="prev"
            aria-label="Previous item"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
          >
            <ChevronLeft size={26} />
          </button>
        )}

        {currentItem.kind === "image" ? (
          <div className="lightbox-image-viewport">
            <img
              id="lightbox-active-image"
              src={currentItem.url}
              alt={currentItem.alt || currentItem.title}
              className="lightbox-image"
              data-dragging={isDragging ? "true" : "false"}
              draggable={false}
              onDoubleClick={handleDoubleClick}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                cursor: zoom > 1 ? (isDragging ? "grabbing" : "grab") : "zoom-in",
              }}
            />
          </div>
        ) : (
          <div
            className="lightbox-video-wrap"
            onClick={(e) => e.stopPropagation()}
          >
            {isCloudflareStream ? (
              <iframe
                id="lightbox-active-video-iframe"
                src={currentItem.url}
                title={currentItem.title}
                className="lightbox-video"
                allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <video
                id="lightbox-active-video"
                src={currentItem.url}
                poster={currentItem.thumbnailUrl}
                className="lightbox-video"
                controls
                playsInline
                autoPlay
              />
            )}
          </div>
        )}

        {items.length > 1 && (
          <button
            id="lightbox-next"
            type="button"
            className="lightbox-nav-arrow"
            data-dir="next"
            aria-label="Next item"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
          >
            <ChevronRight size={26} />
          </button>
        )}
      </div>

      <div className="lightbox-footer">
        <div className="lightbox-meta-main">
          <span className="lightbox-chapter">{sectionTitle}</span>
          <h3 className="lightbox-title">{currentItem.title}</h3>
          {currentItem.caption && (
            <p className="lightbox-caption">{currentItem.caption}</p>
          )}
        </div>

        <div className="lightbox-meta-right">
          <span className="lightbox-pill">{formatSideLabel(currentItem.side)}</span>
          <span className="lightbox-pill">
            {formatPerspectiveLabel(currentItem.perspective)}
          </span>
          {currentItem.credit && (
            <span className="lightbox-credit">{currentItem.credit}</span>
          )}
        </div>
      </div>
    </div>
  );
}
