"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  ALL_MINA_SPRITE_URLS,
  MINA_SPRITES,
  type AnchorExpression,
} from "@/lib/broadcast";

type FxKind = "none" | "sparkle" | "shake" | "nod";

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
  className = "",
}: {
  expression: AnchorExpression;
  speaking: boolean;
  className?: string;
}) {
  const [ready, setReady] = useState(false);
  const [blinking, setBlinking] = useState(false);
  const [mouthOpen, setMouthOpen] = useState(false);
  const [fx, setFx] = useState<FxKind>("none");
  const [reducedMotion, setReducedMotion] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const rootRef = useRef<HTMLDivElement>(null);
  const prevExpression = useRef<AnchorExpression>(expression);
  const speakingRef = useRef(speaking);

  useEffect(() => {
    speakingRef.current = speaking;
  }, [speaking]);

  // Preload transparent PNG cutouts + room backdrop once.
  useEffect(() => {
    let cancelled = false;
    let loaded = 0;
    const urls = [...ALL_MINA_SPRITE_URLS, ...ROOM_SOURCES];
    const images = urls.map((src) => {
      const img = new Image();
      img.decoding = "async";
      img.src = src;
      const mark = () => {
        loaded += 1;
        if (!cancelled && loaded >= urls.length) setReady(true);
      };
      if (img.complete) {
        window.setTimeout(mark, 0);
      } else {
        img.onload = mark;
        img.onerror = mark;
      }
      return img;
    });
    return () => {
      cancelled = true;
      images.forEach((img) => {
        img.onload = null;
        img.onerror = null;
      });
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReducedMotion(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  // Expression-change micro FX (Mina only — never the room backdrop).
  useEffect(() => {
    if (prevExpression.current === expression) return;
    prevExpression.current = expression;
    if (reducedMotion) return;
    const next: FxKind =
      expression === "excited"
        ? "sparkle"
        : expression === "alert"
          ? "shake"
          : "nod";
    const start = window.setTimeout(() => setFx(next), 0);
    const end = window.setTimeout(() => setFx("none"), expression === "alert" ? 220 : 260);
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

  // Lip-sync while speaking
  useEffect(() => {
    if (!speaking || reducedMotion) return;
    let cancelled = false;
    let timer = 0;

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
  }, [speaking, reducedMotion]);

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (reducedMotion) return;
    const el = rootRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    // Tiny parallax on Mina only — never enough to expose edges.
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
    fx !== "none" ? `fx-${fx}` : "",
    `expr-${expression}`,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      ref={rootRef}
      className={motionClass}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      {/* Stationary streamer room — never tilted/scaled with Mina */}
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

      {/* Foreground PNGTuber cutout */}
      <div className="mina-character">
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
              {ALL_MINA_SPRITE_URLS.map((src) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={src}
                  src={src}
                  alt=""
                  draggable={false}
                  className={`mina-sprite ${src === activeSrc ? "is-active" : ""}`}
                />
              ))}
            </div>
            {fx === "sparkle" ? (
              <div className="mina-sparkles" aria-hidden>
                {Array.from({ length: 7 }).map((_, i) => (
                  <span key={i} style={{ ["--i" as string]: i }} />
                ))}
              </div>
            ) : null}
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
