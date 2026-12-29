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
- **Admin Studio (`/admin` — Super User Login)**
  - **Add, edit, show/hide, delete, and reorder sections** (drag-and-drop or arrow controls) with safe media reassignment on delete and per-section soundtrack assignment.
  - **Section Background Picker**: solid color presets & custom color picker, gradients, textured tone, or background image (from gallery or any S3/R2 URL) with overlay opacity slider, light/dark text contrast toggle, and live preview.
  - **Media Library**: upload files via active storage adapter OR link S3 / R2 / Cloudflare Stream / external URLs; toggle item visibility; filter by **Pending Approval**; approve or reject & delete guest submissions; move items between sections; reorder within a section; quick-tag `Side` and `View`.
  - **Soundtrack & Audio Manager**: choose the **Universal Song**, adjust crossfade duration (`0.5s`–`4.0s`) and default volume, assign songs or silence per section, preview tracks, and upload MP3/M4A/OGG/WAV/AAC/FLAC files or link S3/R2 audio URLs.
  - **Guest Access & Approvals**: issue **transient guest upload logins** (defaults: `10` files, `10 MB` per file, `2 hours` expiry) scoped to selected sections, Side (`bride`/`groom`/`both`), Perspective (`guest-view`/`main-event`/`both`), and optional Super User approval. Terminate any login immediately, issue fresh credentials at any time, and approve or reject guest media (rejecting permanently deletes the entry and stored file).
  - **Hero & Storage Panel**: customize hero details, inspect non-secret storage adapter configuration checklists, and restore default demo data.
- **Guest Upload Portal (`/upload`)**
  - Guests sign in using their temporary username and passcode (from the drawer's **Guest Upload** link or a direct `/upload?user=...` invite link).
  - Displays live expiration countdown, quota progress bar (`files used / max files`), per-file MB limit, only the sections granted by the Super User, and locked/selectable `Side` & `Perspective` rules.

## Quick Start

```bash
npm install
npm run dev
```

Open:
- Public Gallery: `http://localhost:3000`
- Guest Upload Portal: `http://localhost:3000/upload`
- Admin Studio (Super User): `http://localhost:3000/admin`

## Environment & Super User Security

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Set explicit Super User credentials in `.env.local` (or your hosting provider's environment variables):

```env
SUPER_ADMIN_USERNAME=your-super-username
SUPER_ADMIN_PASSWORD=your-strong-password
ADMIN_SESSION_SECRET=long-random-secret
```

- Login is **always required** for `/admin` and all Super User `/api/*` routes (using HttpOnly HMAC-SHA256 cookies).
- In **production**, if `SUPER_ADMIN_PASSWORD` is missing, login fails closed (`HTTP 503`).
- In **local development** only (`NODE_ENV !== "production"`), if unset, it falls back to `admin` / `wedding-admin` with an on-screen reminder banner.
- Transient guest passcodes are hashed with `crypto.scryptSync` and checked live against the repository so revoking a login terminates access immediately.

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
