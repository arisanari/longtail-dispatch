/// <reference lib="webworker" />

/**
 * Kokoro inference lives entirely in this worker so the livestream UI thread
 * never freezes on WASM/WebGPU model load or generate().
 */

type InitMsg = { type: "init"; id: number };
type GenerateMsg = {
  type: "generate";
  id: number;
  text: string;
  voice: string;
  speed?: number;
};
type CancelMsg = { type: "cancel"; id?: number };
type InMsg = InitMsg | GenerateMsg | CancelMsg;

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
const PREFERRED_VOICES = ["af_heart", "af_bella", "af_nicole", "bf_emma"];

let tts: KokoroInstance | null = null;
let deviceUsed: "webgpu" | "wasm" | null = null;
let voice = PREFERRED_VOICES[0]!;
let initPromise: Promise<void> | null = null;
let activeGenerateId: number | null = null;

async function detectWebGpu(): Promise<boolean> {
  try {
    const nav = self.navigator as Navigator & {
      gpu?: { requestAdapter: () => Promise<unknown> };
    };
    if (!nav.gpu) return false;
    const adapter = await nav.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

function pickVoice(instance: KokoroInstance): string {
  try {
    const listed = instance.list_voices?.();
    const names = Array.isArray(listed)
      ? listed
      : listed && typeof listed === "object"
        ? Object.keys(listed)
        : [];
    for (const pref of PREFERRED_VOICES) {
      if (!names.length || names.includes(pref)) return pref;
    }
  } catch {
    /* default */
  }
  return PREFERRED_VOICES[0]!;
}

async function ensureModel(): Promise<void> {
  if (tts) return;
  if (initPromise) {
    await initPromise;
    return;
  }

  initPromise = (async () => {
    const { KokoroTTS } = await import("kokoro-js");
    const hasGpu = await detectWebGpu();
    let instance: KokoroInstance | null = null;

    if (hasGpu) {
      try {
        instance = (await KokoroTTS.from_pretrained(MODEL_ID, {
          dtype: "fp32",
          device: "webgpu",
        })) as unknown as KokoroInstance;
        deviceUsed = "webgpu";
      } catch {
        instance = null;
      }
    }

    if (!instance) {
      instance = (await KokoroTTS.from_pretrained(MODEL_ID, {
        dtype: "q8",
        device: "wasm",
      })) as unknown as KokoroInstance;
      deviceUsed = "wasm";
    }

    tts = instance;
    voice = pickVoice(instance);
  })();

  try {
    await initPromise;
  } finally {
    initPromise = null;
  }
}

function float32ToWavBuffer(samples: Float32Array, sampleRate: number): ArrayBuffer {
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
  return buffer;
}

self.onmessage = async (event: MessageEvent<InMsg>) => {
  const msg = event.data;
  if (!msg || typeof msg !== "object") return;

  if (msg.type === "cancel") {
    activeGenerateId = null;
    return;
  }

  if (msg.type === "init") {
    try {
      self.postMessage({ type: "status", id: msg.id, status: "loading" });
      await ensureModel();
      self.postMessage({
        type: "ready",
        id: msg.id,
        voice,
        device: deviceUsed,
      });
    } catch (error) {
      self.postMessage({
        type: "error",
        id: msg.id,
        message: error instanceof Error ? error.message : String(error),
      });
    }
    return;
  }

  if (msg.type === "generate") {
    activeGenerateId = msg.id;
    try {
      await ensureModel();
      if (!tts) throw new Error("Kokoro model missing");
      if (activeGenerateId !== msg.id) return;

      const result = await tts.generate(msg.text, {
        voice: msg.voice || voice,
        speed: msg.speed ?? 1.02,
      });
      if (activeGenerateId !== msg.id) return;

      const wav =
        typeof result.toBlob === "function"
          ? await result.toBlob().arrayBuffer()
          : float32ToWavBuffer(result.audio, result.sampling_rate);

      self.postMessage(
        {
          type: "audio",
          id: msg.id,
          sampleRate: result.sampling_rate,
          voice: msg.voice || voice,
          device: deviceUsed,
          wav,
        },
        [wav],
      );
    } catch (error) {
      if (activeGenerateId !== msg.id) return;
      self.postMessage({
        type: "error",
        id: msg.id,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }
};

export {};
