"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  KeyRound,
  LogOut,
  Upload,
} from "lucide-react";
import { formatPerspectiveLabel, formatSideLabel } from "@/lib/filters";
import type {
  GuestGrantSummary,
  MediaPerspective,
  MediaSide,
} from "@/types/gallery";

export interface GuestAllowedSection {
  id: string;
  title: string;
  eyebrow: string;
  slug: string;
  visible: boolean;
}

export interface GuestUploadedItemSummary {
  id: string;
  title: string;
  kind: "image" | "video";
  sectionId: string;
  side: MediaSide;
  perspective: MediaPerspective;
  thumbnailUrl: string;
  url: string;
  approvalStatus: "approved" | "pending";
  visible: boolean;
  createdAt: string;
}

interface GuestUploadPortalProps {
  coupleNames: string;
  eventDate: string;
  prefillUsername: string;
  initialAuthenticated: boolean;
  initialReason?: string;
  initialGrant: GuestGrantSummary | null;
  initialAllowedSections: GuestAllowedSection[];
  initialUploadedItems: GuestUploadedItemSummary[];
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return "Expired";
  const totalSec = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) return `${hrs}h ${mins}m remaining`;
  return `${mins}m ${secs}s remaining`;
}

export function GuestUploadPortal({
  coupleNames,
  eventDate,
  prefillUsername,
  initialAuthenticated,
  initialReason,
  initialGrant,
  initialAllowedSections,
  initialUploadedItems,
}: GuestUploadPortalProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [grant, setGrant] = useState<GuestGrantSummary | null>(initialGrant);
  const [allowedSections, setAllowedSections] = useState<GuestAllowedSection[]>(
    initialAllowedSections
  );
  const [uploadedItems, setUploadedItems] = useState<GuestUploadedItemSummary[]>(
    initialUploadedItems
  );

  // Sign-In state
  const [username, setUsername] = useState(prefillUsername);
  const [passcode, setPasscode] = useState("");
  const [authError, setAuthError] = useState(() => {
    if (initialReason === "revoked") {
      return "Your previous guest login was terminated by the host. Please request new credentials.";
    }
    if (initialReason === "expired") {
      return "Your previous guest login has expired. Please request new credentials.";
    }
    return "";
  });
  const [loggingIn, setLoggingIn] = useState(false);

  // Live countdown ticker
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    if (!authenticated || !grant) return;
    const interval = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => window.clearInterval(interval);
  }, [authenticated, grant]);

  // Upload form state
  const [sectionId, setSectionId] = useState(initialAllowedSections[0]?.id || "");
  const [side, setSide] = useState<MediaSide>(
    initialGrant?.sideRule === "both" ? "both" : (initialGrant?.sideRule ?? "both")
  );
  const [perspective, setPerspective] = useState<MediaPerspective>(
    initialGrant?.perspectiveRule === "both"
      ? "guest-view"
      : (initialGrant?.perspectiveRule ?? "guest-view")
  );
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setLoggingIn(true);
    try {
      const res = await fetch("/api/guest/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), passcode: passcode.trim() }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        grant?: GuestGrantSummary;
        allowedSections?: GuestAllowedSection[];
        uploadedItems?: GuestUploadedItemSummary[];
      };
      if (!res.ok || !payload.grant) {
        setAuthError(
          payload.error || `Sign-in failed (HTTP ${res.status}). Check your username and passcode.`
        );
        return;
      }
      setGrant(payload.grant);
      const nextSections = payload.allowedSections ?? [];
      setAllowedSections(nextSections);
      setSectionId(nextSections[0]?.id || "");
      setSide(payload.grant.sideRule === "both" ? "both" : payload.grant.sideRule);
      setPerspective(
        payload.grant.perspectiveRule === "both"
          ? "guest-view"
          : payload.grant.perspectiveRule
      );
      setUploadedItems(payload.uploadedItems ?? []);
      setAuthenticated(true);
      setPasscode("");
      setNowMs(Date.now());
    } catch {
      setAuthError("Unable to reach the server. Please try again.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/guest/auth", { method: "DELETE" });
    setAuthenticated(false);
    setGrant(null);
    setAllowedSections([]);
    setUploadedItems([]);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grant) return;
    setUploadStatus(null);

    if (selectedFiles.length === 0) {
      setUploadStatus({ tone: "error", text: "Choose at least one photo or video." });
      return;
    }

    const remaining = Math.max(0, grant.maxFiles - grant.uploadedCount);
    if (selectedFiles.length > remaining) {
      setUploadStatus({
        tone: "error",
        text: `You selected ${selectedFiles.length} files, but only ${remaining} upload slot${remaining === 1 ? "" : "s"} remain.`,
      });
      return;
    }

    const maxBytes = grant.maxFileSizeMb * 1024 * 1024;
    const oversized = selectedFiles.find((f) => f.size > maxBytes);
    if (oversized) {
      setUploadStatus({
        tone: "error",
        text: `"${oversized.name}" exceeds the ${grant.maxFileSizeMb} MB per-file limit.`,
      });
      return;
    }

    setUploading(true);
    let successCount = 0;
    try {
      for (const file of selectedFiles) {
        const form = new FormData();
        form.append("file", file);
        form.append("sectionId", sectionId);
        form.append("side", side);
        form.append("perspective", perspective);
        if (selectedFiles.length === 1 && title.trim()) {
          form.append("title", title.trim());
        }
        if (caption.trim()) {
          form.append("caption", caption.trim());
        }

        const res = await fetch("/api/guest/upload", {
          method: "POST",
          body: form,
        });
        const payload = (await res.json()) as {
          error?: string;
          grant?: GuestGrantSummary;
          item?: GuestUploadedItemSummary;
        };

        if (res.status === 401) {
          setAuthenticated(false);
          setGrant(null);
          setAuthError(
            payload.error || "Your guest login is no longer active."
          );
          return;
        }

        if (!res.ok || !payload.item || !payload.grant) {
          throw new Error(payload.error || `Failed to upload "${file.name}".`);
        }

        successCount += 1;
        setGrant(payload.grant);
        setUploadedItems((prev) => [payload.item!, ...prev]);
      }

      setSelectedFiles([]);
      setTitle("");
      setCaption("");
      setUploadStatus({
        tone: "success",
        text: grant.requireApproval
          ? `Uploaded ${successCount} file${successCount === 1 ? "" : "s"}. They are pending host approval before appearing in the gallery.`
          : `Uploaded and published ${successCount} file${successCount === 1 ? "" : "s"} to the gallery.`,
      });
    } catch (error) {
      setUploadStatus({
        tone: "error",
        text:
          error instanceof Error ? error.message : "Upload failed unexpectedly.",
      });
    } finally {
      setUploading(false);
    }
  };

  if (!authenticated || !grant) {
    return (
      <div className="admin-auth-page">
        <form className="admin-auth-card" onSubmit={handleLogin}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.55rem",
              color: "var(--bronze)",
            }}
          >
            <KeyRound size={18} />
            <span
              style={{
                fontSize: "0.72rem",
                letterSpacing: "0.18em",
                textTransform: "uppercase",
                fontWeight: 700,
              }}
            >
              Guest Upload Portal
            </span>
          </div>
          <h1
            style={{
              fontFamily: "var(--font-display)",
              fontSize: "2.1rem",
              fontWeight: 500,
              margin: 0,
            }}
          >
            Share Your Moments
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: "0.88rem",
              color: "var(--muted-stone)",
              lineHeight: 1.5,
            }}
          >
            Enter the temporary username and passcode provided for{" "}
            <strong>{coupleNames}</strong> ({eventDate}).
          </p>

          <div className="form-field">
            <label className="form-label" htmlFor="guest-username-input">
              Guest Username
            </label>
            <input
              id="guest-username-input"
              type="text"
              required
              autoComplete="username"
              className="form-input"
              placeholder="e.g., sofia-a3f1"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="guest-passcode-input">
              Temporary Passcode
            </label>
            <input
              id="guest-passcode-input"
              type="text"
              required
              autoComplete="off"
              className="form-input"
              placeholder="XXXX-XXXX-XXXX"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
            />
          </div>

          {authError && (
            <div id="guest-login-error" className="auth-notice" data-tone="error">
              {authError}
            </div>
          )}

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "0.75rem",
            }}
          >
            <Link href="/" className="admin-btn">
              Back to Gallery
            </Link>
            <button
              id="guest-login-btn"
              type="submit"
              className="admin-btn"
              data-variant="primary"
              disabled={loggingIn}
            >
              {loggingIn ? "Signing in..." : "Sign In"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  const remainingFiles = Math.max(0, grant.maxFiles - grant.uploadedCount);
  const remainingMs = Math.max(0, Date.parse(grant.expiresAt) - nowMs);
  const quotaPct = Math.min(
    100,
    Math.round((grant.uploadedCount / Math.max(1, grant.maxFiles)) * 100)
  );
  const sectionTitleMap = new Map(allowedSections.map((s) => [s.id, s.title]));

  return (
    <div className="guest-portal-shell">
      <header className="admin-header">
        <div className="admin-header-inner">
          <div className="admin-brand">
            <h1 className="admin-brand-title">{coupleNames}</h1>
            <span className="admin-brand-sub">Guest Upload</span>
          </div>
          <div className="admin-header-actions">
            <span className="admin-badge">
              <Clock size={13} />
              {formatCountdown(remainingMs)}
            </span>
            <Link href="/" className="admin-btn">
              View Gallery
            </Link>
            <button
              id="guest-logout-btn"
              type="button"
              className="admin-btn"
              onClick={handleLogout}
            >
              <LogOut size={13} />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="guest-portal-main">
        <div className="admin-card">
          <div className="admin-panel-header" style={{ marginBottom: "0.9rem" }}>
            <div>
              <h2 className="admin-panel-title">Welcome, {grant.guestName}</h2>
              <p className="admin-panel-desc">
                {grant.requireApproval
                  ? "Uploaded photos and videos are reviewed by the couple before appearing publicly. Unapproved files are removed."
                  : "Uploaded photos and videos publish directly to the selected wedding chapter."}
              </p>
            </div>
          </div>

          <div className="grant-quota-bar">
            <div className="quota-track" style={{ width: 220 }}>
              <div className="quota-fill" style={{ width: `${quotaPct}%` }} />
            </div>
            <span className="grant-meta-line">
              <strong>
                {grant.uploadedCount} / {grant.maxFiles}
              </strong>{" "}
              files used ({remainingFiles} remaining) · Max{" "}
              <strong>{grant.maxFileSizeMb} MB</strong> per file
            </span>
          </div>
        </div>

        <form id="guest-upload-form" className="admin-card" onSubmit={handleUpload}>
          <h2 className="admin-panel-title" style={{ marginBottom: "1rem" }}>
            Upload Photos &amp; Videos
          </h2>

          {remainingFiles === 0 ? (
            <div className="auth-notice" data-tone="warn">
              You have reached your {grant.maxFiles}-file limit for this temporary login. Ask the host if you need additional uploads.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <label className="upload-dropzone">
                <Upload size={22} color="var(--bronze)" />
                <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                  {selectedFiles.length > 0
                    ? `${selectedFiles.length} file${selectedFiles.length === 1 ? "" : "s"} selected`
                    : "Tap or drag photos & videos here"}
                </span>
                <span style={{ fontSize: "0.78rem", color: "var(--muted-stone)" }}>
                  JPG, PNG, WebP, AVIF, MP4, WebM, MOV · up to {grant.maxFileSizeMb} MB each
                </span>
                <input
                  id="guest-file-input"
                  type="file"
                  multiple
                  accept="image/*,video/mp4,video/webm,video/quicktime"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    setSelectedFiles(files);
                    setUploadStatus(null);
                  }}
                />
              </label>

              <div className="form-grid">
                <div className="form-field">
                  <label className="form-label" htmlFor="guest-section-select">
                    Wedding Section
                  </label>
                  <select
                    id="guest-section-select"
                    className="form-select"
                    value={sectionId}
                    onChange={(e) => setSectionId(e.target.value)}
                  >
                    {allowedSections.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        {sec.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="guest-side-select">
                    Wedding Side
                  </label>
                  {grant.sideRule === "both" ? (
                    <select
                      id="guest-side-select"
                      className="form-select"
                      value={side}
                      onChange={(e) => setSide(e.target.value as MediaSide)}
                    >
                      <option value="both">Both</option>
                      <option value="bride">Bride&apos;s Side</option>
                      <option value="groom">Groom&apos;s Side</option>
                    </select>
                  ) : (
                    <div className="form-input" style={{ background: "#faf8f5" }}>
                      {formatSideLabel(grant.sideRule)} (assigned)
                    </div>
                  )}
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="guest-perspective-select">
                    View / Perspective
                  </label>
                  {grant.perspectiveRule === "both" ? (
                    <select
                      id="guest-perspective-select"
                      className="form-select"
                      value={perspective}
                      onChange={(e) =>
                        setPerspective(e.target.value as MediaPerspective)
                      }
                    >
                      <option value="guest-view">Guest View</option>
                      <option value="main-event">Main Event</option>
                      <option value="both">Both</option>
                    </select>
                  ) : (
                    <div className="form-input" style={{ background: "#faf8f5" }}>
                      {formatPerspectiveLabel(grant.perspectiveRule)} (assigned)
                    </div>
                  )}
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="guest-title-input">
                    Title (optional, single file)
                  </label>
                  <input
                    id="guest-title-input"
                    type="text"
                    className="form-input"
                    placeholder="e.g., Dancing with grandparents"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>

                <div className="form-field" data-span="2">
                  <label className="form-label" htmlFor="guest-caption-input">
                    Short Note / Caption (optional)
                  </label>
                  <textarea
                    id="guest-caption-input"
                    className="form-textarea"
                    placeholder="Add a memory for Elena & Julian..."
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                  />
                </div>
              </div>

              {uploadStatus && (
                <div
                  className="auth-notice"
                  data-tone={uploadStatus.tone === "error" ? "error" : "warn"}
                >
                  {uploadStatus.tone === "success" && (
                    <CheckCircle2
                      size={14}
                      style={{ verticalAlign: "text-bottom", marginRight: 6 }}
                    />
                  )}
                  {uploadStatus.text}
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button
                  id="guest-upload-submit"
                  type="submit"
                  className="admin-btn"
                  data-variant="primary"
                  disabled={uploading || selectedFiles.length === 0}
                >
                  <Upload size={15} />
                  {uploading ? "Uploading..." : "Upload Selected"}
                </button>
              </div>
            </div>
          )}
        </form>

        {uploadedItems.length > 0 && (
          <div className="admin-card">
            <h2 className="admin-panel-title" style={{ marginBottom: "1rem" }}>
              Your Uploaded Moments ({uploadedItems.length})
            </h2>
            <div className="guest-uploads-grid">
              {uploadedItems.map((item) => (
                <div key={item.id} className="guest-upload-tile">
                  <div className="guest-upload-tile-media">
                    {item.kind === "video" ? (
                      <video src={item.url} controls preload="metadata" />
                    ) : (
                      <img src={item.thumbnailUrl || item.url} alt={item.title} />
                    )}
                  </div>
                  <div className="guest-upload-tile-meta">
                    <span
                      className="status-chip"
                      data-tone={item.approvalStatus === "pending" ? "pending" : undefined}
                      data-visible={item.approvalStatus === "approved" ? "true" : "false"}
                      style={{ alignSelf: "flex-start" }}
                    >
                      {item.approvalStatus === "pending"
                        ? "Pending Approval"
                        : "Published"}
                    </span>
                    <strong style={{ fontSize: "0.86rem" }}>{item.title}</strong>
                    <span style={{ fontSize: "0.74rem", color: "var(--muted-stone)" }}>
                      {sectionTitleMap.get(item.sectionId) || "Section"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
