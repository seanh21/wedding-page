import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { defaultSeedData } from "@/lib/seed/default-data";
import type {
  AudioSettings,
  AudioTrack,
  GalleryData,
  GuestUploadGrant,
  MediaItem,
  SiteSettings,
  WeddingSection,
} from "@/types/gallery";
import type { GalleryRepository, ReserveSlotResult } from "./types";

const DATA_FILE_PATH = path.join(process.cwd(), "data", "gallery.json");

function cloneData<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `section-${Date.now()}`;
}

function normalizeSectionOrders(sections: WeddingSection[]): WeddingSection[] {
  return [...sections]
    .sort((a, b) => a.order - b.order)
    .map((section, idx) => ({ ...section, order: idx }));
}

function normalizeMediaOrders(
  media: MediaItem[],
  sectionId: string
): MediaItem[] {
  const inSection = media
    .filter((m) => m.sectionId === sectionId)
    .sort((a, b) => a.order - b.order)
    .map((item, idx) => ({ ...item, order: idx }));
  const orderMap = new Map(inSection.map((item) => [item.id, item.order]));
  return media.map((item) =>
    orderMap.has(item.id) ? { ...item, order: orderMap.get(item.id)! } : item
  );
}

/**
 * File-backed JSON repository using atomic temp-file renames and an in-process
 * promise queue so concurrent admin actions never corrupt `data/gallery.json`.
 */
export class JsonFileGalleryRepository implements GalleryRepository {
  private writeQueue: Promise<unknown> = Promise.resolve();
  private inMemoryFallback: GalleryData | null = null;

  private normalizeAudioFields(parsed: Partial<GalleryData>): GalleryData {
    const audioSettings: AudioSettings = parsed.audioSettings
      ? {
          ...cloneData(defaultSeedData.audioSettings),
          ...parsed.audioSettings,
        }
      : cloneData(defaultSeedData.audioSettings);
    const audioTracks: AudioTrack[] = Array.isArray(parsed.audioTracks)
      ? parsed.audioTracks
      : cloneData(defaultSeedData.audioTracks);
    const guestGrants: GuestUploadGrant[] = Array.isArray(parsed.guestGrants)
      ? parsed.guestGrants
      : [];

    return {
      settings: parsed.settings ?? cloneData(defaultSeedData.settings),
      audioSettings,
      audioTracks,
      sections: Array.isArray(parsed.sections)
        ? parsed.sections
        : cloneData(defaultSeedData.sections),
      media: Array.isArray(parsed.media)
        ? parsed.media
        : cloneData(defaultSeedData.media),
      guestGrants,
    };
  }

  private async ensureLoaded(): Promise<GalleryData> {
    try {
      const raw = await fs.readFile(DATA_FILE_PATH, "utf8");
      const parsed = this.normalizeAudioFields(
        JSON.parse(raw) as Partial<GalleryData>
      );
      this.inMemoryFallback = parsed;
      return cloneData(parsed);
    } catch (error) {
      const nodeError = error as NodeJS.ErrnoException;
      if (nodeError.code === "ENOENT") {
        const seeded = this.normalizeAudioFields(cloneData(defaultSeedData));
        await this.persist(seeded);
        return cloneData(seeded);
      }
      if (this.inMemoryFallback) {
        return cloneData(this.inMemoryFallback);
      }
      const seeded = this.normalizeAudioFields(cloneData(defaultSeedData));
      this.inMemoryFallback = seeded;
      return cloneData(seeded);
    }
  }

  private async persist(data: GalleryData): Promise<void> {
    this.inMemoryFallback = cloneData(data);
    try {
      const dir = path.dirname(DATA_FILE_PATH);
      await fs.mkdir(dir, { recursive: true });
      const tmpPath = `${DATA_FILE_PATH}.${process.pid}.${Date.now()}.tmp`;
      await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf8");
      await fs.rename(tmpPath, DATA_FILE_PATH);
    } catch {
      // Read-only filesystem environments (e.g., serverless) gracefully keep in-memory state.
    }
  }

