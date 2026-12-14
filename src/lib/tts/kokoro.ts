import type { TtsProvider, TtsSpeakOptions, TtsStatus } from "./types";

type KokoroAudio = {
  audio: Float32Array;
  sampling_rate: number;
  toBlob?: () => Blob;
};

type KokoroInstance = {
  generate: (
    text: string,
    opts: { voice: string; speed?: number },
  ) => Promise<KokoroAudio>;
  list_voices?: () => void | string[] | Record<string, unknown>;
};

const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
/** Calm young-female American voice — A-grade, soft (not hyper). */
const PREFERRED_VOICES = ["af_heart", "af_bella", "af_nicole", "bf_emma"];

/**
 * In-browser Kokoro TTS (Apache-2.0) via kokoro-js + Transformers.js.
 * Loads lazily on first ensureReady(); prefers WebGPU, falls back to WASM.
 */
export class KokoroTtsProvider implements TtsProvider {
  readonly id = "kokoro";
  private status: TtsStatus = "idle";
  private tts: KokoroInstance | null = null;
  private voice: string = PREFERRED_VOICES[0]!;
  private speaking = false;
  private audioEl: HTMLAudioElement | null = null;
  private objectUrl: string | null = null;
  private raf = 0;
  private loadPromise: Promise<void> | null = null;

  getStatus(): TtsStatus {
    return this.status;
  }

  isSpeaking(): boolean {
    return this.speaking;
  }

  cancel(): void {
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.src = "";
      this.audioEl = null;
    }
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
    this.speaking = false;
  }

  async ensureReady(onStatus?: (status: TtsStatus) => void): Promise<void> {
    if (this.tts && this.status === "ready") {
      onStatus?.(this.status);
      return;
    }
    if (this.loadPromise) {
      await this.loadPromise;
      onStatus?.(this.status);
      return;
    }

    this.status = "loading";
    onStatus?.(this.status);

    this.loadPromise = (async () => {
      try {
        const { KokoroTTS } = await import("kokoro-js");
        const hasWebGpu =
          typeof navigator !== "undefined" && "gpu" in navigator;

        let instance: KokoroInstance | null = null;
        if (hasWebGpu) {
          try {
            instance = (await KokoroTTS.from_pretrained(MODEL_ID, {
              dtype: "fp32",
              device: "webgpu",
            })) as unknown as KokoroInstance;
          } catch {
            instance = null;
          }
        }
        if (!instance) {
          instance = (await KokoroTTS.from_pretrained(MODEL_ID, {
            dtype: "q8",
            device: "wasm",
          })) as unknown as KokoroInstance;
        }

        this.tts = instance;
        this.voice = pickAvailableVoice(instance);
        this.status = "ready";
        onStatus?.(this.status);
      } catch (error) {
        this.status = "error";
        this.tts = null;
        onStatus?.(this.status);
        throw error;
      } finally {
        this.loadPromise = null;
      }
    })();

    await this.loadPromise;
  }

  async speak(text: string, opts: TtsSpeakOptions = {}): Promise<void> {
    await this.ensureReady();
    if (!this.tts) {
      opts.onError?.(new Error("Kokoro model not ready"));
      return;
    }

    this.cancel();
    const cleaned = text.replace(/[🙃]+/g, "").trim();
    if (!cleaned) {
      opts.onEnd?.();
      return;
    }

    try {
      const result = await this.tts.generate(cleaned, {
        voice: this.voice,
        speed: opts.rate ?? 1.02,
      });

      const blob =
        typeof result.toBlob === "function"
          ? result.toBlob()
          : float32ToWavBlob(result.audio, result.sampling_rate);

      this.objectUrl = URL.createObjectURL(blob);
      const audio = new Audio(this.objectUrl);
      audio.playbackRate = 1;
      this.audioEl = audio;

      const ctx = new AudioContext();
      const source = ctx.createMediaElementSource(audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyser.connect(ctx.destination);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tickAmp = () => {
        if (!this.speaking) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) {
          const v = (data[i]! - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        opts.onAmplitude?.(Math.min(1, rms * 3.2));
        this.raf = requestAnimationFrame(tickAmp);
      };

      await new Promise<void>((resolve) => {
        audio.onplay = () => {
          this.speaking = true;
          opts.onStart?.();
          void ctx.resume();
          this.raf = requestAnimationFrame(tickAmp);
        };
        audio.onended = () => {
          this.speaking = false;
          opts.onAmplitude?.(0);
          if (this.raf) cancelAnimationFrame(this.raf);
          void ctx.close();
          opts.onEnd?.();
          resolve();
        };
        audio.onerror = () => {
          this.speaking = false;
          opts.onAmplitude?.(0);
          if (this.raf) cancelAnimationFrame(this.raf);
          void ctx.close();
          opts.onError?.(new Error("Kokoro audio playback failed"));
          opts.onEnd?.();
          resolve();
        };
        void audio.play().catch((error) => {
          this.speaking = false;
          opts.onError?.(error);
          opts.onEnd?.();
          resolve();
        });
      });
    } catch (error) {
      this.speaking = false;
      opts.onError?.(error);
      opts.onEnd?.();
    }
  }
}

function pickAvailableVoice(tts: KokoroInstance): string {
  try {
    const listed = tts.list_voices?.();
    const names = Array.isArray(listed)
      ? listed
      : listed && typeof listed === "object"
        ? Object.keys(listed)
        : [];
    for (const pref of PREFERRED_VOICES) {
      if (!names.length || names.includes(pref)) return pref;
    }
  } catch {
    /* use default */
  }
  return PREFERRED_VOICES[0]!;
}

function float32ToWavBlob(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]!));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: "audio/wav" });
}
