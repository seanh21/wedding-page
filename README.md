# Wedding Photo & Video Gallery Boilerplate

A Next.js (App Router, TypeScript, Vanilla CSS) boilerplate for hosting wedding photography and films — featuring an editorial public showcase, sticky section headers, dual metadata toggles (**Bride's / Groom's / Both** and **Main Event / Guest View / Both**), a zoomable lightbox modal with side navigation arrows, a built-in **Admin Studio**, and pluggable storage adapters for **Local Disk**, **Amazon S3**, **Cloudflare R2**, and **Cloudflare Stream**.

## Features

- **Editorial Landing Showcase (`/`)**
  - Full-viewport wedding hero previewing the entire day with miniature chapter cards.
  - Strictly minimal top chrome on the landing viewport: **only a floating hamburger icon**, opening a slide-over drawer with every visible section in admin-defined order.
  - Scroll down smoothly through sections whose titles remain **sticky at the top of each section** as you browse through its photos and films.
  - Scroll-revealed dual filter dock:
    - **Side**: `Both` · `Bride's Side` · `Groom's Side`
    - **View**: `Both` · `Main Event` · `Guest View`
  - **Zoomable Lightbox Modal**:
    - Zoom buttons (`−`, readout, `+`, reset), mouse-wheel zoom, double-click zoom (`1x` ↔ `2.25x`), and pointer drag-to-pan.
    - Left & right navigation arrows stepping seamlessly across every visible filtered item (plus keyboard `←`, `→`, `Esc`, `+`, `-`, `0`, and touch swipe).
    - Plays native MP4/WebM videos (Local, S3, R2) and Cloudflare Stream `<iframe>` embeds while automatically ducking background audio.
  - **Ambient Soundtrack & Smooth Crossfades**:
    - Dual-deck equal-power crossfade engine (`src/lib/audio-engine.ts`) smoothly fades out the outgoing song and fades in the incoming song as guests scroll between chapters.
    - Falls back to a configurable **Universal Song** on the hero, footer, and any section without custom audio (or fades to silence for muted sections).
    - Controlled via the discreet bottom-left soundtrack pill and synced volume/play controls inside the hamburger drawer.
- **Admin Studio (`/admin`)**
  - **Add, edit, show/hide, delete, and reorder sections** (drag-and-drop or arrow controls) with safe media reassignment on delete and per-section soundtrack assignment.
  - **Section Background Picker**: solid color presets & custom color picker, gradients, textured tone, or background image (from gallery or any S3/R2 URL) with overlay opacity slider, light/dark text contrast toggle, and live preview.
  - **Media Library**: upload files via active storage adapter OR link S3 / R2 / Cloudflare Stream / external URLs; toggle item visibility; move items between sections; reorder within a section; quick-tag `Side` and `View`.
  - **Soundtrack & Audio Manager**: choose the **Universal Song**, adjust crossfade duration (`0.5s`–`4.0s`) and default volume, assign songs or silence per section, preview tracks, and upload MP3/M4A/OGG/WAV/AAC/FLAC files or link S3/R2 audio URLs.
  - **Hero & Storage Panel**: customize hero details, inspect non-secret storage adapter configuration checklists, and restore default demo data.

## Quick Start

```bash
npm install
npm run dev
```

Open:
- Public Gallery: `http://localhost:3000`
- Admin Studio: `http://localhost:3000/admin`

## Environment & Admin Security

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

- When `ADMIN_PASSWORD` is **unset**, `/admin` opens immediately in Demo Mode (showing a banner reminder).
- When `ADMIN_PASSWORD` is **set**, `/admin` and all mutating `/api/*` routes require signing in via an HttpOnly HMAC-SHA256 session cookie. Set `ADMIN_SESSION_SECRET` to a random string in production.

## Pluggable Storage Adapters (`src/lib/storage/`)

Media storage is abstracted behind `MediaStorageAdapter`:

| Provider | Env Selector | Notes |
| --- | --- | --- |
| **Local Disk** | `MEDIA_STORAGE_PROVIDER=local` | Works out of the box; writes to `public/uploads/`. |
| **Amazon S3** | `MEDIA_STORAGE_PROVIDER=s3` | Boilerplate adapter in `src/lib/storage/adapters/s3.ts`. Install `@aws-sdk/client-s3` & `@aws-sdk/s3-request-presigner` to wire live uploads/presigned PUTs. |
| **Cloudflare R2** | `MEDIA_STORAGE_PROVIDER=r2` | S3-compatible zero-egress adapter in `src/lib/storage/adapters/r2.ts`. Set `R2_*` env vars and wire the S3 SDK with `region: "auto"`. |
| **Cloudflare Stream** | `MEDIA_STORAGE_PROVIDER=cloudflare-stream` | Adaptive video streaming adapter in `src/lib/storage/adapters/cloudflare-stream.ts` with iframe playback, thumbnails, HLS helpers, and Direct Creator Uploads. |

Even before enabling live cloud uploads, you can link existing S3, R2, Cloudflare Stream UID, or external URLs directly in **Admin Studio → Media Library → Add Media → Link S3 / R2 / Stream URL**.

## Swapping Persistence (`src/lib/repository/`)

Gallery metadata defaults to atomic JSON file persistence (`data/gallery.json`, auto-seeded from `src/lib/seed/default-data.ts`).

To switch to Postgres (Prisma/Drizzle), Supabase, Firestore, or MongoDB, implement the `GalleryRepository` interface defined in `src/lib/repository/types.ts` and swap the singleton exported by `src/lib/repository/index.ts`.

## Sample Assets Note

All sample photography, short H.264 teaser clips, and seamless ambient wedding audio loops inside `public/media/` are self-contained demo assets illustrating the Tuscan villa editorial theme. Replace them with your own wedding media and soundtrack via `/admin` or your cloud storage bucket.

## Scripts

- `npm run dev` — Start development server
- `npm run build` — Production build
- `npm run start` — Serve production build
- `npm run lint` — Run ESLint
