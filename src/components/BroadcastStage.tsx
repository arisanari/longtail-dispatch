"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { LongTailToken } from "@/lib/types";
import {
  ANCHOR,
  EXPRESSION_SRC,
  buildBulletinScript,
  buildTickerText,
  pickEnglishFemaleVoice,
  pickExpression,
  type AnchorExpression,
} from "@/lib/broadcast";
import { formatPct, formatUsd } from "@/lib/format";

const AUTO_MS = 14_000;

export function BroadcastStage({
  tokens,
  loading,
  featuredOverride,
  onOpenDeepDive,
  onClearOverride,
}: {
  tokens: LongTailToken[];
  loading: boolean;
  featuredOverride: LongTailToken | null;
  onOpenDeepDive: (token: LongTailToken) => void;
  onClearOverride: () => void;
}) {
  const lineup = useMemo(() => {
    if (featuredOverride) {
      const rest = tokens.filter((t) => t.mint !== featuredOverride.mint).slice(0, 4);
      return [featuredOverride, ...rest].slice(0, 5);
    }
    return tokens.slice(0, 5);
  }, [tokens, featuredOverride]);

  const [index, setIndex] = useState(0);
  const [autoCycle, setAutoCycle] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);

  useEffect(() => {
    const boot = window.setTimeout(() => setNow(new Date()), 0);
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => {
      window.clearTimeout(boot);
      window.clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    const loadVoices = () => {
      voiceRef.current = pickEnglishFemaleVoice(window.speechSynthesis.getVoices());
    };
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
      window.speechSynthesis.cancel();
    };
  }, []);

  // Featured "Broadcast this" tokens are pinned to slot 0 until navigation clears them.
  const safeIndex = lineup.length
    ? featuredOverride
      ? 0
      : ((index % lineup.length) + lineup.length) % lineup.length
    : 0;
  const current = lineup[safeIndex] || null;
  const expression: AnchorExpression = current
    ? pickExpression(current)
    : "reporting";
  const script = current ? buildBulletinScript(current, safeIndex) : "";
  const ticker = buildTickerText(tokens);

  useEffect(() => {
    if (!autoCycle || !lineup.length || speaking) return;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % lineup.length);
    }, AUTO_MS);
    return () => window.clearInterval(id);
  }, [autoCycle, lineup.length, speaking]);

  function stopSpeech() {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    utteranceRef.current = null;
    setSpeaking(false);
  }

  function speakCurrent() {
    if (!current || typeof window === "undefined" || !window.speechSynthesis) return;
    stopSpeech();
    const utterance = new SpeechSynthesisUtterance(script);
    utterance.rate = 1.02;
    utterance.pitch = 1.05;
    const voice = voiceRef.current || pickEnglishFemaleVoice(window.speechSynthesis.getVoices());
    if (voice) utterance.voice = voice;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    utteranceRef.current = utterance;
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  function go(delta: number) {
    if (!lineup.length) return;
    stopSpeech();
    setIndex((i) => (i + delta + lineup.length) % lineup.length);
    if (featuredOverride) onClearOverride();
  }

  function jump(to: number) {
    stopSpeech();
    setIndex(to);
    if (featuredOverride) onClearOverride();
  }

  return (
    <section className="broadcast-hero" aria-label="Mina live Solana long-tail broadcast">
      <div className="broadcast-intro">
        <p className="kicker">1-Minute Long-Tail Brief</p>
        <h1>LongTail Dispatch</h1>
        <p className="lede">
          Mina hosts a live Solana long-tail desk — CoinGecko pool metrics turned
          into breaking bulletins you can read or hear in one minute.
        </p>
        <div className="brief-cta">
          <a className="ghost-btn" href="#feed">
            Open the wire
          </a>
          <a
            className="powered inline"
            href="https://www.coingecko.com/en/api"
            target="_blank"
            rel="noreferrer"
          >
            Powered by CoinGecko API
          </a>
        </div>
      </div>

      <div className="broadcast-stage">
        <div className="broadcast-chrome">
          <div className="on-air">
            <span className="on-air-dot" aria-hidden />
            ON AIR · SOLANA LONG-TAIL DESK
          </div>
          <div className="broadcast-clock">
            {now
              ? `${now.toLocaleTimeString("en-US", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })} · Live`
              : "Connecting clock…"}
          </div>
        </div>

        <div className="broadcast-body">
          <div className={`anchor-frame expression-${expression} ${speaking ? "is-speaking" : ""}`}>
            <div className="anchor-glow" aria-hidden />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={expression}
              src={EXPRESSION_SRC[expression]}
              alt={`${ANCHOR.name} ${expression} expression`}
              className="anchor-portrait"
            />
            <div className="anchor-badge">
              <strong>{ANCHOR.name}</strong>
              <span>{ANCHOR.title}</span>
            </div>
            <div className={`soundwave ${speaking ? "active" : ""}`} aria-hidden>
              {Array.from({ length: 7 }).map((_, i) => (
                <span key={i} style={{ animationDelay: `${i * 0.08}s` }} />
              ))}
            </div>
          </div>

          <div className="teleprompter">
            <div className="teleprompter-meta">
              <span className="chip">{expression.toUpperCase()}</span>
              {current ? (
                <span className="chip soft">
                  ${current.symbol} · 1h {formatPct(current.change1h)} · vol{" "}
                  {formatUsd(current.volume24h, true)}
                </span>
              ) : null}
            </div>

            <div className="speech-bubble" aria-live="polite">
              {loading && !current ? (
                <p>Mina is warming up the Solana long-tail desk…</p>
              ) : current ? (
                <>
                  <p className="speech-label">Breaking bulletin</p>
                  <p className="speech-text">{script}</p>
                </>
              ) : (
                <p>No long-tail headlines on the wire yet.</p>
              )}
            </div>

            <div className="headline-pills" role="tablist" aria-label="Headline queue">
              {lineup.map((token, i) => (
                <button
                  key={token.mint}
                  type="button"
                  role="tab"
                  aria-selected={i === safeIndex}
                  className={i === safeIndex ? "active" : ""}
                  onClick={() => jump(i)}
                  title={`$${token.symbol}`}
                >
                  {i + 1}
                </button>
              ))}
            </div>

            <div className="broadcast-controls">
              <button type="button" className="desk-btn" onClick={() => go(-1)} disabled={!lineup.length}>
                Prev
              </button>
              <button type="button" className="desk-btn" onClick={() => go(1)} disabled={!lineup.length}>
                Next
              </button>
              <button
                type="button"
                className={`desk-btn primary ${speaking ? "hot" : ""}`}
                onClick={() => (speaking ? stopSpeech() : speakCurrent())}
                disabled={!current}
              >
                {speaking ? "Stop / Mute" : "Read Aloud"}
              </button>
              <button
                type="button"
                className={`desk-btn ${autoCycle ? "active-toggle" : ""}`}
                onClick={() => setAutoCycle((v) => !v)}
                aria-pressed={autoCycle}
              >
                Auto-cycle {autoCycle ? "On" : "Off"}
              </button>
              <button
                type="button"
                className="desk-btn"
                disabled={!current}
                onClick={() => current && onOpenDeepDive(current)}
              >
                Open Deep Dive
              </button>
            </div>
          </div>
        </div>

        <div className="news-ticker" aria-label="Live long-tail ticker">
          <span className="ticker-label">LIVE</span>
          <div className="ticker-track">
            <div className="ticker-copy">
              <span>{ticker}</span>
              <span aria-hidden>{ticker}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
