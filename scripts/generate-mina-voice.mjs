/**
 * Offline Kokoro af_heart sample for hackathon artifacts.
 * Engine: kokoro-js on Node (device: "cpu", dtype: "q8"), voice af_heart.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { KokoroTTS } from "kokoro-js";

const OUT_DIR = process.env.OUT_DIR || "/opt/cursor/artifacts";
const TEXT =
  process.env.VOICE_TEXT ||
  "Hey tail gang — this is Mina on LongTail Dispatch. Live CoinGecko numbers only. Not financial advice. Risk badges are heuristics, not buy signals.";

await mkdir(OUT_DIR, { recursive: true });
console.log("[kokoro] loading model (cpu/q8)…");
const t0 = Date.now();
const tts = await KokoroTTS.from_pretrained(
  "onnx-community/Kokoro-82M-v1.0-ONNX",
  {
    dtype: "q8",
    device: "cpu",
    progress_callback: (p) => {
      if (p?.status === "progress" && p.file) {
        const pct = p.progress != null ? `${Math.round(p.progress)}%` : "";
        process.stdout.write(`\r[kokoro] ${p.file} ${pct}   `);
      }
    },
  },
);
console.log(`\n[kokoro] ready in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
console.log("[kokoro] generating af_heart…");
const audio = await tts.generate(TEXT, { voice: "af_heart", speed: 1.02 });
const wavPath = path.join(OUT_DIR, "mina-voice-sample-v2.wav");
audio.save(wavPath);
await writeFile(
  path.join(OUT_DIR, "mina-voice-sample-v2.engine.txt"),
  "engine=kokoro-js\nvoice=af_heart\ndevice=cpu\ndtype=q8\nmodel=onnx-community/Kokoro-82M-v1.0-ONNX\n",
);
console.log(`[kokoro] wrote ${wavPath}`);
