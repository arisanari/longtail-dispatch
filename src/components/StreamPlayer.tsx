"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { LongTailToken, OhlcvCandle } from "@/lib/types";
import {
  ANCHOR,
  buildClipSummary,
  buildStreamerReaction,
  pickEnglishFemaleVoice,
  pickExpression,
} from "@/lib/broadcast";
import { formatPct, formatUsd } from "@/lib/format";
import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { MinaLive2D } from "./MinaLive2D";

type OnchainHud = {
  top10HolderPct: number;
  totalSupply: number;
};

export function StreamPlayer({
  token,
  tokens,
  pulseCount,
  voiceEnabled,
  autoStream,
  onToggleVoice,
  onToggleAuto,
  onNext,
  onOpenDeepDive,
  onConcentration,
}: {
  token: LongTailToken | null;
  tokens: LongTailToken[];
  pulseCount: number;
  voiceEnabled: boolean;
  autoStream: boolean;
  onToggleVoice: () => void;
  onToggleAuto: () => void;
  onNext: () => void;
  onOpenDeepDive: () => void;
  onConcentration?: (pct: number | null) => void;
}) {
  const [onchain, setOnchain] = useState<OnchainHud | null>(null);
  const [spark, setSpark] = useState<OhlcvCandle[]>([]);
  const [voiceSpeaking, setVoiceSpeaking] = useState(false);
  const [typedText, setTypedText] = useState("");
  const [typing, setTyping] = useState(false);
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const lastSpokenRef = useRef<string>("");
  const lastTypedRef = useRef<string>("");
  const mint = token?.mint || "";
  const poolAddress = token?.poolAddress || "";

  const concentration = token ? onchain?.top10HolderPct ?? null : null;
  const expression = token
    ? pickExpression(token, concentration)
    : "reporting";
  const subtitle = token
    ? buildStreamerReaction(token, concentration)
    : "Waiting on live CoinGecko Solana long-tail movers… hang tight chat!";

  const speaking = typing || voiceSpeaking;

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
    const load = () => {
      voiceRef.current = pickEnglishFemaleVoice(window.speechSynthesis.getVoices());
    };
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", load);
      window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    if (!mint || !poolAddress) return;
    let cancelled = false;

    async function load() {
      const [solRes, ohlcvRes] = await Promise.allSettled([
        fetch(`/api/solana/token/${mint}`),
        fetch(
          `/api/pools/${poolAddress}/ohlcv?timeframe=minute&aggregate=15&limit=24`,
        ),
      ]);
      if (cancelled) return;

      if (solRes.status === "fulfilled" && solRes.value.ok) {
        const json = await solRes.value.json();
        const pct = Number(json.top10HolderPct);
        setOnchain({
          top10HolderPct: pct,
          totalSupply: Number(json.totalSupply) || 0,
        });
        onConcentration?.(Number.isFinite(pct) ? pct : null);
      } else {
        setOnchain(null);
        onConcentration?.(null);
      }

      if (ohlcvRes.status === "fulfilled" && ohlcvRes.value.ok) {
        const json = await ohlcvRes.value.json();
        setSpark(json.candles || []);
      } else {
        setSpark([]);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [mint, poolAddress, onConcentration]);

  // Typewriter subtitle whenever reaction text changes.
  useEffect(() => {
    if (lastTypedRef.current === subtitle) return;
    lastTypedRef.current = subtitle;
    let cancelled = false;
    let i = 0;
    let timer = 0;

    const tick = () => {
      if (cancelled) return;
      i += 1;
      setTypedText(subtitle.slice(0, i));
      if (i >= subtitle.length) {
        setTyping(false);
        return;
      }
      const ch = subtitle[i - 1];
      const delay =
        ch === " " ? 28 : /[.,!?]/.test(ch) ? 90 : 16 + (i % 3) * 4;
      timer = window.setTimeout(tick, delay);
    };

    timer = window.setTimeout(() => {
      setTypedText("");
      setTyping(true);
      tick();
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [subtitle]);

  const reactionKey = `${mint}:${Math.round(concentration || 0)}`;

  useEffect(() => {
    if (!voiceEnabled || !token || typeof window === "undefined") return;
    if (!window.speechSynthesis) return;
    if (lastSpokenRef.current === reactionKey) return;
    lastSpokenRef.current = reactionKey;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(subtitle);
    utterance.rate = 1.05;
    utterance.pitch = 1.08;
    const voice =
      voiceRef.current ||
      pickEnglishFemaleVoice(window.speechSynthesis.getVoices());
    if (voice) utterance.voice = voice;
    utterance.onstart = () => setVoiceSpeaking(true);
    utterance.onend = () => setVoiceSpeaking(false);
    utterance.onerror = () => setVoiceSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, [voiceEnabled, reactionKey, subtitle, token]);

  const sparkData = useMemo(
    () => spark.map((c) => ({ close: c.close })),
    [spark],
  );

  async function copyClip() {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(
        buildClipSummary(token, concentration),
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  }

  function toggleVoice() {
    if (voiceEnabled && typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      setVoiceSpeaking(false);
    }
    onToggleVoice();
  }

  const up = (token?.change1h || 0) >= 0;
  const displayOnchain = token ? onchain : null;

  return (
    <div className="stream-player-wrap">
      <div className={`stream-stage ${speaking ? "is-speaking" : ""}`}>
        <div className="stream-frame">
          <div className="stream-glow" aria-hidden />
          <MinaLive2D expression={expression} speaking={speaking} />

          <div className="hud-top-left">
            <span className="live-pill">
              <span className="live-orb" aria-hidden />
              LIVE
            </span>
            <span className="hud-chip">
              {pulseCount.toLocaleString("en-US")} pulse
            </span>
            <a
              className="hud-chip gecko"
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noreferrer"
            >
              Powered by CoinGecko API
            </a>
          </div>

          <div className="hud-top-right">
            {token ? (
              <div className="token-monitor">
                <div className="monitor-head">
                  <strong>${token.symbol}</strong>
                  <span className={up ? "pos" : "neg"}>
                    1h {formatPct(token.change1h)}
                  </span>
                </div>
                <div className="monitor-price">{formatUsd(token.priceUsd)}</div>
                <div className="monitor-row">
                  <span>24h {formatPct(token.change24h)}</span>
                  <span>vol {formatUsd(token.volume24h, true)}</span>
                </div>
                {sparkData.length > 1 ? (
                  <div className="mini-spark">
                    <ResponsiveContainer width="100%" height={42}>
                      <AreaChart data={sparkData}>
                        <defs>
                          <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#2dd4bf" stopOpacity={0.45} />
                            <stop offset="100%" stopColor="#2dd4bf" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <Area
                          type="monotone"
                          dataKey="close"
                          stroke="#5eead4"
                          fill="url(#sparkFill)"
                          strokeWidth={1.6}
                          isAnimationActive={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : null}
                <div className="holder-mini">
                  <div className="holder-mini-label">
                    <span>Top-10 holders</span>
                    <strong>
                      {displayOnchain
                        ? `${displayOnchain.top10HolderPct.toFixed(1)}%`
                        : "RPC…"}
                    </strong>
                  </div>
                  <div className="holder-mini-track">
                    <div
                      className={`holder-mini-fill ${
                        concentration != null && concentration >= 60
                          ? "risk"
                          : concentration != null && concentration >= 45
                            ? "warn"
                            : "ok"
                      }`}
                      style={{
                        width: `${Math.min(concentration || 0, 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="token-monitor empty">Loading live desk…</div>
            )}
          </div>

          <div className="subtitle-bar" aria-live="polite">
            <div className="subtitle-identity">
              <span className="subtitle-name">{ANCHOR.name}</span>
              <div className={`mic-wave ${speaking ? "active" : ""}`} aria-hidden>
                {Array.from({ length: 5 }).map((_, i) => (
                  <span key={i} style={{ animationDelay: `${i * 0.08}s` }} />
                ))}
              </div>
            </div>
            <p className="subtitle-text">
              {typedText}
              {typing ? <span className="type-caret" aria-hidden /> : null}
            </p>
          </div>

          <div className="stream-clock">
            {now
              ? now.toLocaleTimeString("en-US", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })
              : "--:--:--"}
          </div>
        </div>
      </div>

      <div className="stream-meta-bar">
        <div>
          <p className="stream-title">
            [LIVE] Mina&apos;s 24/7 Solana Long-Tail Chaos Desk — Real-Time
            CoinGecko & On-Chain Check
          </p>
          <p className="stream-sub">
            {tokens.length} long-tail movers on the wire · expression:{" "}
            {expression}
            {speaking ? " · lip-sync" : ""}
          </p>
        </div>
        <div className="stream-controls">
          <button
            type="button"
            className={`stream-btn ${voiceEnabled ? "on" : ""}`}
            onClick={toggleVoice}
          >
            Voice {voiceEnabled ? "On" : "Off"}
          </button>
          <button type="button" className="stream-btn" onClick={onNext}>
            Next Token
          </button>
          <button
            type="button"
            className={`stream-btn ${autoStream ? "on" : ""}`}
            onClick={onToggleAuto}
          >
            Auto-Stream {autoStream ? "On" : "Off"}
          </button>
          <button
            type="button"
            className="stream-btn"
            onClick={onOpenDeepDive}
            disabled={!token}
          >
            Open Deep Dive
          </button>
          <button
            type="button"
            className="stream-btn primary"
            onClick={copyClip}
            disabled={!token}
          >
            {copied ? "Copied" : "Copy Stream Clip"}
          </button>
        </div>
      </div>
    </div>
  );
}
