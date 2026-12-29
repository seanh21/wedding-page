"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ExternalLink,
  Images,
  Layers,
  Lock,
  LogOut,
  Music,
  Settings,
  ShieldAlert,
} from "lucide-react";
import type {
  GalleryData,
  MediaStorageProviderId,
  StorageAdapterStatus,
} from "@/types/gallery";
import { AudioManager } from "./AudioManager";
import { MediaManager } from "./MediaManager";
import { SectionsManager } from "./SectionsManager";
import { SiteSettingsPanel } from "./SiteSettingsPanel";

interface AdminStudioProps {
  initialAuthRequired: boolean;
  initialAuthenticated: boolean;
  initialData: GalleryData | null;
  initialStorage: {
    activeProvider: MediaStorageProviderId;
    adapters: StorageAdapterStatus[];
  } | null;
}

type AdminTab = "sections" | "media" | "audio" | "settings";

export function AdminStudio({
  initialAuthRequired,
  initialAuthenticated,
  initialData,
  initialStorage,
}: AdminStudioProps) {
  const [authRequired] = useState(initialAuthRequired);
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<AdminTab>("sections");
  const [data, setData] = useState<GalleryData | null>(initialData);
  const [storage, setStorage] = useState(initialStorage);
  const [toast, setToast] = useState<{
    message: string;
    tone: "default" | "error";
  } | null>(null);

  const notify = useCallback((message: string, tone: "default" | "error" = "default") => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refreshData = useCallback(async () => {
    const [galleryRes, storageRes] = await Promise.all([
      fetch("/api/gallery?includeHidden=1", { cache: "no-store" }),
      fetch("/api/storage/status", { cache: "no-store" }),
    ]);
    if (galleryRes.status === 401) {
      setAuthenticated(false);
      return;
    }
    if (galleryRes.ok) {
      setData((await galleryRes.json()) as GalleryData);
    }
    if (storageRes.ok) {
      setStorage(
        (await storageRes.json()) as {
          activeProvider: MediaStorageProviderId;
          adapters: StorageAdapterStatus[];
        }
      );
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setLoggingIn(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        setAuthError(err.error || "Invalid password.");
        return;
      }
      setAuthenticated(true);
      setPassword("");
      await refreshData();
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    if (authRequired) {
      setAuthenticated(false);
      setData(null);
    }
  };

  if (!authenticated || !data || !storage) {
    return (
      <div className="admin-auth-page">
        <form className="admin-auth-card" onSubmit={handleLogin}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", color: "var(--bronze)" }}>
            <Lock size={18} />
            <span style={{ fontSize: "0.72rem", letterSpacing: "0.18em", textTransform: "uppercase", fontWeight: 700 }}>
              Wedding Gallery Admin
            </span>
          </div>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "2.1rem", fontWeight: 500, margin: 0 }}>
            Sign in to Admin Studio
          </h1>
          <p style={{ margin: 0, fontSize: "0.88rem", color: "var(--muted-stone)", lineHeight: 1.5 }}>
            Enter the password configured via <code>ADMIN_PASSWORD</code> in your environment to manage chapters, backgrounds, and media visibility.
          </p>
          <div className="form-field">
            <label className="form-label" htmlFor="admin-password-input">
              Admin Password
            </label>
            <input
              id="admin-password-input"
              type="password"
              className="form-input"
              required
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {authError && (
            <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--status-danger)" }}>
              {authError}
            </p>
          )}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
            <Link href="/" className="admin-btn">
              Back to Gallery
            </Link>
            <button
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

  const hiddenSectionCount = data.sections.filter((s) => !s.visible).length;
  const hiddenMediaCount = data.media.filter((m) => !m.visible).length;

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div className="admin-header-inner">
          <div className="admin-brand">
            <h1 className="admin-brand-title">{data.settings.coupleNames}</h1>
            <span className="admin-brand-sub">Admin Studio</span>
          </div>

          <div className="admin-header-actions">
            {!authRequired && (
              <span
                className="admin-badge"
                data-tone="warn"
                title="Set ADMIN_PASSWORD in .env.local to require login in production"
              >
                <ShieldAlert size={13} />
                Demo Mode · Set ADMIN_PASSWORD
              </span>
            )}
            <span className="admin-badge">
              Storage: {storage.activeProvider}
            </span>
            <Link href="/" className="admin-btn" id="admin-view-live-link">
              View Live Site
              <ExternalLink size={13} />
            </Link>
            {authRequired && (
              <button
                type="button"
                className="admin-btn"
                onClick={handleLogout}
              >
                <LogOut size={13} />
                Sign Out
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="admin-main">
        <nav className="admin-tabs" aria-label="Admin sections">
          <button
            id="admin-tab-sections"
            type="button"
            className="admin-tab"
            data-active={tab === "sections" ? "true" : "false"}
            onClick={() => setTab("sections")}
          >
            <Layers size={15} />
            Sections ({data.sections.length}
            {hiddenSectionCount > 0 ? ` · ${hiddenSectionCount} hidden` : ""})
          </button>
          <button
            id="admin-tab-media"
            type="button"
            className="admin-tab"
            data-active={tab === "media" ? "true" : "false"}
            onClick={() => setTab("media")}
          >
            <Images size={15} />
            Media Library ({data.media.length}
            {hiddenMediaCount > 0 ? ` · ${hiddenMediaCount} hidden` : ""})
          </button>
          <button
            id="admin-tab-audio"
            type="button"
            className="admin-tab"
            data-active={tab === "audio" ? "true" : "false"}
            onClick={() => setTab("audio")}
          >
            <Music size={15} />
            Soundtrack &amp; Audio ({data.audioTracks.length})
          </button>
          <button
            id="admin-tab-settings"
            type="button"
            className="admin-tab"
            data-active={tab === "settings" ? "true" : "false"}
            onClick={() => setTab("settings")}
          >
            <Settings size={15} />
            Hero &amp; Storage
          </button>
        </nav>

        {tab === "sections" && (
          <SectionsManager
            sections={data.sections}
            media={data.media}
            audioTracks={data.audioTracks}
            onRefresh={refreshData}
            onNotify={notify}
          />
        )}

        {tab === "media" && (
          <MediaManager
            sections={data.sections}
            media={data.media}
            activeStorageProvider={storage.activeProvider}
            onRefresh={refreshData}
            onNotify={notify}
          />
        )}

        {tab === "audio" && (
          <AudioManager
            audioSettings={data.audioSettings}
            audioTracks={data.audioTracks}
            sections={data.sections}
            activeStorageProvider={storage.activeProvider}
            onRefresh={refreshData}
            onNotify={notify}
          />
        )}

        {tab === "settings" && (
          <SiteSettingsPanel
            settings={data.settings}
            media={data.media}
            storageOverview={storage}
            onRefresh={refreshData}
            onNotify={notify}
          />
        )}
      </main>

      {toast && (
        <div
          id="admin-toast"
          className="admin-toast"
          data-tone={toast.tone}
          role="status"
          aria-live="polite"
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
