import type { TtsProvider, TtsSpeakOptions, TtsStatus } from "./types";

/** Calm young-female American voice — A-grade, soft (not hyper). */
const PREFERRED_VOICE = "af_heart";

/**
 * Kokoro TTS (Apache-2.0) via a dedicated Web Worker.
 * Inference never runs on the UI thread. Prefers WebGPU, falls back to WASM.
 */
export class KokoroTtsProvider implements TtsProvider {
  readonly id = "kokoro";
  private status: TtsStatus = "idle";
  private worker: Worker | null = null;
  private voice = PREFERRED_VOICE;
  private device: "webgpu" | "wasm" | null = null;
  private speaking = false;
  private audioEl: HTMLAudioElement | null = null;
  private objectUrl: string | null = null;
  private raf = 0;
  private loadPromise: Promise<void> | null = null;
  private reqId = 0;
  private pending = new Map<
    number,
    {
      resolve: (value: ArrayBuffer) => void;
      reject: (error: Error) => void;
    }
  >();

  getStatus(): TtsStatus {
    return this.status;
  }

  getDevice(): "webgpu" | "wasm" | null {
    return this.device;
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
    this.worker?.postMessage({ type: "cancel" });
    for (const [id, pending] of this.pending) {
      pending.reject(new Error("cancelled"));
      this.pending.delete(id);
    }
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = new Worker(new URL("./kokoro.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (event: MessageEvent) => {
      const data = event.data as {
        type: string;
        id: number;
        status?: TtsStatus;
        voice?: string;
        device?: "webgpu" | "wasm";
        wav?: ArrayBuffer;
        message?: string;
      };
      if (!data) return;

      if (data.type === "status" && data.status) {
        this.status = data.status;
        return;
      }

      if (data.type === "ready") {
        this.status = "ready";
        if (data.voice) this.voice = data.voice;
        if (data.device) this.device = data.device;
        const pending = this.pending.get(data.id);
        if (pending) {
          this.pending.delete(data.id);
          pending.resolve(new ArrayBuffer(0));
        }
        return;
      }

      if (data.type === "audio" && data.wav) {
        const pending = this.pending.get(data.id);
        if (pending) {
          this.pending.delete(data.id);
          pending.resolve(data.wav);
        }
        return;
      }

      if (data.type === "error") {
        const pending = this.pending.get(data.id);
        if (pending) {
          this.pending.delete(data.id);
          pending.reject(new Error(data.message || "Kokoro worker error"));
        } else {
          this.status = "error";
        }
      }
    };
    worker.onerror = () => {
      this.status = "error";
    };
    this.worker = worker;
    return worker;
  }

  async ensureReady(onStatus?: (status: TtsStatus) => void): Promise<void> {
    if (this.status === "ready" && this.worker) {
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
      const worker = this.ensureWorker();
      const id = ++this.reqId;
      await new Promise<void>((resolve, reject) => {
        this.pending.set(id, {
          resolve: () => resolve(),
          reject: (error) => reject(error),
        });
        worker.postMessage({ type: "init", id });
      });
      this.status = "ready";
      onStatus?.(this.status);
    })();

    try {
      await this.loadPromise;
    } catch (error) {
      this.status = "error";
      onStatus?.(this.status);
      throw error;
    } finally {
      this.loadPromise = null;
    }
  }

  async speak(text: string, opts: TtsSpeakOptions = {}): Promise<void> {
    await this.ensureReady();
    this.cancel();

    const cleaned = text.replace(/[🙃]+/g, "").trim();
    if (!cleaned) {
      opts.onEnd?.();
      return;
    }

    try {
      const worker = this.ensureWorker();
      const id = ++this.reqId;
      const wav = await new Promise<ArrayBuffer>((resolve, reject) => {
        this.pending.set(id, { resolve, reject });
        worker.postMessage({
          type: "generate",
          id,
          text: cleaned,
          voice: this.voice,
          speed: opts.rate ?? 1.02,
        });
      });

      const blob = new Blob([wav], { type: "audio/wav" });
      this.objectUrl = URL.createObjectURL(blob);
      const audio = new Audio(this.objectUrl);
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
      if (error instanceof Error && error.message === "cancelled") {
        opts.onEnd?.();
        return;
      }
      opts.onError?.(error);
      opts.onEnd?.();
    }
  }
}
