"use client";

import { useState } from "react";
import { CheckCircle2, Cloud, RotateCcw, Save } from "lucide-react";
import type {
  MediaItem,
  SiteSettings,
  StorageAdapterStatus,
} from "@/types/gallery";

interface SiteSettingsPanelProps {
  settings: SiteSettings;
  media: MediaItem[];
  storageOverview: {
    activeProvider: string;
    adapters: StorageAdapterStatus[];
  };
  onRefresh: () => Promise<void>;
  onNotify: (message: string, tone?: "default" | "error") => void;
}

export function SiteSettingsPanel({
  settings,
  media,
  storageOverview,
  onRefresh,
  onNotify,
}: SiteSettingsPanelProps) {
  const [form, setForm] = useState<SiteSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  const imageChoices = media.filter((m) => m.kind === "image").slice(0, 10);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error("Save failed");
      await onRefresh();
      onNotify("Hero & site settings saved.");
    } catch {
      onNotify("Could not save settings.", "error");
    } finally {
      setSaving(false);
    }
  };

  const resetSeedData = async () => {
    if (
      !window.confirm(
        "Restore default demo sections, backgrounds, and media metadata? Any custom changes in data/gallery.json will be overwritten."
      )
    ) {
      return;
    }
    setResetting(true);
    try {
      const res = await fetch("/api/admin/reset", { method: "POST" });
      if (!res.ok) throw new Error("Reset failed");
      const fresh = (await res.json()) as { settings: SiteSettings };
      setForm(fresh.settings);
      await onRefresh();
      onNotify("Demo seed data restored.");
    } catch {
      onNotify("Failed to reset demo data.", "error");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.75rem" }}>
      <form className="admin-card" onSubmit={saveSettings}>
        <div className="admin-panel-header" style={{ marginBottom: "1.25rem" }}>
          <div>
            <h2 className="admin-panel-title">Landing Hero &amp; Details</h2>
            <p className="admin-panel-desc">
              Customize the couple header, full-bleed hero image, and overlay shown when guests first open the page.
            </p>
          </div>
          <button
            id="admin-save-settings-btn"
            type="submit"
            className="admin-btn"
            data-variant="primary"
            disabled={saving}
          >
            <Save size={15} />
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>

        <div className="form-grid">
          <div className="form-field">
            <label className="form-label" htmlFor="set-couple-names">
              Couple Names
            </label>
            <input
              id="set-couple-names"
              type="text"
              className="form-input"
              value={form.coupleNames}
              onChange={(e) => setForm({ ...form, coupleNames: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="set-event-date">
              Wedding Date
            </label>
            <input
              id="set-event-date"
              type="text"
              className="form-input"
              value={form.eventDate}
              onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="set-location">
              Location / Venue
            </label>
            <input
              id="set-location"
              type="text"
              className="form-input"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="set-hero-title">
              Hero Headline
            </label>
            <input
              id="set-hero-title"
              type="text"
              className="form-input"
              value={form.heroTitle}
              onChange={(e) => setForm({ ...form, heroTitle: e.target.value })}
            />
          </div>
          <div className="form-field" data-span="2">
            <label className="form-label" htmlFor="set-hero-subtitle">
              Hero Narrative Subtitle
            </label>
            <textarea
              id="set-hero-subtitle"
              className="form-textarea"
              value={form.heroSubtitle}
              onChange={(e) => setForm({ ...form, heroSubtitle: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="set-hero-image">
              Hero Image URL
            </label>
            <input
              id="set-hero-image"
              type="text"
              className="form-input"
              value={form.heroImageUrl}
              onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="set-hero-overlay">
              Hero Scrim Darkness ({Math.round(form.heroOverlayOpacity * 100)}%)
            </label>
            <input
              id="set-hero-overlay"
              type="range"
              min={0.15}
              max={0.82}
              step={0.02}
              value={form.heroOverlayOpacity}
              onChange={(e) =>
                setForm({ ...form, heroOverlayOpacity: Number(e.target.value) })
              }
            />
          </div>

          {imageChoices.length > 0 && (
            <div className="form-field" data-span="2">
              <span className="form-label">Quick Pick Hero Background</span>
              <div className="bg-thumb-grid">
                {imageChoices.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    className="bg-thumb-btn"
                    data-active={form.heroImageUrl === img.url ? "true" : "false"}
                    title={img.title}
                    onClick={() => setForm({ ...form, heroImageUrl: img.url })}
                  >
                    <img src={img.thumbnailUrl || img.url} alt={img.title} />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="form-field" data-span="2">
            <label className="form-label" htmlFor="set-footer-note">
              Footer Note
            </label>
            <textarea
              id="set-footer-note"
              className="form-textarea"
              value={form.footerNote}
              onChange={(e) => setForm({ ...form, footerNote: e.target.value })}
            />
          </div>
        </div>
      </form>

      {/* Storage Adapters Overview */}
      <div className="admin-card">
        <div className="admin-panel-header" style={{ marginBottom: "1.15rem" }}>
          <div>
            <h2 className="admin-panel-title" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Cloud size={22} color="var(--bronze)" />
              Pluggable Media Storage Adapters
            </h2>
            <p className="admin-panel-desc">
              Set <code>MEDIA_STORAGE_PROVIDER</code> in <code>.env.local</code> to switch upload destinations between Local Disk, Amazon S3, Cloudflare R2, and Cloudflare Stream. Secrets are never shown here.
            </p>
          </div>
          <span className="admin-badge" data-tone="success">
            <CheckCircle2 size={13} />
            Active: {storageOverview.activeProvider}
          </span>
        </div>

        <div className="adapters-grid">
          {storageOverview.adapters.map((adapter) => (
            <div
              key={adapter.provider}
              className="adapter-card"
              data-active={adapter.active ? "true" : "false"}
            >
              <div className="admin-inline-row">
                <strong style={{ fontSize: "0.95rem" }}>{adapter.label}</strong>
                <span
                  className="status-chip"
                  data-visible={adapter.configured ? "true" : "false"}
                >
                  {adapter.active
                    ? "Active"
                    : adapter.configured
                      ? "Ready"
                      : "Not configured"}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--muted-stone)", lineHeight: 1.5 }}>
                {adapter.summary}
              </p>
              {adapter.endpointPreview && (
                <code
                  style={{
                    fontSize: "0.7rem",
                    color: "var(--bronze)",
                    wordBreak: "break-all",
                  }}
                >
                  {adapter.endpointPreview}
                </code>
              )}
              {adapter.missingEnvVars.length > 0 && (
                <div>
                  <span style={{ fontSize: "0.7rem", color: "var(--muted-stone)", display: "block", marginBottom: "0.3rem" }}>
                    Required environment variables:
                  </span>
                  <div className="adapter-env-list">
                    {adapter.missingEnvVars.map((envVar) => (
                      <span key={envVar} className="env-chip">
                        {envVar}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Reset Demo Data */}
      <div className="admin-card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h3 style={{ margin: "0 0 0.25rem", fontFamily: "var(--font-display)", fontSize: "1.35rem" }}>
            Reset Demo Seed Data
          </h3>
          <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--muted-stone)" }}>
            Restore the original Elena &amp; Julian chapters, backgrounds, and media metadata in <code>data/gallery.json</code>.
          </p>
        </div>
        <button
          id="admin-reset-demo-btn"
          type="button"
          className="admin-btn"
          data-variant="danger"
          disabled={resetting}
          onClick={resetSeedData}
        >
          <RotateCcw size={14} />
          {resetting ? "Restoring..." : "Restore Default Data"}
        </button>
      </div>
    </div>
  );
}