  private runSerialized<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.writeQueue.then(fn, fn);
    this.writeQueue = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  async getAll(): Promise<GalleryData> {
    const data = await this.ensureLoaded();
    return {
      settings: data.settings,
      audioSettings: data.audioSettings,
      audioTracks: [...data.audioTracks],
      sections: [...data.sections].sort((a, b) => a.order - b.order),
      media: [...data.media].sort((a, b) => a.order - b.order),
      guestGrants: [...(data.guestGrants ?? [])],
    };
  }

  async getPublic(): Promise<GalleryData> {
    const data = await this.getAll();
    const visibleSections = data.sections.filter((s) => s.visible);
    const visibleIds = new Set(visibleSections.map((s) => s.id));
    const visibleMedia = data.media.filter(
      (m) =>
        m.visible &&
        m.approvalStatus !== "pending" &&
        visibleIds.has(m.sectionId)
    );
    return {
      settings: data.settings,
      audioSettings: data.audioSettings,
      audioTracks: data.audioTracks,
      sections: visibleSections,
      media: visibleMedia,
    };
  }

  async updateSettings(patch: Partial<SiteSettings>): Promise<SiteSettings> {
    return this.runSerialized(async () => {
      const data = await this.ensureLoaded();
      const updated: SiteSettings = { ...data.settings, ...patch };
      data.settings = updated;
      await this.persist(data);
      return updated;
    });
  }

  async updateAudioSettings(
    patch: Partial<AudioSettings>
  ): Promise<AudioSettings> {
    return this.runSerialized(async () => {
      const data = await this.ensureLoaded();
      const updated: AudioSettings = { ...data.audioSettings, ...patch };
      data.audioSettings = updated;
      await this.persist(data);
      return updated;
    });
  }

  async createAudioTrack(
    input: Omit<AudioTrack, "id" | "createdAt">
  ): Promise<AudioTrack> {
    return this.runSerialized(async () => {
      const data = await this.ensureLoaded();
      const track: AudioTrack = {
        ...input,
        id: `aud-${randomUUID().slice(0, 8)}`,
        createdAt: new Date().toISOString(),
      };
      data.audioTracks = [...data.audioTracks, track];
      await this.persist(data);
      return track;
    });
  }

  async updateAudioTrack(
    id: string,
    patch: Partial<Omit<AudioTrack, "id" | "createdAt">>
  ): Promise<AudioTrack | null> {
    return this.runSerialized(async () => {
      const data = await this.ensureLoaded();
      const idx = data.audioTracks.findIndex((t) => t.id === id);
      if (idx === -1) return null;
      const current = data.audioTracks[idx];
      const updated: AudioTrack = {
        ...current,
        ...patch,
        id: current.id,
        createdAt: current.createdAt,
      };
      data.audioTracks[idx] = updated;
      await this.persist(data);
      return updated;
    });
  }

  async deleteAudioTrack(id: string): Promise<AudioTrack | null> {
    return this.runSerialized(async () => {
      const data = await this.ensureLoaded();
      const target = data.audioTracks.find((t) => t.id === id);
      if (!target) return null;

      data.audioTracks = data.audioTracks.filter((t) => t.id !== id);
      if (data.audioSettings.universalTrackId === id) {
        data.audioSettings = {
          ...data.audioSettings,
          universalTrackId: null,
        };
      }
      data.sections = data.sections.map((section) =>
        section.audioTrackId === id
          ? { ...section, audioTrackId: null }
          : section
      );

      await this.persist(data);
      return target;
    });
  }

  async createSection(
    input: Omit<WeddingSection, "id" | "order"> & { order?: number }
  ): Promise<WeddingSection> {
    return this.runSerialized(async () => {
      const data = await this.ensureLoaded();
      const id = `sec-${randomUUID().slice(0, 8)}`;
      const baseSlug = slugify(input.slug || input.title);
      let slug = baseSlug;
      let counter = 2;
      while (data.sections.some((s) => s.slug === slug)) {
        slug = `${baseSlug}-${counter++}`;
      }
      const order =
        typeof input.order === "number" ? input.order : data.sections.length;
      const newSection: WeddingSection = {
        ...input,
        id,
        slug,
        order,
      };
      data.sections = normalizeSectionOrders([...data.sections, newSection]);
      await this.persist(data);
      return (
        data.sections.find((s) => s.id === id) ?? newSection
      );
    });
  }

