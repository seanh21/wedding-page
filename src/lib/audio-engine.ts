import type { AudioTrack } from "@/types/gallery";

export interface AudioEngineSnapshot {
  enabled: boolean;
  isPlaying: boolean;
  isCrossfading: boolean;
  isDucked: boolean;
  autoplayBlocked: boolean;
  activeTrackId: string | null;
  volume: number;
  crossfadeMs: number;
}

type Listener = (snapshot: AudioEngineSnapshot) => void;

interface Deck {
  el: HTMLAudioElement;
  trackId: string | null;
  url: string | null;
}

/**
 * Dual-deck equal-power crossfade audio engine using direct `HTMLAudioElement.volume`
 * ramps (instead of Web Audio MediaElementSource) so cross-origin S3 / Cloudflare R2
 * URLs play and fade smoothly even without CORS headers.
 */
export class AudioCrossfadeEngine {
  private deckA: Deck;
  private deckB: Deck;
  private activeSlot: "A" | "B" = "A";
  private rafId: number | null = null;
  private listeners = new Set<Listener>();

  private enabled = false;
  private isPlaying = false;
  private isCrossfading = false;
  private isDucked = false;
  private autoplayBlocked = false;
  private volume = 0.55;
  private crossfadeMs = 1600;
  private desiredTrack: AudioTrack | null = null;
  private currentTargetTrackId: string | null = null;
  private destroyed = false;

  constructor(options?: { volume?: number; crossfadeMs?: number }) {
    if (typeof options?.volume === "number") {
      this.volume = Math.min(1, Math.max(0.05, options.volume));
    }
    if (typeof options?.crossfadeMs === "number") {
      this.crossfadeMs = Math.min(5000, Math.max(400, options.crossfadeMs));
    }

    this.deckA = this.createDeck();
    this.deckB = this.createDeck();
  }

  private createDeck(): Deck {
    const el = new Audio();
    el.loop = true;
    el.preload = "auto";
    el.volume = 0;
    return { el, trackId: null, url: null };
  }

  private getActiveDeck(): Deck {
    return this.activeSlot === "A" ? this.deckA : this.deckB;
  }

  private getInactiveDeck(): Deck {
    return this.activeSlot === "A" ? this.deckB : this.deckA;
  }

  private emit() {
    if (this.destroyed) return;
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  getSnapshot(): AudioEngineSnapshot {
    return {
      enabled: this.enabled,
      isPlaying: this.isPlaying,
      isCrossfading: this.isCrossfading,
      isDucked: this.isDucked,
      autoplayBlocked: this.autoplayBlocked,
      activeTrackId: this.desiredTrack?.id ?? null,
      volume: this.volume,
      crossfadeMs: this.crossfadeMs,
    };
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private cancelFade() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.isCrossfading = false;
  }

  private getEffectiveGain(): number {
    if (!this.enabled || this.isDucked) return 0;
    return this.volume;
  }

  private safeSetVolume(el: HTMLAudioElement, value: number) {
    el.volume = Math.max(0, Math.min(1, value));
  }

  private runRamp(
    durationMs: number,
    onStep: (progress: number) => void,
    onComplete?: () => void
  ) {
    this.cancelFade();
    const safeDuration = Math.max(80, durationMs);
    const startTime = performance.now();
    this.isCrossfading = true;
    this.emit();

    const tick = (now: number) => {
      if (this.destroyed) return;
      const t = Math.min(1, (now - startTime) / safeDuration);
      onStep(t);
      if (t < 1) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.rafId = null;
        this.isCrossfading = false;
        onComplete?.();
        this.emit();
      }
    };

    this.rafId = requestAnimationFrame(tick);
  }

  private async safePlay(el: HTMLAudioElement): Promise<boolean> {
    try {
      await el.play();
      this.autoplayBlocked = false;
      return true;
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      if (name === "NotAllowedError") {
        this.autoplayBlocked = true;
      }
      return false;
    }
  }

