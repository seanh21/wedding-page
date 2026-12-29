"use client";

import type { BackgroundType, MediaItem, SectionBackground } from "@/types/gallery";

interface BackgroundPickerProps {
  value: SectionBackground;
  onChange: (next: SectionBackground) => void;
  availableImages: MediaItem[];
  previewTitle?: string;
}

const COLOR_PRESETS: Array<{ label: string; color: string; theme: "light" | "dark" }> = [
  { label: "Alabaster", color: "#FAF6F0", theme: "light" },
  { label: "Ivory Linen", color: "#FCF9F4", theme: "light" },
  { label: "Champagne", color: "#EFE5D5", theme: "light" },
  { label: "Muted Sage", color: "#E4E8DF", theme: "light" },
  { label: "Warm Stone", color: "#E6DDD0", theme: "light" },
  { label: "Espresso", color: "#1C1917", theme: "dark" },
  { label: "Deep Olive", color: "#282D24", theme: "dark" },
  { label: "Midnight Slate", color: "#1D2126", theme: "dark" },
];

const GRADIENT_PRESETS: Array<{ label: string; gradient: string; theme: "light" | "dark" }> = [
  {
    label: "Champagne Veil",
    gradient: "linear-gradient(180deg, #F6EFE5 0%, #EFE5D5 52%, #F8F3EC 100%)",
    theme: "light",
  },
  {
    label: "Olive Mist",
    gradient: "linear-gradient(160deg, #F2F4EE 0%, #E0E5D9 55%, #F5F2EC 100%)",
    theme: "light",
  },
  {
    label: "Warm Dusk",
    gradient: "linear-gradient(160deg, #1E1A18 0%, #2E251E 50%, #171412 100%)",
    theme: "dark",
  },
  {
    label: "Candlelit Plum",
    gradient: "linear-gradient(165deg, #211B1A 0%, #312622 50%, #181413 100%)",
    theme: "dark",
  },
];

const TYPE_OPTIONS: Array<{ value: BackgroundType; label: string }> = [
  { value: "color", label: "Solid Color" },
  { value: "gradient", label: "Gradient" },
  { value: "image", label: "Image" },
  { value: "texture", label: "Textured Tone" },
];