  async updateSection(
    id: string,
    patch: Partial<Omit<WeddingSection, "id">>
  ): Promise<WeddingSection | null> {
    return this.runSerialized(async () => {
      const data = await this.ensureLoaded();
      const index = data.sections.findIndex((s) => s.id === id);
      if (index === -1) return null;
      const current = data.sections[index];
      let nextSlug = current.slug;
      if (typeof patch.slug === "string" && patch.slug.trim()) {
        const candidate = slugify(patch.slug);
        if (!data.sections.some((s) => s.id !== id && s.slug === candidate)) {
          nextSlug = candidate;
        }
      }
      const updated: WeddingSection = {
        ...current,
        ...patch,
        id: current.id,
        slug: nextSlug,
        background: patch.background
          ? { ...current.background, ...patch.background }
          : current.background,
      };
      data.sections[index] = updated;
      data.sections = normalizeSectionOrders(data.sections);
      await this.persist(data);
      return data.sections.find((s) => s.id === id) ?? updated;
    });
  }

  async deleteSection(
    id: string,
    options?: { reassignToSectionId?: string }
  ): Promise<{
    deleted: boolean;
    reassignedCount: number;
    removedMediaCount: number;
  }> {
    return this.runSerialized(async () => {
      const data = await this.ensureLoaded();
      const exists = data.sections.some((s) => s.id === id);
      if (!exists) {
        return { deleted: false, reassignedCount: 0, removedMediaCount: 0 };
      }

      let reassignedCount = 0;
      let removedMediaCount = 0;
      const targetId = options?.reassignToSectionId;
      const validTarget =
        targetId && targetId !== id && data.sections.some((s) => s.id === targetId);

      if (validTarget && targetId) {
        const existingTargetCount = data.media.filter(
          (m) => m.sectionId === targetId
        ).length;
        let offset = existingTargetCount;
        data.media = data.media.map((item) => {
          if (item.sectionId === id) {
            reassignedCount += 1;
            return { ...item, sectionId: targetId, order: offset++ };
          }
          return item;
        });
        data.media = normalizeMediaOrders(data.media, targetId);
      } else {
        const before = data.media.length;
        data.media = data.media.filter((item) => item.sectionId !== id);
        removedMediaCount = before - data.media.length;
      }

      data.sections = normalizeSectionOrders(
        data.sections.filter((s) => s.id !== id)
      );
      if (Array.isArray(data.guestGrants)) {
        data.guestGrants = data.guestGrants.map((grant) => ({
          ...grant,
          allowedSectionIds: grant.allowedSectionIds.filter((secId) => secId !== id),
        }));
      }
      await this.persist(data);
      return { deleted: true, reassignedCount, removedMediaCount };
    });
  }

  async reorderSections(orderedIds: string[]): Promise<WeddingSection[]> {
    return this.runSerialized(async () => {
      const data = await this.ensureLoaded();
      const byId = new Map(data.sections.map((s) => [s.id, s]));
      const reordered: WeddingSection[] = [];
      const seen = new Set<string>();

      for (const id of orderedIds) {
        const item = byId.get(id);
        if (item && !seen.has(id)) {
          reordered.push({ ...item, order: reordered.length });
          seen.add(id);
        }
      }
      for (const item of data.sections.sort((a, b) => a.order - b.order)) {
        if (!seen.has(item.id)) {
          reordered.push({ ...item, order: reordered.length });
        }
      }

      data.sections = reordered;
      await this.persist(data);
      return reordered;
    });
  }

