/** Pluggable TTS — Kokoro (browser WASM/WebGPU) with speechSynthesis fallback. */
export type TtsStatus = "idle" | "loading" | "ready" | "error";

export type TtsSpeakOptions = {
  rate?: number;
  pitch?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (error: unknown) => void;
  /** 0–1 amplitude while audio is playing (Kokoro / WebAudio path). */
  onAmplitude?: (level: number) => void;
};

export interface TtsProvider {
  readonly id: string;
  /** Lazy-load model / voices. Safe to call repeatedly; caches after success. */
  ensureReady(onStatus?: (status: TtsStatus) => void): Promise<void>;
  speak(text: string, opts?: TtsSpeakOptions): Promise<void>;
  cancel(): void;
  isSpeaking(): boolean;
  getStatus(): TtsStatus;
}
