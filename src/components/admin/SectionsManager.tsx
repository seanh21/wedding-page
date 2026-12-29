"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type {
  AudioTrack,
  MediaItem,
  SectionBackground,
  SectionLayout,
  WeddingSection,
} from "@/types/gallery";
import { BackgroundPicker } from "./BackgroundPicker";

interface SectionsManagerProps {
  sections: WeddingSection[];
  media: MediaItem[];
  audioTracks: AudioTrack[];
  onRefresh: () => Promise<void>;
  onNotify: (message: string, tone?: "default" | "error") => void;
}

const DEFAULT_NEW_BG: SectionBackground = {
  type: "color",
  color: "#FAF6F0",
  theme: "light",
};

export function SectionsManager({
  sections,
  media,
  audioTracks,
  onRefresh,
  onNotify,
}: SectionsManagerProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [editing, setEditing] = useState<WeddingSection | "new" | null>(null);
  const [deleting, setDeleting] = useState<WeddingSection | null>(null);
  const [reassignTargetId, setReassignTargetId] = useState<string>("");
  const [saving, setSaving] = useState(false);

  // Modal Form State
  const [title, setTitle] = useState("");
  const [eyebrow, setEyebrow] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [layout, setLayout] = useState<SectionLayout>("editorial");
  const [visible, setVisible] = useState(true);
  const [background, setBackground] = useState<SectionBackground>(DEFAULT_NEW_BG);
  const [audioTrackId, setAudioTrackId] = useState<string>("");

  const openCreateModal = () => {
    setTitle("");
    setEyebrow(`Chapter ${sections.length + 1}`);
    setSubtitle("");
    setLayout("editorial");
    setVisible(true);
    setBackground(DEFAULT_NEW_BG);
    setAudioTrackId("");
    setEditing("new");
  };

  const openEditModal = (section: WeddingSection) => {
    setTitle(section.title);
    setEyebrow(section.eyebrow);
    setSubtitle(section.subtitle);
    setLayout(section.layout);
    setVisible(section.visible);
    setBackground(section.background);
    setAudioTrackId(section.audioTrackId || "");
    setEditing(section);
  };

  const saveSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      onNotify("Section title is required.", "error");
      return;
    }
    setSaving(true);
    try {
      const url =
        editing === "new" ? "/api/sections" : `/api/sections/${editing?.id}`;
      const method = editing === "new" ? "POST" : "PATCH";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          eyebrow,
          subtitle,
          layout,
          visible,
          background,
          audioTrackId: audioTrackId || null,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || "Could not save section.");
      }
      await onRefresh();
      setEditing(null);
      onNotify(editing === "new" ? "Section created." : "Section updated.");
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : "Failed to save section.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleVisibility = async (section: WeddingSection) => {
    try {
      const res = await fetch(`/api/sections/${section.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visible: !section.visible }),
      });
      if (!res.ok) throw new Error("Failed to toggle visibility.");
      await onRefresh();
      onNotify(
        !section.visible
          ? `"${section.title}" is now visible.`
          : `"${section.title}" is now hidden.`
      );
    } catch {
      onNotify("Could not update section visibility.", "error");
    }
  };

  const commitReorder = async (orderedIds: string[]) => {
    try {
      const res = await fetch("/api/sections/reorder", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds }),
      });
      if (!res.ok) throw new Error("Reorder failed");
      await onRefresh();
      onNotify("Section order saved.");
    } catch {
      onNotify("Could not save new section order.", "error");
    }
  };

  const moveSection = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    const ids = sections.map((s) => s.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(target, 0, moved);
    await commitReorder(ids);
  };

  const handleDropOn = async (targetId: string) => {
    if (!draggingId || draggingId === targetId) {
      setDraggingId(null);
      return;
    }
    const ids = sections.map((s) => s.id);
    const fromIdx = ids.indexOf(draggingId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, moved);
    setDraggingId(null);
    await commitReorder(ids);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      const query = reassignTargetId
        ? `?reassignToSectionId=${encodeURIComponent(reassignTargetId)}`
        : "";
      const res = await fetch(`/api/sections/${deleting.id}${query}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      await onRefresh();
      setDeleting(null);
      setReassignTargetId("");
      onNotify(`Deleted "${deleting.title}".`);
    } catch {
      onNotify("Could not delete section.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div className="admin-panel-header">
        <div>
          <h2 className="admin-panel-title">Chapters &amp; Section Order</h2>
          <p className="admin-panel-desc">
            Drag handles or arrows to reorder sections on the public landing page. Toggle visibility or choose each section&apos;s background.
          </p>
        </div>
        <button
          id="admin-add-section-btn"
          type="button"
          className="admin-btn"
          data-variant="primary"
          onClick={openCreateModal}
        >
          <Plus size={16} />
          Add Section
        </button>
      </div>

      <div className="sections-list">
        {sections.map((section, idx) => {
          const itemCount = media.filter((m) => m.sectionId === section.id).length;
          const swatchStyle: React.CSSProperties =
            section.background.type === "gradient" && section.background.gradient
              ? { background: section.background.gradient }
              : {
                  backgroundColor:
                    section.background.color ||
                    (section.background.theme === "dark" ? "#1C1917" : "#FAF6F0"),
                };
          if (section.background.type === "image" && section.background.imageUrl) {
            swatchStyle.backgroundImage = `url("${section.background.imageUrl}")`;
          }

          return (
            <div
              key={section.id}
              id={`admin-section-row-${section.slug}`}
              className="section-row-card"
              data-hidden={section.visible ? "false" : "true"}
              data-dragging={draggingId === section.id ? "true" : "false"}
              draggable
              onDragStart={() => setDraggingId(section.id)}
              onDragEnd={() => setDraggingId(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropOn(section.id)}
            >
              <div className="drag-controls">
                <span className="drag-handle" title="Drag to reorder">
                  <GripVertical size={16} />
                </span>
                <div style={{ display: "flex", gap: "0.2rem" }}>
                  <button
                    type="button"
                    className="admin-btn"
                    data-size="sm"
                    disabled={idx === 0}
                    aria-label={`Move ${section.title} up`}
                    onClick={() => moveSection(idx, -1)}
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    className="admin-btn"
                    data-size="sm"
                    disabled={idx === sections.length - 1}
                    aria-label={`Move ${section.title} down`}
                    onClick={() => moveSection(idx, 1)}
                  >
                    <ArrowDown size={12} />
                  </button>
                </div>
              </div>

              <div className="section-bg-swatch" style={swatchStyle}>
                {section.background.type === "image" && (
                  <div
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      inset: 0,
                      backgroundColor:
                        section.background.theme === "dark"
                          ? `rgba(22,19,16,${section.background.overlayOpacity ?? 0.6})`
                          : `rgba(250,246,240,${section.background.overlayOpacity ?? 0.65})`,
                    }}
                  />
                )}
                <span
                  className="swatch-label"
                  style={{
                    color:
                      section.background.theme === "dark" ? "#fcfaf6" : "#1c1917",
                  }}
                >
                  {section.background.type}
                </span>
              </div>

              <div className="section-row-body">
                <div className="section-row-top">
                  <h3 className="section-row-title">
                    {String(idx + 1).padStart(2, "0")}. {section.title}
                  </h3>
                  <span
                    className="status-chip"
                    data-visible={section.visible ? "true" : "false"}
                  >
                    {section.visible ? "Visible" : "Hidden"}
                  </span>
                </div>
                <span className="section-row-meta">
                  {section.eyebrow} · {itemCount} {itemCount === 1 ? "item" : "items"} ·{" "}
                  {section.layout} layout
                  {section.audioTrackId === "none"
                    ? " · Silent"
                    : section.audioTrackId
                      ? ` · ♪ ${
                          audioTracks.find((t) => t.id === section.audioTrackId)?.title ??
                          "Custom audio"
                        }`
                      : ""}
                </span>
              </div>

              <div className="section-row-actions">
                <button
                  type="button"
                  className="admin-btn"
                  data-size="sm"
                  onClick={() => toggleVisibility(section)}
                >
                  {section.visible ? <EyeOff size={14} /> : <Eye size={14} />}
                  {section.visible ? "Hide" : "Show"}
                </button>
                <button
                  type="button"
                  className="admin-btn"
                  data-size="sm"
                  onClick={() => openEditModal(section)}
                >
                  <Pencil size={14} />
                  Edit &amp; Background
                </button>
                <button
                  type="button"
                  className="admin-btn"
                  data-size="sm"
                  data-variant="danger"
                  onClick={() => {
                    const fallback = sections.find((s) => s.id !== section.id);
                    setReassignTargetId(fallback?.id || "");
                    setDeleting(section);
                  }}
                >
                  <Trash2 size={14} />
                  Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Section Modal */}
      {editing && (
        <div
          className="admin-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditing(null);
          }}
        >
          <form className="admin-modal" onSubmit={saveSection}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">
                {editing === "new" ? "Add New Section" : `Edit: ${editing.title}`}
              </h3>
              <button
                type="button"
                className="icon-circle-btn"
                onClick={() => setEditing(null)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <div className="admin-modal-body">
              <div className="form-grid">
                <div className="form-field">
                  <label className="form-label" htmlFor="sec-title-input">
                    Title
                  </label>
                  <input
                    id="sec-title-input"
                    type="text"
                    className="form-input"
                    required
                    value={title}
                    placeholder="e.g., Cocktail Hour"
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="sec-eyebrow-input">
                    Eyebrow Label
                  </label>
                  <input
                    id="sec-eyebrow-input"
                    type="text"
                    className="form-input"
                    value={eyebrow}
                    placeholder="e.g., Chapter V · Evening"
                    onChange={(e) => setEyebrow(e.target.value)}
                  />
                </div>
                <div className="form-field" data-span="2">
                  <label className="form-label" htmlFor="sec-subtitle-input">
                    Subtitle
                  </label>
                  <textarea
                    id="sec-subtitle-input"
                    className="form-textarea"
                    value={subtitle}
                    placeholder="Short poetic description shown below the sticky heading."
                    onChange={(e) => setSubtitle(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="sec-layout-select">
                    Gallery Layout
                  </label>
                  <select
                    id="sec-layout-select"
                    className="form-select"
                    value={layout}
                    onChange={(e) => setLayout(e.target.value as SectionLayout)}
                  >
                    <option value="editorial">Editorial (varied featured grid)</option>
                    <option value="cinematic">Cinematic (wide hero tiles)</option>
                    <option value="grid">Balanced Two-Column Grid</option>
                  </select>
                </div>
                <div className="form-field">
                  <span className="form-label">Visibility</span>
                  <button
                    type="button"
                    className="admin-btn"
                    style={{ justifyContent: "flex-start" }}
                    onClick={() => setVisible((prev) => !prev)}
                  >
                    {visible ? <Eye size={15} /> : <EyeOff size={15} />}
                    {visible ? "Visible on public page" : "Hidden draft"}
                  </button>
                </div>
                <div className="form-field" data-span="2">
                  <label className="form-label" htmlFor="sec-audio-select">
                    Section Soundtrack
                  </label>
                  <select
                    id="sec-audio-select"
                    className="form-select"
                    value={audioTrackId}
                    onChange={(e) => setAudioTrackId(e.target.value)}
                  >
                    <option value="">Universal Song (Default)</option>
                    {audioTracks.map((track) => (
                      <option key={track.id} value={track.id}>
                        ♪ {track.title}
                        {track.artist ? ` — ${track.artist}` : ""}
                      </option>
                    ))}
                    <option value="none">Silence (fade out on this section)</option>
                  </select>
                </div>
              </div>

              <BackgroundPicker
                value={background}
                onChange={setBackground}
                availableImages={media}
                previewTitle={title || "Section Preview"}
              />
            </div>

            <div className="admin-modal-footer">
              <button
                type="button"
                className="admin-btn"
                onClick={() => setEditing(null)}
              >
                Cancel
              </button>
              <button
                id="admin-save-section-btn"
                type="submit"
                className="admin-btn"
                data-variant="primary"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editing === "new"
                    ? "Create Section"
                    : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleting && (
        <div
          className="admin-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleting(null);
          }}
        >
          <div className="admin-modal" style={{ maxWidth: 480 }}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Delete Section?</h3>
              <button
                type="button"
                className="icon-circle-btn"
                onClick={() => setDeleting(null)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>
            <div className="admin-modal-body">
              <p style={{ margin: 0, fontSize: "0.9rem", lineHeight: 1.55 }}>
                You are deleting <strong>{deleting.title}</strong>. It currently holds{" "}
                <strong>{media.filter((m) => m.sectionId === deleting.id).length}</strong>{" "}
                media items.
              </p>

              {media.some((m) => m.sectionId === deleting.id) && (
                <div className="form-field">
                  <label className="form-label" htmlFor="reassign-section-select">
                    Move those items to
                  </label>
                  <select
                    id="reassign-section-select"
                    className="form-select"
                    value={reassignTargetId}
                    onChange={(e) => setReassignTargetId(e.target.value)}
                  >
                    {sections
                      .filter((s) => s.id !== deleting.id)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                        </option>
                      ))}
                    <option value="">Remove media items along with section</option>
                  </select>
                </div>
              )}
            </div>
            <div className="admin-modal-footer">
              <button
                type="button"
                className="admin-btn"
                onClick={() => setDeleting(null)}
              >
                Cancel
              </button>
              <button
                id="admin-confirm-delete-section-btn"
                type="button"
                className="admin-btn"
                data-variant="danger"
                disabled={saving}
                onClick={confirmDelete}
              >
                {saving ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
