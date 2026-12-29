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
  UserCheck,
} from "lucide-react";
import type {
  GalleryData,
  GuestGrantSummary,
  MediaStorageProviderId,
  StorageAdapterStatus,
} from "@/types/gallery";
import { AudioManager } from "./AudioManager";
import { GuestAccessManager } from "./GuestAccessManager";
import { MediaManager } from "./MediaManager";
import { SectionsManager } from "./SectionsManager";
import { SiteSettingsPanel } from "./SiteSettingsPanel";

interface AdminStudioProps {
  initialConfigured: boolean;
  initialUsingDevFallback: boolean;
  initialAuthenticated: boolean;
  initialUsername: string;
  initialData: GalleryData | null;
  initialStorage: {
    activeProvider: MediaStorageProviderId;
    adapters: StorageAdapterStatus[];
  } | null;
  initialGrants: GuestGrantSummary[] | null;
}

type AdminTab = "sections" | "media" | "audio" | "guests" | "settings";

export function AdminStudio({
  initialConfigured,
  initialUsingDevFallback,
  initialAuthenticated,
  initialUsername,
  initialData,
  initialStorage,
  initialGrants,
}: AdminStudioProps) {
  const [configured] = useState(initialConfigured);
  const [usingDevFallback] = useState(initialUsingDevFallback);
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [superUsername, setSuperUsername] = useState(initialUsername);

  const [loginUsername, setLoginUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<AdminTab>("sections");
  const [data, setData] = useState<GalleryData | null>(initialData);
  const [storage, setStorage] = useState(initialStorage);
  const [grants, setGrants] = useState<GuestGrantSummary[]>(initialGrants ?? []);
  const [toast, setToast] = useState<{
    message: string;
    tone: "default" | "error";
  } | null>(null);

  const notify = useCallback(
    (message: string, tone: "default" | "error" = "default") => {
      setToast({ message, tone });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refreshData = useCallback(async () => {
    const [galleryRes, storageRes, grantsRes] = await Promise.all([
      fetch("/api/gallery?includeHidden=1", { cache: "no-store" }),
      fetch("/api/storage/status", { cache: "no-store" }),
      fetch("/api/guest-grants", { cache: "no-store" }),
    ]);
    if (galleryRes.status === 401 || grantsRes.status === 401) {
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
    if (grantsRes.ok) {
      const payload = (await grantsRes.json()) as {
        grants: GuestGrantSummary[];
      };
      setGrants(payload.grants);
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
        body: JSON.stringify({ username: loginUsername.trim(), password }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        username?: string;
      };
      if (!res.ok) {
        setAuthError(
          payload.error ||
            `Sign-in failed (HTTP ${res.status}). Verify Super User credentials and try again.`
        );
        return;
      }
      setSuperUsername(payload.username || loginUsername.trim());
      setAuthenticated(true);
      setPassword("");
      await refreshData();
    } catch {
      setAuthError("Unable to reach the authentication server. Please try again.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
    setData(null);
    setStorage(null);
    setGrants([]);
    setSuperUsername("");
  };

  if (!authenticated || !data || !storage) {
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
            <Lock size={18} />
            <span
              style={{
                fontSize: "0.72rem",
                letterSpacing: "0.18em",
                textTransform: "uppercase",
                fontWeight: 700,
              }}
            >
              Super User Access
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
            Sign in to Admin Studio
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: "0.88rem",
              color: "var(--muted-stone)",
              lineHeight: 1.5,
            }}
          >
            Sign in using the environment-configured{" "}
            <code>SUPER_ADMIN_USERNAME</code> and{" "}
            <code>SUPER_ADMIN_PASSWORD</code>.
          </p>

          {!configured && (
            <div className="auth-notice" data-tone="error">
              Super User credentials are not set in this production environment.
              Configure <code>SUPER_ADMIN_USERNAME</code> and{" "}
              <code>SUPER_ADMIN_PASSWORD</code> and redeploy.
            </div>
          )}

          {usingDevFallback && (
            <div className="auth-notice" data-tone="warn">
              Local dev fallback active — set <code>SUPER_ADMIN_USERNAME</code>{" "}
              and <code>SUPER_ADMIN_PASSWORD</code> in <code>.env.local</code>.
              Default dev login: <code>admin</code> / <code>wedding-admin</code>.
            </div>
          )}

          <div className="form-field">
            <label className="form-label" htmlFor="admin-username-input">
              Super User Username
            </label>
            <input
              id="admin-username-input"
              type="text"
              className="form-input"
              required
              autoFocus
              autoComplete="username"
              value={loginUsername}
              onChange={(e) => setLoginUsername(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="admin-password-input">
              Super User Password
            </label>
            <input
              id="admin-password-input"
              type="password"
              className="form-input"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {authError && (
            <p
              id="admin-login-error"
              style={{
                margin: 0,
                fontSize: "0.82rem",
                color: "var(--status-danger)",
              }}
            >
              {authError}
            </p>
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
              id="admin-login-submit"
              type="submit"
              className="admin-btn"
              data-variant="primary"
              disabled={loggingIn || !configured}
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
  const pendingApprovalCount = data.media.filter(
    (m) => m.approvalStatus === "pending"
  ).length;

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div className="admin-header-inner">
          <div className="admin-brand">
            <h1 className="admin-brand-title">{data.settings.coupleNames}</h1>
            <span className="admin-brand-sub">Admin Studio</span>
          </div>

          <div className="admin-header-actions">
            {usingDevFallback && (
              <span
                className="admin-badge"
                data-tone="warn"
                title="Set SUPER_ADMIN_USERNAME and SUPER_ADMIN_PASSWORD in .env.local"
              >
                <ShieldAlert size={13} />
                Dev Fallback Auth
              </span>
            )}
            <span className="admin-badge">Super User: {superUsername}</span>
            <span className="admin-badge">
              Storage: {storage.activeProvider}
            </span>
            <Link href="/upload" target="_blank" className="admin-btn">
              Guest Portal
              <ExternalLink size={13} />
            </Link>
            <Link href="/" className="admin-btn" id="admin-view-live-link">
              View Live Site
              <ExternalLink size={13} />
            </Link>
            <button
              id="admin-logout-btn"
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
            id="admin-tab-guests"
            type="button"
            className="admin-tab"
            data-active={tab === "guests" ? "true" : "false"}
            onClick={() => setTab("guests")}
          >
            <UserCheck size={15} />
            Guest Access
            {pendingApprovalCount > 0 ? (
              <span className="tab-pending-pill">
                {pendingApprovalCount} pending
              </span>
            ) : (
              ` (${grants.length})`
            )}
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

        {tab === "guests" && (
          <GuestAccessManager
            sections={data.sections}
            media={data.media}
            grants={grants}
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