  /**
   * Update the desired soundtrack for the current viewport section/zone.
   * Identical track IDs keep playing uninterrupted. Switching tracks smoothly
   * fades out the active deck and fades in the incoming deck (resuming from
   * its saved timestamp when returning to a previously loaded track).
   */
  async setDesiredTrack(track: AudioTrack | null): Promise<void> {
    if (this.destroyed) return;
    const nextId = track?.id ?? null;
    const sameTrack = nextId === this.currentTargetTrackId;
    this.desiredTrack = track;

    if (!this.enabled) {
      this.emit();
      return;
    }

    if (sameTrack) {
      return;
    }

    this.currentTargetTrackId = nextId;
    const outgoing = this.getActiveDeck();

    // Fade out to silence when section has audio disabled ("none") or no track exists
    if (!track) {
      const startOutVol = outgoing.el.volume;
      const inactive = this.getInactiveDeck();
      const startInVol = inactive.el.volume;
      this.runRamp(
        this.crossfadeMs,
        (t) => {
          const outGain = Math.cos((t * Math.PI) / 2);
          this.safeSetVolume(outgoing.el, startOutVol * outGain);
          this.safeSetVolume(inactive.el, startInVol * outGain);
        },
        () => {
          outgoing.el.pause();
          inactive.el.pause();
          this.isPlaying = false;
        }
      );
      return;
    }

    // Choose incoming deck: reuse whichever deck already holds this exact URL
    // so returning to the Universal Song resumes seamlessly instead of restarting.
    if (outgoing.url === track.url) {
      // Same audio file already loaded on active deck — just ensure it plays at target volume
      outgoing.trackId = track.id;
      if (!this.isDucked) {
        const played = await this.safePlay(outgoing.el);
        this.isPlaying = played;
        const startVol = outgoing.el.volume;
        const targetVol = this.getEffectiveGain();
        this.runRamp(Math.min(this.crossfadeMs, 900), (t) => {
          this.safeSetVolume(
            outgoing.el,
            startVol + (targetVol - startVol) * Math.sin((t * Math.PI) / 2)
          );
        });
      }
      return;
    }

    const incoming = this.getInactiveDeck();
    if (incoming.url !== track.url) {
      incoming.el.src = track.url;
      incoming.url = track.url;
      incoming.el.currentTime = 0;
    }
    incoming.trackId = track.id;
    incoming.el.loop = true;

    const startOutVol = outgoing.el.volume;
    const startInVol = incoming.el.volume;
    const targetGain = this.getEffectiveGain();

    // Flip active slot immediately so mid-fade interruptions reverse smoothly
    this.activeSlot = this.activeSlot === "A" ? "B" : "A";

    if (this.isDucked) {
      this.safeSetVolume(incoming.el, 0);
      outgoing.el.pause();
      this.isPlaying = false;
      this.emit();
      return;
    }

    const played = await this.safePlay(incoming.el);
    this.isPlaying = played;
    if (!played) {
      this.emit();
      return;
    }

    this.runRamp(
      this.crossfadeMs,
      (t) => {
        const angle = (t * Math.PI) / 2;
        this.safeSetVolume(outgoing.el, startOutVol * Math.cos(angle));
        this.safeSetVolume(
          incoming.el,
          startInVol + (targetGain - startInVol) * Math.sin(angle)
        );
      },
      () => {
        if (outgoing.el !== this.getActiveDeck().el) {
          outgoing.el.pause();
          this.safeSetVolume(outgoing.el, 0);
        }
      }
    );
  }

  async enable(): Promise<void> {
    if (this.destroyed) return;
    this.enabled = true;
    this.autoplayBlocked = false;

    const track = this.desiredTrack;
    if (!track) {
      this.emit();
      return;
    }

    const active = this.getActiveDeck();
    if (active.url !== track.url) {
      active.el.src = track.url;
      active.url = track.url;
      active.el.currentTime = 0;
    }
    active.trackId = track.id;
    this.currentTargetTrackId = track.id;

    if (this.isDucked) {
      this.emit();
      return;
    }

    const played = await this.safePlay(active.el);
    this.isPlaying = played;
    if (!played) {
      this.emit();
      return;
    }

    const startVol = active.el.volume;
    const targetVol = this.getEffectiveGain();
    this.runRamp(Math.min(this.crossfadeMs, 1100), (t) => {
      this.safeSetVolume(
        active.el,
        startVol + (targetVol - startVol) * Math.sin((t * Math.PI) / 2)
      );
    });
  }

  disable(): void {
    if (this.destroyed) return;
    this.enabled = false;
    this.currentTargetTrackId = null;

    const startA = this.deckA.el.volume;
    const startB = this.deckB.el.volume;

    if (startA <= 0.001 && startB <= 0.001) {
      this.deckA.el.pause();
      this.deckB.el.pause();
      this.isPlaying = false;
      this.emit();
      return;
    }

    this.runRamp(
      600,
      (t) => {
        const gain = Math.cos((t * Math.PI) / 2);
        this.safeSetVolume(this.deckA.el, startA * gain);
        this.safeSetVolume(this.deckB.el, startB * gain);
      },
      () => {
        this.deckA.el.pause();
        this.deckB.el.pause();
        this.isPlaying = false;
      }
    );
  }

  async toggle(): Promise<void> {
    if (this.enabled && !this.autoplayBlocked) {
      this.disable();
    } else {
      await this.enable();
    }
  }

  setVolume(nextVolume: number): void {
    this.volume = Math.min(1, Math.max(0.05, Number(nextVolume.toFixed(2))));
    if (this.enabled && !this.isDucked && !this.isCrossfading && this.isPlaying) {
      this.safeSetVolume(this.getActiveDeck().el, this.volume);
    }
    this.emit();
  }

  setCrossfadeMs(ms: number): void {
    this.crossfadeMs = Math.min(5000, Math.max(400, Math.round(ms)));
    this.emit();
  }

  /** Smoothly ducks soundtrack while a video is open in the Lightbox modal. */
  async setDucked(ducked: boolean): Promise<void> {
    if (this.isDucked === ducked || this.destroyed) return;
    this.isDucked = ducked;
    if (!this.enabled) {
      this.emit();
      return;
    }

    const active = this.getActiveDeck();
    const inactive = this.getInactiveDeck();
    if (ducked) {
      const startA = active.el.volume;
      const startB = inactive.el.volume;
      this.runRamp(
        450,
        (t) => {
          const factor = Math.cos((t * Math.PI) / 2);
          this.safeSetVolume(active.el, startA * factor);
          this.safeSetVolume(inactive.el, startB * factor);
        },
        () => {
          active.el.pause();
          inactive.el.pause();
          this.isPlaying = false;
        }
      );
    } else if (this.desiredTrack) {
      const played = await this.safePlay(active.el);
      this.isPlaying = played;
      if (!played) {
        this.emit();
        return;
      }
      const startVol = active.el.volume;
      const targetVol = this.volume;
      this.runRamp(650, (t) => {
        this.safeSetVolume(
          active.el,
          startVol + (targetVol - startVol) * Math.sin((t * Math.PI) / 2)
        );
      });
    } else {
      this.emit();
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.cancelFade();
    this.deckA.el.pause();
    this.deckB.el.pause();
    this.deckA.el.src = "";
    this.deckB.el.src = "";
    this.listeners.clear();
  }
}
