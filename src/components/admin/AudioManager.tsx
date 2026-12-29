"use client";

import { useState } from "react";
import {
  Link2,
  Music,
  Pencil,
  Plus,
  Save,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type {
  AudioSettings,
  AudioTrack,
  MediaStorageProviderId,
  WeddingSection,
} from "@/types/gallery";

interface AudioManagerProps {
  audioSettings: AudioSettings;
  audioTracks: AudioTrack[];
  sections: WeddingSection[];
  activeStorageProvider: MediaStorageProviderId;
  onRefresh: () => Promise<void>;
  onNotify: (message: string, tone?: "default" | "error") => void;
}

export function AudioManager({
  audioSettings,
  audioTracks,
  sections,
  activeStorageProvider,
  onRefresh,
  onNotify,
}: AudioManagerProps) {
  const [enabled, setEnabled] = useState(audioSettings.enabled);
  const [universalTrackId, setUniversalTrackId] = useState<string>(
    audioSettings.universalTrackId || ""
  );
  const [crossfadeMs, setCrossfadeMs] = useState(audioSettings.crossfadeMs);
  const [defaultVolume, setDefaultVolume] = useState(audioSettings.defaultVolume);
  const [savingSettings, setSavingSettings] = useState(false);

  // Add Track Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [addTab, setAddTab] = useState<"upload" | "link">("upload");
  const [addTitle, setAddTitle] = useState("");
  const [addArtist, setAddArtist] = useState("");
  const [addUrl, setAddUrl] = useState("");
  const [addProvider, setAddProvider] = useState<MediaStorageProviderId>("s3");
  const [addSetUniversal, setAddSetUniversal] = useState(false);
  const [addAssignSection, setAddAssignSection] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Edit Track Modal State
  const [editingTrack, setEditingTrack] = useState<AudioTrack | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editArtist, setEditArtist] = useState("");
  const [editUrl, setEditUrl] = useState("");

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/audio/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled,
          universalTrackId: universalTrackId || null,
          crossfadeMs,
          defaultVolume,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || "Failed to save audio settings.");
      }
      await onRefresh();
      onNotify("Soundtrack settings saved.");
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : "Could not save audio settings.",
        "error"
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const updateSectionAudio = async (
    section: WeddingSection,
    nextValue: string
  ) => {
    try {
      const res = await fetch(`/api/sections/${section.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioTrackId: nextValue === "" ? null : nextValue,
        }),
      });
      if (!res.ok) throw new Error("Failed to assign section audio.");
      await onRefresh();
      if (nextValue === "") {
        onNotify(`"${section.title}" now uses the Universal Song.`);
      } else if (nextValue === "none") {
        onNotify(`"${section.title}" will fade to silence.`);
      } else {
        const found = audioTracks.find((t) => t.id === nextValue);
        onNotify(
          `Assigned "${found?.title || "track"}" to "${section.title}".`
        );
      }
    } catch {
      onNotify("Could not update section soundtrack.", "error");
    }
  };

  const submitAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (addTab === "upload") {
        if (!selectedFile) {
          throw new Error("Please select an audio file to upload.");
        }
        const form = new FormData();
        form.append("file", selectedFile);
        form.append("title", addTitle);
        form.append("artist", addArtist);
        form.append("setAsUniversal", String(addSetUniversal));
        if (addAssignSection) {
          form.append("assignToSectionId", addAssignSection);
        }
        const res = await fetch("/api/audio/upload", {
          method: "POST",
          body: form,
        });
        if (!res.ok) {
          const err = (await res.json()) as { error?: string };
          throw new Error(err.error || "Audio upload failed.");
        }
        const created = (await res.json()) as AudioTrack;
        if (addSetUniversal) setUniversalTrackId(created.id);
        onNotify(`Uploaded "${created.title}".`);
      } else {
        const res = await fetch("/api/audio", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: addTitle,
            artist: addArtist,
            url: addUrl,
            storageProvider: addProvider,
            setAsUniversal: addSetUniversal,
            assignToSectionId: addAssignSection || undefined,
          }),
        });
        if (!res.ok) {
          const err = (await res.json()) as { error?: string };
          throw new Error(err.error || "Could not link audio URL.");
        }
        const created = (await res.json()) as AudioTrack;
        if (addSetUniversal) setUniversalTrackId(created.id);
        onNotify(`Added "${created.title}" to library.`);
      }

      await onRefresh();
      setShowAddModal(false);
      setAddTitle("");
      setAddArtist("");
      setAddUrl("");
      setAddSetUniversal(false);
      setAddAssignSection("");
      setSelectedFile(null);
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : "Could not add audio track.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (track: AudioTrack) => {
    setEditTitle(track.title);
    setEditArtist(track.artist || "");
    setEditUrl(track.url);
    setEditingTrack(track);
  };

  const submitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTrack) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/audio/${editingTrack.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle,
          artist: editArtist,
          url: editUrl,
        }),
      });
      if (!res.ok) throw new Error("Failed to save track details.");
      await onRefresh();
      setEditingTrack(null);
      onNotify("Track details updated.");
    } catch {
      onNotify("Could not update audio track.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const deleteTrack = async (track: AudioTrack) => {
    if (
      !window.confirm(
        `Delete "${track.title}"? Any section using it will fall back to the Universal Song.`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/audio/${track.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      if (universalTrackId === track.id) setUniversalTrackId("");
      await onRefresh();
      onNotify(`Deleted "${track.title}".`);
    } catch {
      onNotify("Could not delete audio track.", "error");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      {/* Card 1: Universal Song & Smooth Crossfade Settings */}
      <form className="admin-card" onSubmit={saveSettings}>
        <div className="admin-panel-header" style={{ marginBottom: "1.2rem" }}>
          <div>
            <h2
              className="admin-panel-title"
              style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
            >
              <Music size={22} color="var(--bronze)" />
              Universal Song &amp; Smooth Transition
            </h2>
            <p className="admin-panel-desc">
              Plays across the landing hero, footer, and any chapter without its own assigned audio — smoothly fading out the previous track and fading in the next as guests scroll.
            </p>
          </div>
          <button
            id="admin-save-audio-settings-btn"
            type="submit"
            className="admin-btn"
            data-variant="primary"
            disabled={savingSettings}
          >
            <Save size={15} />
            {savingSettings ? "Saving..." : "Save Audio Settings"}
          </button>
        </div>

        <div className="form-grid">
          <div className="form-field">
            <span className="form-label">Public Gallery Soundtrack</span>
            <button
              id="admin-audio-enabled-toggle"
              type="button"
              className="admin-btn"
              style={{ justifyContent: "flex-start" }}
              onClick={() => setEnabled((prev) => !prev)}
            >
              {enabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              {enabled ? "Enabled (guest can play/pause)" : "Disabled across site"}
            </button>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="admin-universal-track-select">
              Universal Song (Default Fallback)
            </label>
            <select
              id="admin-universal-track-select"
              className="form-select"
              value={universalTrackId}
              onChange={(e) => setUniversalTrackId(e.target.value)}
            >
              <option value="">None (silence outside custom sections)</option>
              {audioTracks.map((track) => (
                <option key={track.id} value={track.id}>
                  {track.title}
                  {track.artist ? ` — ${track.artist}` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="admin-crossfade-range">
              Crossfade Transition Duration
            </label>
            <div className="range-row">
              <input
                id="admin-crossfade-range"
                type="range"
                min={500}
                max={4000}
                step={100}
                value={crossfadeMs}
                onChange={(e) => setCrossfadeMs(Number(e.target.value))}
              />
              <span className="range-readout">
                {(crossfadeMs / 1000).toFixed(1)}s
              </span>
            </div>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="admin-audio-volume-range">
              Default Playback Volume
            </label>
            <div className="range-row">
              <input
                id="admin-audio-volume-range"
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={defaultVolume}
                onChange={(e) => setDefaultVolume(Number(e.target.value))}
              />
              <span className="range-readout">
                {Math.round(defaultVolume * 100)}%
              </span>
            </div>
          </div>
        </div>
      </form>

      {/* Card 2: Per-Section Audio Assignment */}
      <div className="admin-card">
        <div className="admin-panel-header" style={{ marginBottom: "1rem" }}>
          <div>
            <h2 className="admin-panel-title">Per-Section Soundtrack</h2>
            <p className="admin-panel-desc">
              Choose a dedicated song for any chapter, leave it on the Universal Song, or fade to silence. Changes save immediately.
            </p>
          </div>
        </div>

        <div className="audio-assign-list">
          {sections.map((section, idx) => (
            <div key={section.id} className="audio-assign-row">
              <div className="audio-assign-info">
                <h3 className="audio-assign-title">
                  {String(idx + 1).padStart(2, "0")}. {section.title}
                </h3>
                <span className="audio-assign-meta">
                  {section.eyebrow} {!section.visible ? "· Hidden draft" : ""}
                </span>
              </div>

              <select
                id={`admin-section-audio-${section.slug}`}
                aria-label={`Audio for ${section.title}`}
                className="form-select"
                value={section.audioTrackId || ""}
                onChange={(e) => updateSectionAudio(section, e.target.value)}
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
          ))}
        </div>
      </div>

      {/* Card 3: Audio Track Library */}
      <div className="admin-card">
        <div className="admin-panel-header" style={{ marginBottom: "1.1rem" }}>
          <div>
            <h2 className="admin-panel-title">Audio Track Library</h2>
            <p className="admin-panel-desc">
              Upload MP3, M4A, OGG, WAV, or link tracks hosted on Amazon S3, Cloudflare R2, or any public HTTPS URL.
            </p>
          </div>
          <button
            id="admin-add-audio-btn"
            type="button"
            className="admin-btn"
            data-variant="primary"
            onClick={() => setShowAddModal(true)}
          >
            <Plus size={15} />
            Add Audio
          </button>
        </div>

        <div className="audio-track-grid">
          {audioTracks.map((track) => {
            const isUniversal = audioSettings.universalTrackId === track.id;
            const assignedSections = sections.filter(
              (s) => s.audioTrackId === track.id
            );
            return (
              <div
                key={track.id}
                id={`admin-audio-track-${track.id}`}
                className="audio-track-card"
              >
                <div className="audio-track-header">
                  <div style={{ minWidth: 0 }}>
                    <h3 className="audio-track-title">{track.title}</h3>
                    <p className="audio-track-artist">
                      {track.artist || "Unknown Artist"} · {track.storageProvider}
                    </p>
                  </div>
                  <div style={{ display: "inline-flex", gap: "0.3rem" }}>
                    <button
                      type="button"
                      className="admin-btn"
                      data-size="sm"
                      aria-label={`Edit ${track.title}`}
                      onClick={() => openEditModal(track)}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      className="admin-btn"
                      data-size="sm"
                      data-variant="danger"
                      aria-label={`Delete ${track.title}`}
                      onClick={() => deleteTrack(track)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <audio
                  controls
                  preload="none"
                  src={track.url}
                  className="audio-preview-player"
                />

                <div className="audio-usage-row">
                  {isUniversal && (
                    <span className="audio-usage-chip" data-tone="universal">
                      Universal Song
                    </span>
                  )}
                  {assignedSections.map((sec) => (
                    <span
                      key={sec.id}
                      className="audio-usage-chip"
                      data-tone="section"
                    >
                      {sec.title}
                    </span>
                  ))}
                  {!isUniversal && assignedSections.length === 0 && (
                    <span className="audio-usage-chip">Unassigned</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Audio Modal */}
      {showAddModal && (
        <div
          className="admin-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAddModal(false);
          }}
        >
          <form className="admin-modal" onSubmit={submitAdd}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Add Audio Track</h3>
              <button
                type="button"
                className="icon-circle-btn"
                onClick={() => setShowAddModal(false)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-tabs" style={{ width: "100%" }}>
                <button
                  type="button"
                  className="admin-tab"
                  style={{ flex: 1, justifyContent: "center" }}
                  data-active={addTab === "upload" ? "true" : "false"}
                  onClick={() => setAddTab("upload")}
                >
                  <Upload size={15} />
                  Upload File ({activeStorageProvider})
                </button>
                <button
                  type="button"
                  className="admin-tab"
                  style={{ flex: 1, justifyContent: "center" }}
                  data-active={addTab === "link" ? "true" : "false"}
                  onClick={() => setAddTab("link")}
                >
                  <Link2 size={15} />
                  Link S3 / R2 / Audio URL
                </button>
              </div>

              {addTab === "upload" ? (
                <label className="upload-dropzone">
                  <Upload size={22} color="var(--bronze)" />
                  <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                    {selectedFile ? selectedFile.name : "Choose an audio file"}
                  </span>
                  <span style={{ fontSize: "0.78rem", color: "var(--muted-stone)" }}>
                    MP3, M4A, OGG, WAV, AAC, or FLAC · Stored via active{" "}
                    <strong>{activeStorageProvider}</strong> adapter
                  </span>
                  <input
                    type="file"
                    accept="audio/*,.mp3,.m4a,.ogg,.wav,.aac,.flac"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setSelectedFile(file);
                      if (file && !addTitle) {
                        setAddTitle(
                          file.name
                            .replace(/\.[^/.]+$/, "")
                            .replace(/[-_]+/g, " ")
                        );
                      }
                    }}
                  />
                </label>
              ) : (
                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label" htmlFor="add-audio-provider">
                      Storage Provider
                    </label>
                    <select
                      id="add-audio-provider"
                      className="form-select"
                      value={addProvider}
                      onChange={(e) =>
                        setAddProvider(e.target.value as MediaStorageProviderId)
                      }
                    >
                      <option value="s3">Amazon S3</option>
                      <option value="r2">Cloudflare R2</option>
                      <option value="external">External URL</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="add-audio-url">
                      Audio URL
                    </label>
                    <input
                      id="add-audio-url"
                      type="url"
                      required
                      className="form-input"
                      placeholder="https://media.yourwedding.com/audio/song.mp3"
                      value={addUrl}
                      onChange={(e) => setAddUrl(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="form-grid">
                <div className="form-field">
                  <label className="form-label" htmlFor="add-audio-title">
                    Track Title
                  </label>
                  <input
                    id="add-audio-title"
                    type="text"
                    required
                    className="form-input"
                    placeholder="e.g., First Dance Song"
                    value={addTitle}
                    onChange={(e) => setAddTitle(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="add-audio-artist">
                    Artist / Ensemble (optional)
                  </label>
                  <input
                    id="add-audio-artist"
                    type="text"
                    className="form-input"
                    placeholder="e.g., String Quartet"
                    value={addArtist}
                    onChange={(e) => setAddArtist(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="add-audio-section">
                    Assign to Section (optional)
                  </label>
                  <select
                    id="add-audio-section"
                    className="form-select"
                    value={addAssignSection}
                    onChange={(e) => setAddAssignSection(e.target.value)}
                  >
                    <option value="">Keep in library only</option>
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <span className="form-label">Universal Fallback</span>
                  <button
                    type="button"
                    className="admin-btn"
                    style={{ justifyContent: "flex-start" }}
                    onClick={() => setAddSetUniversal((prev) => !prev)}
                  >
                    <Music size={14} />
                    {addSetUniversal
                      ? "Set as Universal Song"
                      : "Do not replace Universal Song"}
                  </button>
                </div>
              </div>
            </div>
            <div className="admin-modal-footer">
              <button
                type="button"
                className="admin-btn"
                onClick={() => setShowAddModal(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="admin-btn"
                data-variant="primary"
                disabled={submitting}
              >
                {submitting ? "Saving..." : "Add Track"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Track Modal */}
      {editingTrack && (
        <div
          className="admin-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingTrack(null);
          }}
        >
          <form className="admin-modal" onSubmit={submitEdit} style={{ maxWidth: 500 }}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Edit Audio Track</h3>
              <button
                type="button"
                className="icon-circle-btn"
                onClick={() => setEditingTrack(null)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>
            <div className="admin-modal-body">
              <div className="form-field">
                <label className="form-label" htmlFor="edit-audio-title">
                  Title
                </label>
                <input
                  id="edit-audio-title"
                  type="text"
                  required
                  className="form-input"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="edit-audio-artist">
                  Artist
                </label>
                <input
                  id="edit-audio-artist"
                  type="text"
                  className="form-input"
                  value={editArtist}
                  onChange={(e) => setEditArtist(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="edit-audio-url">
                  Audio URL
                </label>
                <input
                  id="edit-audio-url"
                  type="text"
                  required
                  className="form-input"
                  value={editUrl}
                  onChange={(e) => setEditUrl(e.target.value)}
                />
              </div>
            </div>
            <div className="admin-modal-footer">
              <button
                type="button"
                className="admin-btn"
                onClick={() => setEditingTrack(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="admin-btn"
                data-variant="primary"
                disabled={submitting}
              >
                {submitting ? "Saving..." : "Save Track"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
