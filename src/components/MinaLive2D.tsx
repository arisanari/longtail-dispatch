"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ALL_MINA_SPRITE_URLS,
  MINA_SPRITES,
  type AnchorExpression,
} from "@/lib/broadcast";
import type { RiskLevel } from "@/lib/risk";

type FxKind = "none" | "sparkle" | "shake" | "nod" | "hop";

const ROOM_SOURCES = [
  "/stage/streamer-room.webp",
  "/stage/streamer-room.jpg",
] as const;

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

export function MinaLive2D({
  expression,
  speaking,
  audioLevel = 0,
  riskLevel = "safe",
  chatFocus = false,
  segmentKey = "",
  className = "",
}: {
  expression: AnchorExpression;
  speaking: boolean;
  /** 0–1 from TTS analyser; drives mouth when > ~0.12 */
  audioLevel?: number;
  riskLevel?: RiskLevel;
  /** Lean-in when Mina is answering chat */
  chatFocus?: boolean;
  /** Changes between coverage segments → occasional chair shift */
  segmentKey?: string;
  className?: string;
}) {
  const [ready, setReady] = useState(false);
  const [blinking, setBlinking] = useState(false);
  const [mouthOpen, setMouthOpen] = useState(false);
  const [fx, setFx] = useState<FxKind>("none");
  const [reducedMotion, setReducedMotion] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  /** Chair shift as % of stage width, clamped so she stays clear of HUD */
  const [chairShift, setChairShift] = useState(0);
  const [leaning, setLeaning] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const prevExpression = useRef<AnchorExpression>(expression);
  const prevSegment = useRef<string>(segmentKey);
  const speakingRef = useRef(speaking);

  useEffect(() => {
    speakingRef.current = speaking;
  }, [speaking]);

  // Preload + decode all sprites/room before first paint so swaps never flash empty.
  useEffect(() => {
    let cancelled = false;
    const urls = [...ALL_MINA_SPRITE_URLS, ...ROOM_SOURCES];

    async function preload() {
      await Promise.all(
        urls.map(async (src) => {
          const img = new Image();
          img.decoding = "async";
          img.src = src;
          try {
            if (typeof img.decode === "function") {
              await img.decode();
            } else if (!img.complete) {
              await new Promise<void>((resolve) => {
                img.onload = () => resolve();
                img.onerror = () => resolve();
              });
            }
          } catch {
            /* still mark ready so the stream isn't stuck */
          }
        }),
      );
      if (!cancelled) setReady(true);
    }

    void preload();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReducedMotion(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  // Lean-in for DANGER coverage or chat replies (whole body stack).
  useEffect(() => {
    const shouldLean = !reducedMotion && (riskLevel === "danger" || chatFocus);
    const start = window.setTimeout(() => setLeaning(shouldLean), 0);
    let end = 0;
    if (shouldLean) {
      end = window.setTimeout(() => setLeaning(false), 2800);
    }
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(end);
    };
  }, [riskLevel, chatFocus, segmentKey, reducedMotion]);

  // Occasional left/right chair shift between segments (±4–6% stage width).
  useEffect(() => {
    if (reducedMotion) return;
    if (!segmentKey || prevSegment.current === segmentKey) return;
    prevSegment.current = segmentKey;
    if (Math.random() > 0.55) return;
    const dir = Math.random() < 0.5 ? -1 : 1;
    const pct = rand(4, 6) * dir;
    // Keep her in the left-center safe zone (never under the HUD on the right).
    const clamped = Math.max(-5.5, Math.min(4.5, pct));
    const start = window.setTimeout(() => setChairShift(clamped), 0);
    return () => window.clearTimeout(start);
  }, [segmentKey, reducedMotion]);

  // Expression-change micro FX + pump hop (whole stack).
  useEffect(() => {
    if (prevExpression.current === expression) return;
    prevExpression.current = expression;
    if (reducedMotion) return;
    const next: FxKind =
      expression === "excited"
        ? "hop"
        : expression === "alert"
          ? "shake"
          : "nod";
    const start = window.setTimeout(() => setFx(next), 0);
    const end = window.setTimeout(
      () => setFx("none"),
      expression === "excited" ? 700 : expression === "alert" ? 220 : 260,
    );
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(end);
    };
  }, [expression, reducedMotion]);

  // Irregular blink loop
  useEffect(() => {
    if (reducedMotion) return;
    let cancelled = false;
    let timer = 0;

    const schedule = (doublePass = false) => {
      const wait = doublePass ? rand(120, 220) : rand(2400, 4800);
      timer = window.setTimeout(() => {
        if (cancelled) return;
        const holdHappy =
          expression === "excited" && !speakingRef.current && Math.random() < 0.3;
        setBlinking(true);
        const hold = holdHappy ? rand(340, 420) : rand(120, 140);
        window.setTimeout(() => {
          if (cancelled) return;
          setBlinking(false);
          const doDouble = !holdHappy && Math.random() < 0.16;
          schedule(doDouble);
        }, hold);
      }, wait);
    };

    schedule();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [expression, reducedMotion]);

  // Lip-sync: prefer TTS amplitude; fall back to timer while speaking.
  useEffect(() => {
    let cancelled = false;
    let timer = 0;

    if (reducedMotion || (!speaking && audioLevel <= 0.12)) {
      timer = window.setTimeout(() => {
        if (!cancelled) setMouthOpen(false);
      }, 0);
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
      };
    }

    if (audioLevel > 0.12) {
      const open = audioLevel > 0.18;
      timer = window.setTimeout(() => {
        if (!cancelled) setMouthOpen(open);
      }, 0);
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
      };
    }

    const tick = () => {
      if (cancelled) return;
      setMouthOpen((m) => !m);
      const pause = Math.random() < 0.18 ? rand(160, 220) : rand(100, 140);
      timer = window.setTimeout(tick, pause);
    };
    timer = window.setTimeout(() => {
      setMouthOpen(true);
      tick();
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [speaking, audioLevel, reducedMotion]);

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (reducedMotion) return;
    const el = rootRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    setParallax({
      x: Math.max(-1, Math.min(1, nx)) * 3,
      y: Math.max(-1, Math.min(1, ny)) * 2,
    });
  }

  function onPointerLeave() {
    setParallax({ x: 0, y: 0 });
  }

  const sprites = MINA_SPRITES[expression];
  const mouth: "open" | "closed" =
    speaking && !reducedMotion && mouthOpen ? "open" : "closed";
  const activeSrc = blinking
    ? sprites.blink
    : mouth === "open"
      ? sprites.open
      : sprites.closed;

  const motionClass = [
    "mina-rig",
    ready ? "is-ready" : "",
    speaking ? "is-speaking" : "",
    reducedMotion ? "reduced" : "",
    leaning ? "is-leaning" : "",
    fx !== "none" ? `fx-${fx}` : "",
    `expr-${expression}`,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const bodyStyle: CSSProperties | undefined = reducedMotion
    ? undefined
    : ({
        // Whole sprite stack moves as one unit — never per-sprite offsets.
        ["--mina-shift" as string]: `${chairShift}%`,
      } as CSSProperties);

  return (
    <div
      ref={rootRef}
      className={motionClass}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <div className="studio-backdrop" aria-hidden>
        <picture>
          <source srcSet="/stage/streamer-room.webp" type="image/webp" />
          <img
            src="/stage/streamer-room.jpg"
            alt=""
            draggable={false}
            className="studio-room"
          />
        </picture>
        <div className="studio-cozy-glow" />
        <div className="studio-vignette" />
      </div>

      <div className="mina-character">
        <div className="mina-body" style={bodyStyle}>
          <div
            className="mina-parallax"
            style={
              reducedMotion
                ? undefined
                : { transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0)` }
            }
          >
            <div className="mina-sway">
              <div className="mina-stack" aria-hidden={!ready}>
                {ALL_MINA_SPRITE_URLS.map((src) => {
                  const active = src === activeSrc;
                  return (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={src}
                      src={src}
                      alt=""
                      draggable={false}
                      decoding="async"
                      className={`mina-sprite ${active ? "is-active" : ""}`}
                      style={{
                        visibility: active ? "visible" : "hidden",
                        zIndex: active ? 1 : 0,
                      }}
                    />
                  );
                })}
              </div>
              {fx === "hop" || fx === "sparkle" ? (
                <div className="mina-sparkles" aria-hidden>
                  {Array.from({ length: 7 }).map((_, i) => (
                    <span key={i} style={{ ["--i" as string]: i }} />
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <span className="sr-only">
        Mina {expression}
        {speaking ? " speaking" : ""}
      </span>
    </div>
  );
}
