import { pickEnglishFemaleVoice } from "@/lib/broadcast";
import type { TtsProvider, TtsSpeakOptions, TtsStatus } from "./types";

/** Fallback: Web Speech API (no keys, no model download). */
export class BrowserSpeechTtsProvider implements TtsProvider {
  readonly id = "browser-speech";
  private speaking = false;
  private voice: SpeechSynthesisVoice | null = null;
  private status: TtsStatus = "idle";

  constructor() {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    const load = () => {
      this.voice = pickEnglishFemaleVoice(window.speechSynthesis.getVoices());
      if (this.voice) this.status = "ready";
    };
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
  }

  getStatus(): TtsStatus {
    return this.status;
  }

  async ensureReady(onStatus?: (status: TtsStatus) => void): Promise<void> {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      this.status = "error";
      onStatus?.(this.status);
      throw new Error("SpeechSynthesis unavailable");
    }
    this.status = "loading";
    onStatus?.(this.status);
    this.voice = pickEnglishFemaleVoice(window.speechSynthesis.getVoices());
    if (!this.voice) {
      await new Promise<void>((resolve) => {
        const done = () => {
          this.voice = pickEnglishFemaleVoice(window.speechSynthesis.getVoices());
          window.speechSynthesis.removeEventListener("voiceschanged", done);
          resolve();
        };
        window.speechSynthesis.addEventListener("voiceschanged", done);
        window.setTimeout(done, 400);
      });
    }
    this.status = this.voice ? "ready" : "error";
    onStatus?.(this.status);
    if (this.status === "error") throw new Error("No English voice found");
  }

  isSpeaking(): boolean {
    return this.speaking;
  }

  cancel(): void {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    this.speaking = false;
  }

  async speak(text: string, opts: TtsSpeakOptions = {}): Promise<void> {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      opts.onError?.(new Error("SpeechSynthesis unavailable"));
      return;
    }

    this.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = opts.rate ?? 1.05;
    utterance.pitch = opts.pitch ?? 1.05;
    const voice =
      this.voice || pickEnglishFemaleVoice(window.speechSynthesis.getVoices());
    if (voice) utterance.voice = voice;

    return new Promise((resolve) => {
      let ampTimer = 0;
      utterance.onstart = () => {
        this.speaking = true;
        opts.onStart?.();
        // Approximate mouth motion for speechSynthesis (no analyser).
        ampTimer = window.setInterval(() => {
          opts.onAmplitude?.(0.35 + Math.random() * 0.45);
        }, 120);
      };
      utterance.onend = () => {
        window.clearInterval(ampTimer);
        opts.onAmplitude?.(0);
        this.speaking = false;
        opts.onEnd?.();
        resolve();
      };
      utterance.onerror = (event) => {
        window.clearInterval(ampTimer);
        opts.onAmplitude?.(0);
        this.speaking = false;
        opts.onError?.(event);
        opts.onEnd?.();
        resolve();
      };
      window.speechSynthesis.speak(utterance);
    });
  }
}
