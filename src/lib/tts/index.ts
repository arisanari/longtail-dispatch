import { BrowserSpeechTtsProvider } from "./browser";
import { KokoroTtsProvider } from "./kokoro";
import type { TtsProvider, TtsSpeakOptions, TtsStatus } from "./types";

export type { TtsProvider, TtsSpeakOptions, TtsStatus } from "./types";
export { BrowserSpeechTtsProvider } from "./browser";
export { KokoroTtsProvider } from "./kokoro";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Mina voice stack: try Kokoro (calm af_heart) lazily with a timeout so the
 * livestream never freezes waiting on WASM; fall back to speechSynthesis.
 * If Kokoro finishes loading later, subsequent lines can use it.
 */
export class MinaVoiceProvider implements TtsProvider {
  readonly id = "mina-voice";
  private kokoro = new KokoroTtsProvider();
  private browser = new BrowserSpeechTtsProvider();
  private active: TtsProvider = this.browser;
  private status: TtsStatus = "idle";
  private readyPromise: Promise<void> | null = null;
  private speakLock = false;

  getStatus(): TtsStatus {
    return this.status;
  }

  isSpeaking(): boolean {
    return this.active.isSpeaking() || this.speakLock;
  }

  cancel(): void {
    this.speakLock = false;
    this.kokoro.cancel();
    this.browser.cancel();
  }

  async ensureReady(onStatus?: (status: TtsStatus) => void): Promise<void> {
    if (this.status === "ready") {
      onStatus?.(this.status);
      return;
    }
    if (this.readyPromise) {
      await this.readyPromise;
      onStatus?.(this.status);
      return;
    }

    this.status = "loading";
    onStatus?.(this.status);

    this.readyPromise = (async () => {
      // Always prime browser speech so we have an instant fallback.
      try {
        await this.browser.ensureReady();
        this.active = this.browser;
      } catch {
        /* may still try Kokoro */
      }

      try {
        await Promise.race([
          this.kokoro.ensureReady(onStatus),
          sleep(14_000).then(() => {
            throw new Error("Kokoro load timeout");
          }),
        ]);
        this.active = this.kokoro;
        this.status = "ready";
        onStatus?.(this.status);
      } catch {
        // Keep loading Kokoro in the background; use browser for now.
        this.active = this.browser;
        this.status = "ready";
        onStatus?.(this.status);
        void this.kokoro
          .ensureReady()
          .then(() => {
            this.active = this.kokoro;
          })
          .catch(() => {
            /* browser remains */
          });
      } finally {
        this.readyPromise = null;
      }
    })();

    await this.readyPromise;
  }

  async speak(text: string, opts: TtsSpeakOptions = {}): Promise<void> {
    if (this.speakLock) return;
    this.speakLock = true;
    await this.ensureReady();

    const finish = () => {
      this.speakLock = false;
    };

    const wrapped: TtsSpeakOptions = {
      ...opts,
      onEnd: () => {
        finish();
        opts.onEnd?.();
      },
      onError: (error) => {
        finish();
        opts.onError?.(error);
      },
    };

    try {
      if (this.active === this.kokoro) {
        let settled = false;
        await Promise.race([
          this.kokoro.speak(text, {
            ...wrapped,
            onEnd: () => {
              settled = true;
              wrapped.onEnd?.();
            },
            onError: (error) => {
              settled = true;
              wrapped.onError?.(error);
            },
          }),
          sleep(10_000).then(async () => {
            if (settled) return;
            this.kokoro.cancel();
            this.active = this.browser;
            await this.browser.speak(text, wrapped);
          }),
        ]);
      } else {
        await this.browser.speak(text, wrapped);
      }
    } catch (error) {
      try {
        this.active = this.browser;
        await this.browser.speak(text, wrapped);
      } catch (fallbackError) {
        finish();
        opts.onError?.(fallbackError ?? error);
        opts.onEnd?.();
      }
    }
  }
}

export function createTtsProvider(): TtsProvider {
  return new MinaVoiceProvider();
}
