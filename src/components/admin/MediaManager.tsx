"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Link2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type {
  MediaItem,
  MediaKind,
  MediaPerspective,
  MediaSide,
  MediaStorageProviderId,
  WeddingSection,
} from "@/types/gallery";

interface MediaManagerProps {
  sections: WeddingSection[];
  media: MediaItem[];
  activeStorageProvider: MediaStorageProviderId;
  onRefresh: () => Promise<void>;
  onNotify: (message: string, tone?: "default" | "error") => void;
}

export function MediaManager({
  sections,
  media,
  activeStorageProvider,
  onRefresh,
  onNotify,
}: MediaManagerProps) {
  const [sectionFilter, setSectionFilter] = useState<string>("all");
  const [visibilityFilter, setVisibilityFilter] = useState<
    "all" | "visible" | "hidden" | "pending"
  >("all");
  const [sideFilter, setSideFilter] = useState<"all" | MediaSide>("all");
  const [perspectiveFilter, setPerspectiveFilter] = useState<"all" | MediaPerspective>("all");
  const [kindFilter, setKindFilter] = useState<"all" | MediaKind>("all");

  const [showAddModal, setShowAddModal] = useState(false);
  const [addTab, setAddTab] = useState<"upload" | "link">("upload");
  const [editingItem, setEditingItem] = useState<MediaItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Add Form State
  const [addSectionId, setAddSectionId] = useState(sections[0]?.id || "");
  const [addTitle, setAddTitle] = useState("");
  const [addCaption, setAddCaption] = useState("");
  const [addCredit, setAddCredit] = useState("");
  const [addSide, setAddSide] = useState<MediaSide>("both");
  const [addPerspective, setAddPerspective] = useState<MediaPerspective>("main-event");
  const [addVisible, setAddVisible] = useState(true);
  const [addKind, setAddKind] = useState<MediaKind>("image");
  const [addAspect, setAddAspect] = useState<"landscape" | "portrait" | "square" | "wide">("landscape");
  const [addProvider, setAddProvider] = useState<MediaStorageProviderId>("s3");
  const [addUrl, setAddUrl] = useState("");
  const [addThumbUrl, setAddThumbUrl] = useState("");
  const [addStreamUid, setAddStreamUid] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Edit Form State
  const [editTitle, setEditTitle] = useState("");
  const [editCaption, setEditCaption] = useState("");
  const [editCredit, setEditCredit] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [editThumbUrl, setEditThumbUrl] = useState("");
  const [editAspect, setEditAspect] = useState<"landscape" | "portrait" | "square" | "wide">("landscape");
  const [editProvider, setEditProvider] = useState<MediaStorageProviderId>("local");
  const [editStreamUid, setEditStreamUid] = useState("");

  const sectionOrderMap = useMemo(
    () => new Map(sections.map((s, idx) => [s.id, idx])),
    [sections]
  );

  const filteredMedia = useMemo(() => {
    return [...media]
      .filter((m) => sectionFilter === "all" || m.sectionId === sectionFilter)
      .filter((m) =>
        visibilityFilter === "all"
          ? true
          : visibilityFilter === "pending"
            ? m.approvalStatus === "pending"
            : visibilityFilter === "visible"
              ? m.visible && m.approvalStatus !== "pending"
              : !m.visible
      )
      .filter((m) => sideFilter === "all" || m.side === sideFilter)
      .filter((m) => perspectiveFilter === "all" || m.perspective === perspectiveFilter)
      .filter((m) => kindFilter === "all" || m.kind === kindFilter)
      .sort((a, b) => {
        const sA = sectionOrderMap.get(a.sectionId) ?? 99;
        const sB = sectionOrderMap.get(b.sectionId) ?? 99;
        if (sA !== sB) return sA - sB;
        return a.order - b.order;
      });
  }, [media, sectionFilter, visibilityFilter, sideFilter, perspectiveFilter, kindFilter, sectionOrderMap]);

  const patchItem = async (id: string, patch: Partial<MediaItem>, message: string) => {
    try {
      const res = await fetch(`/api/media/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error("Update failed");
      await onRefresh();
      onNotify(message);
    } catch {
      onNotify("Could not update media item.", "error");
    }
  };

  const reorderWithinSection = async (item: MediaItem, delta: -1 | 1) => {
    const siblings = media
      .filter((m) => m.sectionId === item.sectionId)
      .sort((a, b) => a.order - b.order);
    const idx = siblings.findIndex((s) => s.id === item.id);
    const target = idx + delta;
    if (idx === -1 || target < 0 || target >= siblings.length) return;
    const ids = siblings.map((s) => s.id);
    const [moved] = ids.splice(idx, 1);
    ids.splice(target, 0, moved);
    try {
      const res = await fetch("/api/media/reorder", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sectionId: item.sectionId, orderedIds: ids }),
      });
      if (!res.ok) throw new Error("Reorder failed");
      await onRefresh();
      onNotify("Media order updated.");
    } catch {
      onNotify("Could not reorder media.", "error");
    }
  };

  const deleteItem = async (item: MediaItem) => {
    if (!window.confirm(`Delete "${item.title}" from the gallery?`)) return;
    try {
      const res = await fetch(`/api/media/${item.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      await onRefresh();
      onNotify(`Deleted "${item.title}".`);
    } catch {
      onNotify("Could not delete media item.", "error");
    }
  };

  const reviewItem = async (item: MediaItem, action: "approve" | "reject") => {
    if (
      action === "reject" &&
      !window.confirm(
        `Reject and permanently delete "${item.title}"? This removes the file from storage.`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/media/${item.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, publish: true }),
      });
      if (!res.ok) throw new Error("Review failed");
      await onRefresh();
      onNotify(
        action === "approve"
          ? `Approved & published "${item.title}".`
          : `Rejected and deleted "${item.title}".`
      );
    } catch {
      onNotify("Could not complete media review.", "error");
    }
  };

  const openEditModal = (item: MediaItem) => {
    setEditTitle(item.title);
    setEditCaption(item.caption);
    setEditCredit(item.credit || "");
    setEditUrl(item.url);
    setEditThumbUrl(item.thumbnailUrl);
    setEditAspect(item.aspectRatio);
    setEditProvider(item.storageProvider);
    setEditStreamUid(item.streamUid || "");
    setEditingItem(item);
  };

  const submitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setSubmitting(true);
    await patchItem(
      editingItem.id,
      {
        title: editTitle,
        caption: editCaption,
        credit: editCredit,
        url: editUrl,
        thumbnailUrl: editThumbUrl,
        aspectRatio: editAspect,
        storageProvider: editProvider,
        streamUid: editStreamUid || undefined,
      },
      "Media metadata saved."
    );
    setSubmitting(false);
    setEditingItem(null);
  };

  const submitAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const targetSection = addSectionId || sections[0]?.id;
      if (!targetSection) throw new Error("Create a section first.");

      if (addTab === "upload") {
        if (!selectedFile) throw new Error("Select a photo or video file to upload.");
        const form = new FormData();
        form.append("file", selectedFile);
        form.append("sectionId", targetSection);
        form.append("title", addTitle);
        form.append("caption", addCaption);
        form.append("credit", addCredit);
        form.append("side", addSide);
        form.append("perspective", addPerspective);
        form.append("visible", String(addVisible));
        form.append("aspectRatio", addAspect);

        const res = await fetch("/api/media/upload", { method: "POST", body: form });
        if (!res.ok) {
          const err = (await res.json()) as { error?: string };
          throw new Error(err.error || "Upload failed.");
        }
        onNotify("Media uploaded and added to section.");
      } else {
        const res = await fetch("/api/media", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sectionId: targetSection,
            kind: addProvider === "cloudflare-stream" ? "video" : addKind,
            title: addTitle.trim() || "New Wedding Moment",
            caption: addCaption,
            credit: addCredit,
            side: addSide,
            perspective: addPerspective,
            visible: addVisible,
            aspectRatio: addAspect,
            storageProvider: addProvider,
            url: addUrl,
            thumbnailUrl: addThumbUrl,
            streamUid: addStreamUid || undefined,
          }),
        });
        if (!res.ok) {
          const err = (await res.json()) as { error?: string };
          throw new Error(err.error || "Failed to link external media.");
        }
        onNotify("Cloud/external media linked.");
      }

      await onRefresh();
      setShowAddModal(false);
      setAddTitle("");
      setAddCaption("");
      setAddCredit("");
      setAddUrl("");
      setAddThumbUrl("");
      setAddStreamUid("");
      setSelectedFile(null);
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : "Could not add media.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.2rem" }}>
      <div className="admin-panel-header">
        <div>
          <h2 className="admin-panel-title">Media Library</h2>
          <p className="admin-panel-desc">
            Show/hide items, move them between sections, reorder within a chapter, and tag Side (Bride/Groom/Both) &amp; View (Main Event/Guest View/Both).
          </p>
        </div>
        <button
          id="admin-add-media-btn"
          type="button"
          className="admin-btn"
          data-variant="primary"
          onClick={() => {
            setAddSectionId(sections[0]?.id || "");
            setShowAddModal(true);
          }}
        >
          <Plus size={16} />
          Add Media
        </button>
      </div>

      {/* Filters */}
      <div className="media-filter-bar">
        <select
          className="form-select"
          aria-label="Filter by section"
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value)}
        >
          <option value="all">All Sections ({media.length})</option>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>

        <select
          className="form-select"
          aria-label="Filter by visibility"
          value={visibilityFilter}
          onChange={(e) =>
            setVisibilityFilter(
              e.target.value as "all" | "visible" | "hidden" | "pending"
            )
          }
        >
          <option value="all">All Status</option>
          <option value="visible">Visible only</option>
          <option value="hidden">Hidden only</option>
          <option value="pending">Pending Approval</option>
        </select>

        <select
          className="form-select"
          aria-label="Filter by side"
          value={sideFilter}
          onChange={(e) => setSideFilter(e.target.value as "all" | MediaSide)}
        >
          <option value="all">All Sides</option>
          <option value="bride">Bride&apos;s Side</option>
          <option value="groom">Groom&apos;s Side</option>
          <option value="both">Both</option>
        </select>

        <select
          className="form-select"
          aria-label="Filter by view"
          value={perspectiveFilter}
          onChange={(e) =>
            setPerspectiveFilter(e.target.value as "all" | MediaPerspective)
          }
        >
          <option value="all">All Views</option>
          <option value="main-event">Main Event</option>
          <option value="guest-view">Guest View</option>
          <option value="both">Both</option>
        </select>

        <select
          className="form-select"
          aria-label="Filter by media type"
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value as "all" | MediaKind)}
        >
          <option value="all">Photos &amp; Videos</option>
          <option value="image">Photos only</option>
          <option value="video">Videos only</option>
        </select>

        <span
          style={{
            marginLeft: "auto",
            fontSize: "0.8rem",
            color: "var(--muted-stone)",
            fontWeight: 600,
          }}
        >
          Showing {filteredMedia.length} of {media.length}
        </span>
      </div>

      {/* Media Cards */}
      <div className="admin-media-list">
        {filteredMedia.map((item) => {
          const siblings = media
            .filter((m) => m.sectionId === item.sectionId)
            .sort((a, b) => a.order - b.order);
          const pos = siblings.findIndex((s) => s.id === item.id);

          return (
            <div
              key={item.id}
              id={`admin-media-card-${item.id}`}
              className="admin-media-card"
              data-hidden={item.visible ? "false" : "true"}
            >
              <div className="admin-media-top">
                <div className="admin-media-thumb-wrap">
                  <img
                    src={item.thumbnailUrl || item.url}
                    alt={item.title}
                    className="admin-media-thumb"
                  />
                  <span className="admin-media-kind">
                    {item.kind === "video" ? "Video" : "Photo"}
                  </span>
                </div>

                <div className="admin-media-info">
                  <div className="admin-inline-row">
                    <span
                      className="status-chip"
                      data-tone={
                        item.approvalStatus === "pending" ? "pending" : undefined
                      }
                      data-visible={
                        item.visible && item.approvalStatus !== "pending"
                          ? "true"
                          : "false"
                      }
                    >
                      {item.approvalStatus === "pending"
                        ? "Pending Approval"
                        : item.visible
                          ? "Visible"
                          : "Hidden"}
                    </span>
                    <span
                      style={{
                        fontSize: "0.68rem",
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                        color: "var(--muted-stone)",
                      }}
                    >
                      {item.uploadedByGuestName
                        ? `Guest · ${item.uploadedByGuestName}`
                        : item.storageProvider}
                    </span>
                  </div>
                  <h3 className="admin-media-title">{item.title}</h3>
                  <p className="admin-media-caption">{item.caption || "No caption"}</p>
                </div>
              </div>

              <div className="admin-media-controls">
                <div className="admin-inline-row">
                  <select
                    aria-label={`Move ${item.title} to section`}
                    className="form-select"
                    style={{ padding: "0.3rem 0.55rem", fontSize: "0.78rem", flex: 1 }}
                    value={item.sectionId}
                    onChange={(e) =>
                      patchItem(
                        item.id,
                        { sectionId: e.target.value },
                        `Moved "${item.title}" to another section.`
                      )
                    }
                  >
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>

                  <div style={{ display: "inline-flex", gap: "0.25rem" }}>
                    <button
                      type="button"
                      className="admin-btn"
                      data-size="sm"
                      disabled={pos <= 0}
                      title="Move earlier in section"
                      onClick={() => reorderWithinSection(item, -1)}
                    >
                      <ArrowLeft size={12} />
                    </button>
                    <button
                      type="button"
                      className="admin-btn"
                      data-size="sm"
                      disabled={pos === -1 || pos >= siblings.length - 1}
                      title="Move later in section"
                      onClick={() => reorderWithinSection(item, 1)}
                    >
                      <ArrowRight size={12} />
                    </button>
                  </div>
                </div>

                {/* Dual Metadata Quick Toggles */}
                <div className="admin-inline-row">
                  <div className="mini-pills" role="group" aria-label="Wedding side">
                    {(["bride", "both", "groom"] as MediaSide[]).map((val) => (
                      <button
                        key={val}
                        type="button"
                        className="mini-pill-btn"
                        data-active={item.side === val ? "true" : "false"}
                        onClick={() =>
                          patchItem(item.id, { side: val }, `Updated side to ${val}.`)
                        }
                      >
                        {val === "bride" ? "Bride" : val === "groom" ? "Groom" : "Both"}
                      </button>
                    ))}
                  </div>

                  <div className="mini-pills" role="group" aria-label="Event perspective">
                    {(["main-event", "both", "guest-view"] as MediaPerspective[]).map((val) => (
                      <button
                        key={val}
                        type="button"
                        className="mini-pill-btn"
                        data-active={item.perspective === val ? "true" : "false"}
                        onClick={() =>
                          patchItem(
                            item.id,
                            { perspective: val },
                            `Updated view to ${val}.`
                          )
                        }
                      >
                        {val === "main-event"
                          ? "Main"
                          : val === "guest-view"
                            ? "Guest"
                            : "Both"}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="admin-inline-row">
                  {item.approvalStatus === "pending" ? (
                    <div style={{ display: "inline-flex", gap: "0.35rem", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="admin-btn"
                        data-variant="primary"
                        data-size="sm"
                        onClick={() => reviewItem(item, "approve")}
                      >
                        <Check size={13} />
                        Approve &amp; Publish
                      </button>
                      <button
                        type="button"
                        className="admin-btn"
                        data-variant="danger"
                        data-size="sm"
                        onClick={() => reviewItem(item, "reject")}
                      >
                        <Trash2 size={13} />
                        Reject &amp; Delete
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="admin-btn"
                      data-size="sm"
                      onClick={() =>
                        patchItem(
                          item.id,
                          { visible: !item.visible },
                          !item.visible
                            ? `"${item.title}" is now visible.`
                            : `"${item.title}" is now hidden.`
                        )
                      }
                    >
                      {item.visible ? <EyeOff size={13} /> : <Eye size={13} />}
                      {item.visible ? "Hide" : "Show"}
                    </button>
                  )}
                  <div style={{ display: "inline-flex", gap: "0.35rem" }}>
                    <button
                      type="button"
                      className="admin-btn"
                      data-size="sm"
                      onClick={() => openEditModal(item)}
                    >
                      <Pencil size={13} />
                      Edit
                    </button>
                    <button
                      type="button"
                      className="admin-btn"
                      data-size="sm"
                      data-variant="danger"
                      onClick={() => deleteItem(item)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Media Modal */}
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
              <h3 className="admin-modal-title">Add Photo or Video</h3>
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
                  Link S3 / R2 / Stream URL
                </button>
              </div>

              {addTab === "upload" ? (
                <label className="upload-dropzone">
                  <Upload size={22} color="var(--bronze)" />
                  <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                    {selectedFile ? selectedFile.name : "Choose a photo or video file"}
                  </span>
                  <span style={{ fontSize: "0.78rem", color: "var(--muted-stone)" }}>
                    JPG, PNG, WebP, AVIF, MP4, WebM, MOV · Stored via active{" "}
                    <strong>{activeStorageProvider}</strong> adapter
                  </span>
                  <input
                    type="file"
                    accept="image/*,video/mp4,video/webm,video/quicktime"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setSelectedFile(file);
                      if (file && !addTitle) {
                        setAddTitle(
                          file.name.replace(/\.[^/.]+$/, "").replace(/[-_]+/g, " ")
                        );
                      }
                    }}
                  />
                </label>
              ) : (
                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label" htmlFor="add-provider-select">
                      Storage Provider
                    </label>
                    <select
                      id="add-provider-select"
                      className="form-select"
                      value={addProvider}
                      onChange={(e) =>
                        setAddProvider(e.target.value as MediaStorageProviderId)
                      }
                    >
                      <option value="s3">Amazon S3</option>
                      <option value="r2">Cloudflare R2</option>
                      <option value="cloudflare-stream">Cloudflare Stream (Video)</option>
                      <option value="external">External URL</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="add-kind-select">
                      Media Type
                    </label>
                    <select
                      id="add-kind-select"
                      className="form-select"
                      value={addProvider === "cloudflare-stream" ? "video" : addKind}
                      disabled={addProvider === "cloudflare-stream"}
                      onChange={(e) => setAddKind(e.target.value as MediaKind)}
                    >
                      <option value="image">Image</option>
                      <option value="video">Video</option>
                    </select>
                  </div>

                  {addProvider === "cloudflare-stream" ? (
                    <div className="form-field" data-span="2">
                      <label className="form-label" htmlFor="add-stream-uid">
                        Cloudflare Stream UID
                      </label>
                      <input
                        id="add-stream-uid"
                        type="text"
                        className="form-input"
                        placeholder="e.g., 5d5bc37ffcf54c9b82e996823bffbb81"
                        value={addStreamUid}
                        onChange={(e) => setAddStreamUid(e.target.value)}
                      />
                    </div>
                  ) : (
                    <div className="form-field" data-span="2">
                      <label className="form-label" htmlFor="add-media-url">
                        Media URL
                      </label>
                      <input
                        id="add-media-url"
                        type="url"
                        className="form-input"
                        placeholder="https://media.yourwedding.com/ceremony/first-look.jpg"
                        value={addUrl}
                        onChange={(e) => setAddUrl(e.target.value)}
                      />
                    </div>
                  )}

                  <div className="form-field" data-span="2">
                    <label className="form-label" htmlFor="add-thumb-url">
                      Thumbnail / Poster URL (optional)
                    </label>
                    <input
                      id="add-thumb-url"
                      type="text"
                      className="form-input"
                      placeholder="Defaults to image URL or video placeholder"
                      value={addThumbUrl}
                      onChange={(e) => setAddThumbUrl(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="form-grid">
                <div className="form-field">
                  <label className="form-label" htmlFor="add-title-input">
                    Title
                  </label>
                  <input
                    id="add-title-input"
                    type="text"
                    className="form-input"
                    required
                    value={addTitle}
                    onChange={(e) => setAddTitle(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="add-section-select">
                    Section
                  </label>
                  <select
                    id="add-section-select"
                    className="form-select"
                    value={addSectionId}
                    onChange={(e) => setAddSectionId(e.target.value)}
                  >
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="add-side-select">
                    Wedding Side
                  </label>
                  <select
                    id="add-side-select"
                    className="form-select"
                    value={addSide}
                    onChange={(e) => setAddSide(e.target.value as MediaSide)}
                  >
                    <option value="both">Both</option>
                    <option value="bride">Bride&apos;s Side</option>
                    <option value="groom">Groom&apos;s Side</option>
                  </select>
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="add-perspective-select">
                    Perspective
                  </label>
                  <select
                    id="add-perspective-select"
                    className="form-select"
                    value={addPerspective}
                    onChange={(e) =>
                      setAddPerspective(e.target.value as MediaPerspective)
                    }
                  >
                    <option value="main-event">Main Event</option>
                    <option value="guest-view">Guest View</option>
                    <option value="both">Both</option>
                  </select>
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="add-aspect-select">
                    Card Framing
                  </label>
                  <select
                    id="add-aspect-select"
                    className="form-select"
                    value={addAspect}
                    onChange={(e) =>
                      setAddAspect(
                        e.target.value as "landscape" | "portrait" | "square" | "wide"
                      )
                    }
                  >
                    <option value="landscape">Landscape (4:3)</option>
                    <option value="portrait">Portrait (3:4)</option>
                    <option value="square">Square (1:1)</option>
                    <option value="wide">Wide (16:9)</option>
                  </select>
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="add-credit-input">
                    Credit (optional)
                  </label>
                  <input
                    id="add-credit-input"
                    type="text"
                    className="form-input"
                    placeholder="Photographer or guest name"
                    value={addCredit}
                    onChange={(e) => setAddCredit(e.target.value)}
                  />
                </div>
                <div className="form-field" data-span="2">
                  <label className="form-label" htmlFor="add-caption-input">
                    Caption
                  </label>
                  <textarea
                    id="add-caption-input"
                    className="form-textarea"
                    value={addCaption}
                    onChange={(e) => setAddCaption(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <button
                    type="button"
                    className="admin-btn"
                    style={{ justifyContent: "flex-start" }}
                    onClick={() => setAddVisible((prev) => !prev)}
                  >
                    {addVisible ? <Eye size={14} /> : <EyeOff size={14} />}
                    {addVisible ? "Publish immediately" : "Save as hidden draft"}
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
                {submitting
                  ? "Saving..."
                  : addTab === "upload"
                    ? "Upload & Add"
                    : "Save Media Link"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editingItem && (
        <div
          className="admin-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingItem(null);
          }}
        >
          <form className="admin-modal" onSubmit={submitEdit}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Edit Media Details</h3>
              <button
                type="button"
                className="icon-circle-btn"
                onClick={() => setEditingItem(null)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>
            <div className="admin-modal-body">
              <div className="form-grid">
                <div className="form-field">
                  <label className="form-label" htmlFor="edit-media-title">
                    Title
                  </label>
                  <input
                    id="edit-media-title"
                    type="text"
                    className="form-input"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="edit-media-credit">
                    Credit
                  </label>
                  <input
                    id="edit-media-credit"
                    type="text"
                    className="form-input"
                    value={editCredit}
                    onChange={(e) => setEditCredit(e.target.value)}
                  />
                </div>
                <div className="form-field" data-span="2">
                  <label className="form-label" htmlFor="edit-media-caption">
                    Caption
                  </label>
                  <textarea
                    id="edit-media-caption"
                    className="form-textarea"
                    value={editCaption}
                    onChange={(e) => setEditCaption(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="edit-media-provider">
                    Storage Provider
                  </label>
                  <select
                    id="edit-media-provider"
                    className="form-select"
                    value={editProvider}
                    onChange={(e) =>
                      setEditProvider(e.target.value as MediaStorageProviderId)
                    }
                  >
                    <option value="local">Local Disk</option>
                    <option value="s3">Amazon S3</option>
                    <option value="r2">Cloudflare R2</option>
                    <option value="cloudflare-stream">Cloudflare Stream</option>
                    <option value="external">External URL</option>
                  </select>
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="edit-media-aspect">
                    Framing
                  </label>
                  <select
                    id="edit-media-aspect"
                    className="form-select"
                    value={editAspect}
                    onChange={(e) =>
                      setEditAspect(
                        e.target.value as "landscape" | "portrait" | "square" | "wide"
                      )
                    }
                  >
                    <option value="landscape">Landscape (4:3)</option>
                    <option value="portrait">Portrait (3:4)</option>
                    <option value="square">Square (1:1)</option>
                    <option value="wide">Wide (16:9)</option>
                  </select>
                </div>
                <div className="form-field" data-span="2">
                  <label className="form-label" htmlFor="edit-media-url">
                    Media URL
                  </label>
                  <input
                    id="edit-media-url"
                    type="text"
                    className="form-input"
                    value={editUrl}
                    onChange={(e) => setEditUrl(e.target.value)}
                  />
                </div>
                <div className="form-field" data-span="2">
                  <label className="form-label" htmlFor="edit-media-thumb">
                    Thumbnail / Poster URL
                  </label>
                  <input
                    id="edit-media-thumb"
                    type="text"
                    className="form-input"
                    value={editThumbUrl}
                    onChange={(e) => setEditThumbUrl(e.target.value)}
                  />
                </div>
                {editProvider === "cloudflare-stream" && (
                  <div className="form-field" data-span="2">
                    <label className="form-label" htmlFor="edit-stream-uid">
                      Cloudflare Stream UID
                    </label>
                    <input
                      id="edit-stream-uid"
                      type="text"
                      className="form-input"
                      value={editStreamUid}
                      onChange={(e) => setEditStreamUid(e.target.value)}
                    />
                  </div>
                )}
              </div>
            </div>
            <div className="admin-modal-footer">
              <button
                type="button"
                className="admin-btn"
                onClick={() => setEditingItem(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="admin-btn"
                data-variant="primary"
                disabled={submitting}
              >
                {submitting ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