export function BackgroundPicker({
  value,
  onChange,
  availableImages,
  previewTitle = "Section Preview Title",
}: BackgroundPickerProps) {
  const imageOptions = availableImages.filter((item) => item.kind === "image");
  const overlayOpacity =
    typeof value.overlayOpacity === "number" ? value.overlayOpacity : 0.65;

  const previewStyle: React.CSSProperties = {};
  if (value.type === "gradient" && value.gradient) {
    previewStyle.background = value.gradient;
  } else {
    previewStyle.backgroundColor =
      value.color || (value.theme === "dark" ? "#1C1917" : "#FAF6F0");
  }
  if (value.type === "image" && value.imageUrl) {
    previewStyle.backgroundImage = `url("${value.imageUrl}")`;
  }

  return (
    <div className="bg-picker">
      <div className="admin-inline-row">
        <span className="form-label">Section Background</span>
        <div className="mini-pills" role="group" aria-label="Text contrast theme">
          <button
            type="button"
            className="mini-pill-btn"
            data-active={value.theme === "light" ? "true" : "false"}
            onClick={() => onChange({ ...value, theme: "light" })}
          >
            Dark Text
          </button>
          <button
            type="button"
            className="mini-pill-btn"
            data-active={value.theme === "dark" ? "true" : "false"}
            onClick={() => onChange({ ...value, theme: "dark" })}
          >
            Light Text
          </button>
        </div>
      </div>

      <div className="mini-pills" style={{ alignSelf: "flex-start", flexWrap: "wrap" }}>
        {TYPE_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            className="mini-pill-btn"
            data-active={value.type === option.value ? "true" : "false"}
            onClick={() => {
              if (option.value === "gradient" && !value.gradient) {
                onChange({
                  ...value,
                  type: option.value,
                  gradient: GRADIENT_PRESETS[0].gradient,
                  theme: GRADIENT_PRESETS[0].theme,
                });
              } else if (option.value === "image" && !value.imageUrl) {
                onChange({
                  ...value,
                  type: option.value,
                  imageUrl: imageOptions[0]?.url || "/media/images/hero-ceremony-garden.jpg",
                  overlayOpacity: 0.65,
                  theme: "dark",
                });
              } else {
                onChange({ ...value, type: option.value });
              }
            }}
          >
            {option.label}
          </button>
        ))}
      </div>

      {(value.type === "color" || value.type === "texture") && (
        <div className="form-field">
          <div className="preset-row">
            {COLOR_PRESETS.map((preset) => (
              <button
                key={preset.color}
                type="button"
                title={preset.label}
                aria-label={preset.label}
                className="preset-swatch-btn"
                data-active={value.color?.toLowerCase() === preset.color.toLowerCase() ? "true" : "false"}
                style={{ backgroundColor: preset.color }}
                onClick={() =>
                  onChange({ ...value, color: preset.color, theme: preset.theme })
                }
              />
            ))}
            <input
              type="color"
              aria-label="Custom background color"
              value={value.color || "#FAF6F0"}
              onChange={(e) => onChange({ ...value, color: e.target.value })}
              style={{
                width: 46,
                height: 36,
                padding: 2,
                border: "1px solid var(--border-light)",
                borderRadius: 6,
                background: "#fff",
                cursor: "pointer",
              }}
            />
          </div>
        </div>
      )}

      {value.type === "gradient" && (
        <div className="preset-row">
          {GRADIENT_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              title={preset.label}
              aria-label={preset.label}
              className="preset-swatch-btn"
              data-active={value.gradient === preset.gradient ? "true" : "false"}
              style={{ background: preset.gradient, width: 88 }}
              onClick={() =>
                onChange({ ...value, gradient: preset.gradient, theme: preset.theme })
              }
            />
          ))}
        </div>
      )}

      {value.type === "image" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          <div className="form-field">
            <label className="form-label" htmlFor="bg-image-url-input">
              Background Image URL (S3, R2, or Local)
            </label>
            <input
              id="bg-image-url-input"
              type="text"
              className="form-input"
              value={value.imageUrl || ""}
              placeholder="/media/images/hero-ceremony-garden.jpg or https://..."
              onChange={(e) => onChange({ ...value, imageUrl: e.target.value })}
            />
          </div>

          {imageOptions.length > 0 && (
            <div className="bg-thumb-grid" aria-label="Choose from gallery photos">
              {imageOptions.slice(0, 12).map((img) => (
                <button
                  key={img.id}
                  type="button"
                  title={img.title}
                  className="bg-thumb-btn"
                  data-active={value.imageUrl === img.url ? "true" : "false"}
                  onClick={() => onChange({ ...value, imageUrl: img.url })}
                >
                  <img src={img.thumbnailUrl || img.url} alt={img.title} />
                </button>
              ))}
            </div>
          )}

          <div className="form-field">
            <label className="form-label" htmlFor="bg-overlay-range">
              Overlay Opacity ({Math.round(overlayOpacity * 100)}%)
            </label>
            <input
              id="bg-overlay-range"
              type="range"
              min={0.1}
              max={0.88}
              step={0.02}
              value={overlayOpacity}
              onChange={(e) =>
                onChange({ ...value, overlayOpacity: Number(e.target.value) })
              }
            />
          </div>
        </div>
      )}

      {/* Live Preview Card */}
      <div className="bg-live-preview" style={previewStyle}>
        {value.type === "image" && (
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              backgroundColor:
                value.theme === "dark"
                  ? `rgba(22, 19, 16, ${overlayOpacity})`
                  : `rgba(250, 246, 240, ${overlayOpacity})`,
            }}
          />
        )}
        <span
          style={{
            position: "relative",
            zIndex: 2,
            fontSize: "0.66rem",
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: value.theme === "dark" ? "#d8be98" : "#8e6f4a",
            fontWeight: 600,
          }}
        >
          Live Preview · {value.type}
        </span>
        <span
          style={{
            position: "relative",
            zIndex: 2,
            fontFamily: "var(--font-display)",
            fontSize: "1.6rem",
            color: value.theme === "dark" ? "#fcfaf6" : "#1c1917",
            lineHeight: 1.1,
          }}
        >
          {previewTitle}
        </span>
      </div>
    </div>
  );
}