  async createMedia(
    input: Omit<MediaItem, "id" | "order" | "createdAt"> & { order?: number }
  ): Promise<MediaItem> {
    return this.runSerialized(async () => {
      const data = await this.ensureLoaded();
      const sectionItems = data.media.filter(
        (m) => m.sectionId === input.sectionId
      );
      const id = `med-${randomUUID().slice(0, 8)}`;
      const item: MediaItem = {
        ...input,
        id,
        order: typeof input.order === "number" ? input.order : sectionItems.length,
        createdAt: new Date().toISOString(),
      };
      data.media = normalizeMediaOrders([...data.media, item], item.sectionId);
      await this.persist(data);
      return data.media.find((m) => m.id === id) ?? item;
    });
  }

  async updateMedia(
    id: string,
    patch: Partial<Omit<MediaItem, "id" | "createdAt">>
  ): Promise<MediaItem | null> {
    return this.runSerialized(async () => {
      const data = await this.ensureLoaded();
      const index = data.media.findIndex((m) => m.id === id);
      if (index === -1) return null;
      const current = data.media[index];
      const movedSection =
        typeof patch.sectionId === "string" &&
        patch.sectionId !== current.sectionId;

      const updated: MediaItem = {
        ...current,
        ...patch,
        id: current.id,
        createdAt: current.createdAt,
        order:
          movedSection && typeof patch.order !== "number"
            ? data.media.filter((m) => m.sectionId === patch.sectionId).length
            : (patch.order ?? current.order),
      };

      data.media[index] = updated;
      data.media = normalizeMediaOrders(data.media, current.sectionId);
      if (movedSection && updated.sectionId !== current.sectionId) {
        data.media = normalizeMediaOrders(data.media, updated.sectionId);
      }

      await this.persist(data);
      return data.media.find((m) => m.id === id) ?? updated;
    });
  }

  async deleteMedia(id: string): Promise<MediaItem | null> {
    return this.runSerialized(async () => {
      const data = await this.ensureLoaded();
      const target = data.media.find((m) => m.id === id);
      if (!target) return null;
      data.media = normalizeMediaOrders(
        data.media.filter((m) => m.id !== id),
        target.sectionId
      );
      await this.persist(data);
      return target;
    });
  }

  async reorderMedia(
    sectionId: string,
    orderedIds: string[]
  ): Promise<MediaItem[]> {
    return this.runSerialized(async () => {
      const data = await this.ensureLoaded();
      const inSection = data.media.filter((m) => m.sectionId === sectionId);
      const others = data.media.filter((m) => m.sectionId !== sectionId);
      const byId = new Map(inSection.map((m) => [m.id, m]));
      const ordered: MediaItem[] = [];
      const seen = new Set<string>();

      for (const id of orderedIds) {
        const item = byId.get(id);
        if (item && !seen.has(id)) {
          ordered.push({ ...item, order: ordered.length });
          seen.add(id);
        }
      }
      for (const item of inSection.sort((a, b) => a.order - b.order)) {
        if (!seen.has(item.id)) {
          ordered.push({ ...item, order: ordered.length });
        }
      }

      data.media = [...others, ...ordered];
      await this.persist(data);
      return ordered;
    });
  }

  async reviewMedia(
    id: string,
    action: "approve" | "reject",
    options?: { publish?: boolean }
  ): Promise<{ action: "approve" | "reject"; item: MediaItem } | null> {
    return this.runSerialized(async () => {
      const data = await this.ensureLoaded();
      const idx = data.media.findIndex((m) => m.id === id);
      if (idx === -1) return null;
      const target = data.media[idx];

      if (action === "reject") {
        data.media = normalizeMediaOrders(
          data.media.filter((m) => m.id !== id),
          target.sectionId
        );
        await this.persist(data);
        return { action: "reject", item: target };
      }

      const approved: MediaItem = {
        ...target,
        approvalStatus: "approved",
        visible: options?.publish !== false,
      };
      data.media[idx] = approved;
      await this.persist(data);
      return { action: "approve", item: approved };
    });
  }

