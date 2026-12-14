"use client";

import type { LongTailToken } from "@/lib/types";
import { formatAge, formatPct, formatUsd } from "@/lib/format";
import { scoreRisk } from "@/lib/risk";
import { RiskBadge } from "./RiskBadge";
import { SignalBadge } from "./SignalBadge";

export function TokenCard({
  token,
  index,
  onSelect,
  isOnStream,
  top10HolderPct,
}: {
  token: LongTailToken;
  index: number;
  onSelect: (token: LongTailToken) => void;
  isOnStream?: boolean;
  top10HolderPct?: number | null;
}) {
  const up1h = token.change1h >= 0;
  const up24h = token.change24h >= 0;
  const risk = scoreRisk(token, top10HolderPct);

  return (
    <article
      className={`token-card ${isOnStream ? "on-desk" : ""}`}
      style={{ animationDelay: `${Math.min(index, 12) * 45}ms` }}
    >
      <button
        type="button"
        className="token-card-btn"
        onClick={() => onSelect(token)}
        aria-label={`Cover $${token.symbol} on stream and open deep dive`}
      >
        <div className="token-card-top">
          <div className="token-identity">
            {token.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={token.imageUrl} alt="" className="token-avatar" />
            ) : (
              <div className="token-avatar fallback">{token.symbol.slice(0, 2)}</div>
            )}
            <div>
              <h3>
                <span className="token-symbol">${token.symbol}</span>
                <span className="token-name">{token.name}</span>
              </h3>
              <p className="token-meta">
                {token.dex} · age {formatAge(token.poolAgeHours)}
              </p>
            </div>
          </div>
          <div className="token-price-block">
            <div className="token-price">{formatUsd(token.priceUsd)}</div>
            <div className="token-changes">
              <span className={up1h ? "pos" : "neg"}>1h {formatPct(token.change1h)}</span>
              <span className={up24h ? "pos" : "neg"}>24h {formatPct(token.change24h)}</span>
            </div>
          </div>
        </div>

        <RiskBadge risk={risk} />

        <dl className="token-stats">
          <div>
            <dt>24h volume</dt>
            <dd>{formatUsd(token.volume24h, true)}</dd>
          </div>
          <div>
            <dt>Liquidity</dt>
            <dd>{formatUsd(token.liquidityUsd, true)}</dd>
          </div>
          <div>
            <dt>Buys / sells</dt>
            <dd>
              {token.buys24h.toLocaleString("en-US")} /{" "}
              {token.sells24h.toLocaleString("en-US")}
            </dd>
          </div>
        </dl>

        <div className="token-signals">
          {isOnStream ? <span className="on-stream-pill">On stream</span> : null}
          {token.signals.length ? (
            token.signals.map((signal) => (
              <SignalBadge key={signal.id} signal={signal} />
            ))
          ) : (
            <span className="signal-badge badge-info">Watchlist Quiet</span>
          )}
        </div>
      </button>
    </article>
  );
}
