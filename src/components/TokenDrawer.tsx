"use client";

import { useEffect, useMemo, useState } from "react";
import type { LongTailToken, OhlcvCandle, SolanaTokenOnchain } from "@/lib/types";
import {
  buildBriefCopy,
  formatCompact,
  formatPct,
  formatUsd,
} from "@/lib/format";
import { scoreRisk } from "@/lib/risk";
import { PriceChart } from "./PriceChart";
import { RiskBadge } from "./RiskBadge";
import { SignalBadge } from "./SignalBadge";

type OnchainPayload = SolanaTokenOnchain & { cached?: boolean };

export function TokenDrawer({
  token,
  onClose,
}: {
  token: LongTailToken | null;
  onClose: () => void;
}) {
  const [candles, setCandles] = useState<OhlcvCandle[]>([]);
  const [onchain, setOnchain] = useState<OnchainPayload | null>(null);
  const [chartError, setChartError] = useState<string | null>(null);
  const [onchainError, setOnchainError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!token) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [token, onClose]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setChartError(null);
      setOnchainError(null);
      setCandles([]);
      setOnchain(null);

      const [ohlcvRes, solRes] = await Promise.allSettled([
        fetch(`/api/pools/${token!.poolAddress}/ohlcv?timeframe=minute&aggregate=15&limit=96`),
        fetch(`/api/solana/token/${token!.mint}`),
      ]);

      if (cancelled) return;

      if (ohlcvRes.status === "fulfilled" && ohlcvRes.value.ok) {
        const json = await ohlcvRes.value.json();
        setCandles(json.candles || []);
      } else {
        setChartError("Could not load OHLCV from CoinGecko Onchain API.");
      }

      if (solRes.status === "fulfilled" && solRes.value.ok) {
        const json = await solRes.value.json();
        setOnchain(json);
      } else {
        setOnchainError("Could not load Solana RPC holder / supply data.");
      }

      setLoading(false);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const brief = useMemo(() => {
    if (!token) return "";
    return buildBriefCopy([token]);
  }, [token]);

  if (!token) return null;

  const concentration = onchain?.top10HolderPct ?? null;
  const risk = scoreRisk(token, concentration);
  const concentrationTone =
    concentration == null
      ? "neutral"
      : concentration >= 70
        ? "risk"
        : concentration >= 45
          ? "warn"
          : "ok";

  async function copyBrief() {
    try {
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="drawer-root" role="dialog" aria-modal="true" aria-label={`${token.symbol} deep dive`}>
      <button type="button" className="drawer-backdrop" aria-label="Close drawer" onClick={onClose} />
      <aside className="drawer-panel">
        <header className="drawer-header">
          <div className="drawer-title">
            {token.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={token.imageUrl} alt="" className="token-avatar lg" />
            ) : (
              <div className="token-avatar lg fallback">{token.symbol.slice(0, 2)}</div>
            )}
            <div>
              <p className="eyebrow">Deep dive</p>
              <h2>
                ${token.symbol} <span>{token.name}</span>
              </h2>
              <p className="drawer-sub">
                {formatUsd(token.priceUsd)} · 1h {formatPct(token.change1h)} · 24h{" "}
                {formatPct(token.change24h)}
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>

        <div className="drawer-body">
          <section className="drawer-section">
            <div className="section-head">
              <h3>Risk heuristic</h3>
              <span>Transparent scoring</span>
            </div>
            <div className="risk-panel">
              <div className="risk-panel-head">
                <RiskBadge risk={risk} />
                <span className="risk-disclaimer">Score {risk.score}</span>
              </div>
              {risk.reasons.length ? (
                <ul className="risk-reasons">
                  {risk.reasons.map((reason) => (
                    <li key={reason.id}>{reason.label}</li>
                  ))}
                </ul>
              ) : (
                <p className="risk-disclaimer">{risk.cite}</p>
              )}
              <p className="risk-disclaimer">{risk.disclaimer}</p>
            </div>
          </section>

          <section className="drawer-section">
            <div className="section-head">
              <h3>Live price path</h3>
              <span>CoinGecko pool OHLCV</span>
            </div>
            {loading && !candles.length ? (
              <div className="chart-empty">Loading candles…</div>
            ) : chartError ? (
              <div className="chart-empty">{chartError}</div>
            ) : (
              <PriceChart candles={candles} />
            )}
          </section>

          <section className="drawer-section">
            <div className="section-head">
              <h3>On-chain concentration</h3>
              <span>Solana RPC</span>
            </div>
            {onchainError ? (
              <div className="chart-empty">{onchainError}</div>
            ) : onchain ? (
              <div className="onchain-panel">
                <div className="onchain-metrics">
                  <div>
                    <span>Total supply</span>
                    <strong>{formatCompact(onchain.totalSupply)}</strong>
                  </div>
                  <div>
                    <span>Top-10 holders</span>
                    <strong className={concentrationTone}>
                      {concentration?.toFixed(1)}%
                    </strong>
                  </div>
                </div>
                <div className="holder-track" aria-hidden>
                  <div
                    className={`holder-fill ${concentrationTone}`}
                    style={{ width: `${Math.min(concentration || 0, 100)}%` }}
                  />
                </div>
                <p className="risk-note">
                  {concentration != null && concentration >= 70
                    ? `Top 10 wallets control ${concentration.toFixed(1)}% of supply — elevated concentration / rug risk.`
                    : concentration != null && concentration >= 45
                      ? `Top 10 wallets hold ${concentration.toFixed(1)}% — watch distribution carefully.`
                      : concentration != null
                        ? `Top 10 wallets hold ${concentration.toFixed(1)}% — relatively healthier distribution vs ultra-concentrated launches.`
                        : "Holder concentration unavailable."}
                </p>
              </div>
            ) : (
              <div className="chart-empty">Querying Solana mainnet…</div>
            )}
          </section>

          <section className="drawer-section">
            <div className="section-head">
              <h3>Key metrics</h3>
              <span>Rule-based signals</span>
            </div>
            <dl className="metric-grid">
              {token.marketCapUsd != null ? (
                <div>
                  <dt>MC</dt>
                  <dd>{formatUsd(token.marketCapUsd, true)}</dd>
                </div>
              ) : null}
              <div>
                <dt>Liquidity</dt>
                <dd>{formatUsd(token.liquidityUsd, true)}</dd>
              </div>
              <div>
                <dt>Buys / sells (24h)</dt>
                <dd>
                  {token.buys24h.toLocaleString("en-US")} /{" "}
                  {token.sells24h.toLocaleString("en-US")}
                </dd>
              </div>
              <div>
                <dt>Volume</dt>
                <dd>{formatUsd(token.volume24h, true)}</dd>
              </div>
              <div>
                <dt>FDV</dt>
                <dd>{token.fdvUsd == null ? "—" : formatUsd(token.fdvUsd, true)}</dd>
              </div>
              <div>
                <dt>DEX</dt>
                <dd>{token.dex}</dd>
              </div>
            </dl>
            <div className="token-signals">
              {token.signals.map((signal) => (
                <SignalBadge key={signal.id} signal={signal} />
              ))}
            </div>
          </section>

          <section className="drawer-actions">
            <a href={token.solscanUrl} target="_blank" rel="noreferrer">
              Solscan
            </a>
            <a href={token.geckoTerminalUrl} target="_blank" rel="noreferrer">
              GeckoTerminal
            </a>
            <a href={token.jupiterUrl} target="_blank" rel="noreferrer">
              Jupiter
            </a>
            <button type="button" onClick={copyBrief}>
              {copied ? "Copied" : "Copy X / Brief Summary"}
            </button>
          </section>
        </div>
      </aside>
    </div>
  );
}