  async listGuestGrants(): Promise<GuestUploadGrant[]> {
    const data = await this.ensureLoaded();
    return [...(data.guestGrants ?? [])].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  async getGuestGrantById(id: string): Promise<GuestUploadGrant | null> {
    const data = await this.ensureLoaded();
    return (data.guestGrants ?? []).find((g) => g.id === id) ?? null;
  }

  async findGuestGrantByUsername(
    username: string
  ): Promise<GuestUploadGrant | null> {
    const normalized = username.trim().toLowerCase();
    if (!normalized) return null;
    const data = await this.ensureLoaded();
    return (
      (data.guestGrants ?? []).find(
        (g) => g.username.toLowerCase() === normalized
      ) ?? null
    );
  }

  async createGuestGrant(
    input: Omit<GuestUploadGrant, "id" | "createdAt" | "uploadedCount">
  ): Promise<GuestUploadGrant> {
    return this.runSerialized(async () => {
      const data = await this.ensureLoaded();
      const grant: GuestUploadGrant = {
        ...input,
        id: `gst-${randomUUID().slice(0, 8)}`,
        createdAt: new Date().toISOString(),
        uploadedCount: 0,
      };
      data.guestGrants = [grant, ...(data.guestGrants ?? [])];
      await this.persist(data);
      return grant;
    });
  }

  async revokeGuestGrant(id: string): Promise<GuestUploadGrant | null> {
    return this.runSerialized(async () => {
      const data = await this.ensureLoaded();
      const grants = data.guestGrants ?? [];
      const idx = grants.findIndex((g) => g.id === id);
      if (idx === -1) return null;
      const updated: GuestUploadGrant = {
        ...grants[idx],
        revokedAt: grants[idx].revokedAt || new Date().toISOString(),
      };
      grants[idx] = updated;
      data.guestGrants = grants;
      await this.persist(data);
      return updated;
    });
  }

  async deleteGuestGrant(id: string): Promise<boolean> {
    return this.runSerialized(async () => {
      const data = await this.ensureLoaded();
      const grants = data.guestGrants ?? [];
      const next = grants.filter((g) => g.id !== id);
      if (next.length === grants.length) return false;
      data.guestGrants = next;
      await this.persist(data);
      return true;
    });
  }

  async reserveGuestUploadSlot(grantId: string): Promise<ReserveSlotResult> {
    return this.runSerialized(async () => {
      const data = await this.ensureLoaded();
      const grants = data.guestGrants ?? [];
      const idx = grants.findIndex((g) => g.id === grantId);
      if (idx === -1) return { ok: false, reason: "not_found" };
      const grant = grants[idx];
      if (grant.revokedAt) return { ok: false, reason: "revoked" };
      if (Date.parse(grant.expiresAt) <= Date.now()) {
        return { ok: false, reason: "expired" };
      }
      if (grant.uploadedCount >= grant.maxFiles) {
        return { ok: false, reason: "limit_reached" };
      }

      const updated: GuestUploadGrant = {
        ...grant,
        uploadedCount: grant.uploadedCount + 1,
        lastUsedAt: new Date().toISOString(),
      };
      grants[idx] = updated;
      data.guestGrants = grants;
      await this.persist(data);
      return { ok: true, grant: updated };
    });
  }

  async releaseGuestUploadSlot(grantId: string): Promise<void> {
    return this.runSerialized(async () => {
      const data = await this.ensureLoaded();
      const grants = data.guestGrants ?? [];
      const idx = grants.findIndex((g) => g.id === grantId);
      if (idx === -1) return;
      grants[idx] = {
        ...grants[idx],
        uploadedCount: Math.max(0, grants[idx].uploadedCount - 1),
      };
      data.guestGrants = grants;
      await this.persist(data);
    });
  }

  async resetToSeed(): Promise<GalleryData> {
    return this.runSerialized(async () => {
      const seeded = this.normalizeAudioFields({
        ...cloneData(defaultSeedData),
        guestGrants: [],
      });
      await this.persist(seeded);
      return cloneData(seeded);
    });
  }
}
