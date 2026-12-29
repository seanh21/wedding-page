"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
  XCircle,
} from "lucide-react";
import { formatPerspectiveLabel, formatSideLabel } from "@/lib/filters";
import type {
  GuestGrantSummary,
  MediaItem,
  MediaPerspective,
  MediaSide,
  WeddingSection,
} from "@/types/gallery";

interface IssuedCredentials {
  guestName: string;
  username: string;
  passcode: string;
  expiresAt: string;
  uploadPath: string;
}

interface GuestAccessManagerProps {
  sections: WeddingSection[];
  media: MediaItem[];
  grants: GuestGrantSummary[];
  onRefresh: () => Promise<void>;
  onNotify: (message: string, tone?: "default" | "error") => void;
}

const DURATION_PRESETS = [
  { label: "30 min", minutes: 30 },
  { label: "1 hour", minutes: 60 },
  { label: "2 hours (Default)", minutes: 120 },
  { label: "6 hours", minutes: 360 },
  { label: "24 hours", minutes: 1440 },
];

function formatExpiry(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  if (minutes % 60 === 0) {
    const hrs = minutes / 60;
    return hrs === 1 ? "1 hr" : `${hrs} hrs`;
  }
  return `${(minutes / 60).toFixed(1)} hrs`;
}

export function GuestAccessManager({
  sections,
  media,
  grants,
  onRefresh,
  onNotify,
}: GuestAccessManagerProps) {
  const [guestName, setGuestName] = useState("");
  const [customUsername, setCustomUsername] = useState("");
  const [maxFiles, setMaxFiles] = useState(10);
  const [maxFileSizeMb, setMaxFileSizeMb] = useState(10);
  const [durationMinutes, setDurationMinutes] = useState(120);
  const [selectedSectionIds, setSelectedSectionIds] = useState<string[]>(() =>
    sections.filter((s) => s.visible).map((s) => s.id)
  );
  const [sideRule, setSideRule] = useState<MediaSide>("both");
  const [perspectiveRule, setPerspectiveRule] =
    useState<MediaPerspective>("guest-view");
  const [requireApproval, setRequireApproval] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [issuedCredentials, setIssuedCredentials] =
    useState<IssuedCredentials | null>(null);

  const pendingItems = media.filter((m) => m.approvalStatus === "pending");
  const sectionTitleMap = new Map(sections.map((s) => [s.id, s.title]));

  const toggleSection = (id: string) => {
    setSelectedSectionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCreateGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName.trim()) {
      onNotify("Enter a guest name or group label.", "error");
      return;
    }
    if (selectedSectionIds.length === 0) {
      onNotify("Select at least one allowed section.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/guest-grants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestName: guestName.trim(),
          username: customUsername.trim() || undefined,
          maxFiles,
          maxFileSizeMb,
          durationMinutes,
          allowedSectionIds: selectedSectionIds,
          sideRule,
          perspectiveRule,
          requireApproval,
        }),
      });
      const payload = (await res.json()) as {
        error?: string;
        grant?: GuestGrantSummary;
        credentials?: {
          username: string;
          passcode: string;
          expiresAt: string;
          uploadPath: string;
        };
      };
      if (!res.ok || !payload.grant || !payload.credentials) {
        throw new Error(payload.error || "Could not create guest login.");
      }

      setIssuedCredentials({
        guestName: payload.grant.guestName,
        ...payload.credentials,
      });
      setGuestName("");
      setCustomUsername("");
      await onRefresh();
      onNotify(`Issued transient login for ${payload.grant.guestName}.`);
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : "Could not issue credentials.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (grant: GuestGrantSummary) => {
    setBusyId(grant.id);
    try {
      const res = await fetch(`/api/guest-grants/${grant.id}/revoke`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to terminate login.");
      await onRefresh();
      onNotify(`Terminated login for ${grant.guestName}.`);
    } catch {
      onNotify("Could not terminate guest login.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleReissue = async (grant: GuestGrantSummary) => {
    setBusyId(grant.id);
    try {
      const res = await fetch(`/api/guest-grants/${grant.id}/reissue`, {
        method: "POST",
      });
      const payload = (await res.json()) as {
        error?: string;
        grant?: GuestGrantSummary;
        credentials?: {
          username: string;
          passcode: string;
          expiresAt: string;
          uploadPath: string;
        };
      };
      if (!res.ok || !payload.grant || !payload.credentials) {
        throw new Error(payload.error || "Could not reissue credentials.");
      }
      setIssuedCredentials({
        guestName: payload.grant.guestName,
        ...payload.credentials,
      });
      await onRefresh();
      onNotify(`Issued new credentials for ${payload.grant.guestName}.`);
    } catch (error) {
      onNotify(
        error instanceof Error
          ? error.message
          : "Could not issue new credentials.",
        "error"
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteGrant = async (grant: GuestGrantSummary) => {
    if (!window.confirm(`Remove history record for "${grant.guestName}"?`)) {
      return;
    }
    setBusyId(grant.id);
    try {
      const res = await fetch(`/api/guest-grants/${grant.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      await onRefresh();
      onNotify("Removed guest login record.");
    } catch {
      onNotify("Could not delete guest login record.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewMedia = async (
    item: MediaItem,
    action: "approve" | "reject"
  ) => {
    if (
      action === "reject" &&
      !window.confirm(
        `Reject and permanently delete "${item.title}"? This removes the file from storage.`
      )
    ) {
      return;
    }
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/media/${item.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, publish: true }),
      });
      if (!res.ok) throw new Error("Review action failed");
      await onRefresh();
      onNotify(
        action === "approve"
          ? `Approved & published "${item.title}".`
          : `Rejected and deleted "${item.title}".`
      );
    } catch {
      onNotify("Could not complete media review.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const copyCredentials = async () => {
    if (!issuedCredentials) return;
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const text = [
      `Wedding Guest Upload Credentials (${issuedCredentials.guestName})`,
      `Portal: ${origin}${issuedCredentials.uploadPath}`,
      `Username: ${issuedCredentials.username}`,
      `Passcode: ${issuedCredentials.passcode}`,
      `Expires: ${formatExpiry(issuedCredentials.expiresAt)}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      onNotify("Copied invite details to clipboard.");
    } catch {
      onNotify("Select and copy the credentials manually.", "error");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      {/* Card 1: Pending Media Approvals Queue */}
      <div className="admin-card">
        <div className="admin-panel-header" style={{ marginBottom: "1rem" }}>
          <div>
            <h2
              className="admin-panel-title"
              style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
            >
              <ShieldCheck size={22} color="var(--bronze)" />
              Pending Guest Media Approvals ({pendingItems.length})
            </h2>
            <p className="admin-panel-desc">
              Uploads requiring Super User review remain hidden from the public gallery until approved. Rejecting permanently deletes both the database entry and the stored file.
            </p>
          </div>
        </div>

        {pendingItems.length === 0 ? (
          <p
            style={{
              margin: 0,
              padding: "1.1rem",
              borderRadius: "var(--radius-sm)",
              background: "#faf8f5",
              border: "1px dashed var(--border-light)",
              fontSize: "0.86rem",
              color: "var(--muted-stone)",
            }}
          >
            No guest uploads are waiting for approval right now.
          </p>
        ) : (
          <div className="approval-grid">
            {pendingItems.map((item) => (
              <div
                key={item.id}
                id={`approval-card-${item.id}`}
                className="approval-card"
              >
                <div className="approval-media-wrap">
                  {item.kind === "video" ? (
                    <video
                      src={item.url}
                      controls
                      preload="metadata"
                      className="approval-media"
                    />
                  ) : (
                    <img
                      src={item.thumbnailUrl || item.url}
                      alt={item.title}
                      className="approval-media"
                    />
                  )}
                </div>
                <div className="approval-body">
                  <div className="admin-inline-row">
                    <span className="status-chip" data-tone="pending">
                      Pending Review
                    </span>
                    <span style={{ fontSize: "0.72rem", color: "var(--muted-stone)" }}>
                      {item.uploadedByGuestName || "Guest"}
                    </span>
                  </div>
                  <h3 className="admin-media-title">{item.title}</h3>
                  {item.caption && (
                    <p className="admin-media-caption">{item.caption}</p>
                  )}
                  <div className="audio-usage-row">
                    <span className="audio-usage-chip">
                      {sectionTitleMap.get(item.sectionId) || "Section"}
                    </span>
                    <span className="audio-usage-chip">
                      {formatSideLabel(item.side)}
                    </span>
                    <span className="audio-usage-chip">
                      {formatPerspectiveLabel(item.perspective)}
                    </span>
                  </div>
                  <div className="approval-actions">
                    <button
                      id={`approve-media-${item.id}`}
                      type="button"
                      className="admin-btn"
                      data-variant="primary"
                      data-size="sm"
                      disabled={busyId === item.id}
                      onClick={() => handleReviewMedia(item, "approve")}
                    >
                      <Check size={14} />
                      Approve &amp; Publish
                    </button>
                    <button
                      id={`reject-media-${item.id}`}
                      type="button"
                      className="admin-btn"
                      data-variant="danger"
                      data-size="sm"
                      disabled={busyId === item.id}
                      onClick={() => handleReviewMedia(item, "reject")}
                    >
                      <Trash2 size={14} />
                      Reject &amp; Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* One-Time Issued Credentials Callout */}
      {issuedCredentials && (
        <div
          id="issued-credentials-card"
          className="credentials-reveal-card"
          role="status"
        >
          <div className="admin-inline-row">
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <KeyRound size={18} color="var(--bronze)" />
              <strong style={{ fontSize: "0.96rem" }}>
                One-Time Credentials for {issuedCredentials.guestName}
              </strong>
            </div>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <button
                type="button"
                className="admin-btn"
                data-size="sm"
                onClick={copyCredentials}
              >
                <Copy size={13} />
                Copy Invite Details
              </button>
              <Link
                href={issuedCredentials.uploadPath}
                target="_blank"
                className="admin-btn"
                data-size="sm"
              >
                Open /upload
                <ExternalLink size={12} />
              </Link>
              <button
                type="button"
                className="admin-btn"
                data-size="sm"
                onClick={() => setIssuedCredentials(null)}
              >
                Dismiss
              </button>
            </div>
          </div>

          <p
            style={{
              margin: 0,
              fontSize: "0.8rem",
              color: "var(--muted-stone)",
            }}
          >
            Save or share these now — passcodes are hashed with <code>scrypt</code> and cannot be viewed again. If terminated or expired, issue new credentials.
          </p>

          <div className="credentials-grid">
            <div className="credential-box">
              <span className="credential-label">Guest Username</span>
              <code id="issued-guest-username" className="credential-value">
                {issuedCredentials.username}
              </code>
            </div>
            <div className="credential-box">
              <span className="credential-label">One-Time Passcode</span>
              <code id="issued-guest-passcode" className="credential-value">
                {issuedCredentials.passcode}
              </code>
            </div>
            <div className="credential-box">
              <span className="credential-label">Expires</span>
              <span className="credential-value" style={{ fontFamily: "inherit" }}>
                {formatExpiry(issuedCredentials.expiresAt)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Card 2: Create Transient Guest Login */}
      <form
        id="create-guest-grant-form"
        className="admin-card"
        onSubmit={handleCreateGrant}
      >
        <div className="admin-panel-header" style={{ marginBottom: "1.2rem" }}>
          <div>
            <h2
              className="admin-panel-title"
              style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
            >
              <UserPlus size={22} color="var(--bronze)" />
              Create Transient Guest Login
            </h2>
            <p className="admin-panel-desc">
              Issue temporary credentials scoped to specific sections, metadata tags, file count, size limit, and approval rules.
            </p>
          </div>
          <button
            id="admin-create-guest-btn"
            type="submit"
            className="admin-btn"
            data-variant="primary"
            disabled={submitting}
          >
            <KeyRound size={15} />
            {submitting ? "Issuing..." : "Issue Guest Login"}
          </button>
        </div>

        <div className="form-grid">
          <div className="form-field">
            <label className="form-label" htmlFor="guest-grant-name">
              Guest Name / Group
            </label>
            <input
              id="guest-grant-name"
              type="text"
              className="form-input"
              required
              placeholder="e.g., Sofia (Bridesmaid)"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="guest-grant-username">
              Custom Username (optional)
            </label>
            <input
              id="guest-grant-username"
              type="text"
              className="form-input"
              placeholder="Leave blank to auto-generate"
              value={customUsername}
              onChange={(e) => setCustomUsername(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="guest-max-files">
              Max Files Allowed
            </label>
            <input
              id="guest-max-files"
              type="number"
              min={1}
              max={200}
              className="form-input"
              value={maxFiles}
              onChange={(e) => setMaxFiles(Number(e.target.value) || 10)}
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="guest-max-mb">
              Max File Size (MB per file)
            </label>
            <input
              id="guest-max-mb"
              type="number"
              min={1}
              max={100}
              className="form-input"
              value={maxFileSizeMb}
              onChange={(e) => setMaxFileSizeMb(Number(e.target.value) || 10)}
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="guest-duration-select">
              Expiration Duration
            </label>
            <select
              id="guest-duration-select"
              className="form-select"
              value={
                DURATION_PRESETS.some((p) => p.minutes === durationMinutes)
                  ? String(durationMinutes)
                  : "custom"
              }
              onChange={(e) => {
                if (e.target.value !== "custom") {
                  setDurationMinutes(Number(e.target.value));
                }
              }}
            >
              {DURATION_PRESETS.map((preset) => (
                <option key={preset.minutes} value={preset.minutes}>
                  {preset.label}
                </option>
              ))}
              <option value="custom">Custom minutes ({durationMinutes})</option>
            </select>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="guest-duration-minutes">
              Custom Duration (minutes)
            </label>
            <input
              id="guest-duration-minutes"
              type="number"
              min={5}
              max={10080}
              className="form-input"
              value={durationMinutes}
              onChange={(e) =>
                setDurationMinutes(Math.max(5, Number(e.target.value) || 120))
              }
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="guest-side-rule">
              Allowed Wedding Side
            </label>
            <select
              id="guest-side-rule"
              className="form-select"
              value={sideRule}
              onChange={(e) => setSideRule(e.target.value as MediaSide)}
            >
              <option value="both">Both (guest can choose)</option>
              <option value="bride">Bride&apos;s Side only</option>
              <option value="groom">Groom&apos;s Side only</option>
            </select>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="guest-perspective-rule">
              Allowed Perspective
            </label>
            <select
              id="guest-perspective-rule"
              className="form-select"
              value={perspectiveRule}
              onChange={(e) =>
                setPerspectiveRule(e.target.value as MediaPerspective)
              }
            >
              <option value="guest-view">Guest View only</option>
              <option value="main-event">Main Event only</option>
              <option value="both">Both (guest can choose)</option>
            </select>
          </div>

          <div className="form-field" data-span="2">
            <div className="admin-inline-row" style={{ marginBottom: "0.25rem" }}>
              <span className="form-label">Allowed Sections</span>
              <div style={{ display: "inline-flex", gap: "0.4rem" }}>
                <button
                  type="button"
                  className="admin-btn"
                  data-size="sm"
                  onClick={() => setSelectedSectionIds(sections.map((s) => s.id))}
                >
                  Select All
                </button>
                <button
                  type="button"
                  className="admin-btn"
                  data-size="sm"
                  onClick={() => setSelectedSectionIds([])}
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="checkbox-section-grid">
              {sections.map((sec) => {
                const checked = selectedSectionIds.includes(sec.id);
                return (
                  <label
                    key={sec.id}
                    className="checkbox-section-item"
                    data-checked={checked ? "true" : "false"}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSection(sec.id)}
                    />
                    <span>
                      {sec.title}
                      {!sec.visible ? " (hidden)" : ""}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="form-field" data-span="2">
            <span className="form-label">Moderation / Approval</span>
            <label className="checkbox-section-item" data-checked={requireApproval ? "true" : "false"}>
              <input
                id="guest-require-approval"
                type="checkbox"
                checked={requireApproval}
                onChange={(e) => setRequireApproval(e.target.checked)}
              />
              <span>
                Require Super User approval before publishing (unapproved/rejected media is permanently deleted)
              </span>
            </label>
          </div>
        </div>
      </form>

      {/* Card 3: Issued Guest Credentials List */}
      <div className="admin-card">
        <div className="admin-panel-header" style={{ marginBottom: "1rem" }}>
          <div>
            <h2 className="admin-panel-title">
              Issued Guest Logins ({grants.length})
            </h2>
            <p className="admin-panel-desc">
              Terminate any active login instantly or issue fresh credentials with the same permissions and limits.
            </p>
          </div>
          <Link href="/upload" target="_blank" className="admin-btn" data-size="sm">
            Guest Portal (/upload)
            <ExternalLink size={12} />
          </Link>
        </div>

        {grants.length === 0 ? (
          <p
            style={{
              margin: 0,
              padding: "1.1rem",
              borderRadius: "var(--radius-sm)",
              background: "#faf8f5",
              border: "1px dashed var(--border-light)",
              fontSize: "0.86rem",
              color: "var(--muted-stone)",
            }}
          >
            No transient guest logins issued yet. Create one above to share upload access.
          </p>
        ) : (
          <div className="grants-list">
            {grants.map((grant) => {
              const pct = Math.min(
                100,
                Math.round((grant.uploadedCount / Math.max(1, grant.maxFiles)) * 100)
              );
              return (
                <div
                  key={grant.id}
                  id={`grant-row-${grant.id}`}
                  className="grant-row-card"
                >
                  <div className="grant-row-main">
                    <div className="section-row-top">
                      <h3 className="audio-assign-title">{grant.guestName}</h3>
                      <span
                        className="status-chip"
                        data-tone={grant.status}
                        data-visible={grant.status === "active" ? "true" : "false"}
                      >
                        {grant.status === "limit-reached"
                          ? "Limit Reached"
                          : grant.status}
                      </span>
                    </div>
                    <div className="grant-meta-line">
                      <code>{grant.username}</code>
                      <span>·</span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                        <Clock size={12} />
                        {grant.status === "revoked"
                          ? `Terminated ${formatExpiry(grant.revokedAt || grant.expiresAt)}`
                          : grant.status === "expired"
                            ? `Expired ${formatExpiry(grant.expiresAt)}`
                            : `Expires ${formatExpiry(grant.expiresAt)} (${formatDuration(grant.durationMinutes)})`}
                      </span>
                    </div>

                    <div className="grant-quota-bar">
                      <div className="quota-track">
                        <div className="quota-fill" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="grant-meta-line">
                        {grant.uploadedCount} / {grant.maxFiles} files · max{" "}
                        {grant.maxFileSizeMb} MB each
                      </span>
                    </div>

                    <div className="audio-usage-row">
                      <span className="audio-usage-chip">
                        Side: {formatSideLabel(grant.sideRule)}
                      </span>
                      <span className="audio-usage-chip">
                        View: {formatPerspectiveLabel(grant.perspectiveRule)}
                      </span>
                      <span
                        className="audio-usage-chip"
                        data-tone={grant.requireApproval ? "universal" : "section"}
                      >
                        {grant.requireApproval ? "Needs Approval" : "Auto-Publish"}
                      </span>
                      {grant.allowedSectionIds.map((secId) => (
                        <span key={secId} className="audio-usage-chip">
                          {sectionTitleMap.get(secId) || "Deleted Section"}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="grant-row-actions">
                    {(grant.status === "active" || grant.status === "limit-reached") && (
                      <button
                        id={`terminate-grant-${grant.id}`}
                        type="button"
                        className="admin-btn"
                        data-variant="danger"
                        data-size="sm"
                        disabled={busyId === grant.id}
                        onClick={() => handleRevoke(grant)}
                      >
                        <XCircle size={13} />
                        Terminate
                      </button>
                    )}
                    <button
                      id={`reissue-grant-${grant.id}`}
                      type="button"
                      className="admin-btn"
                      data-size="sm"
                      disabled={busyId === grant.id}
                      onClick={() => handleReissue(grant)}
                    >
                      <RefreshCw size={13} />
                      Issue New
                    </button>
                    <button
                      type="button"
                      className="admin-btn"
                      data-size="sm"
                      disabled={busyId === grant.id}
                      aria-label={`Delete grant record for ${grant.guestName}`}
                      onClick={() => handleDeleteGrant(grant)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
