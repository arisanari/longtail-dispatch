"use client";

import type { LongTailToken } from "@/lib/types";
import { formatAge, formatPct, formatUsd } from "@/lib/format";
import { SignalBadge } from "./SignalBadge";

export function TokenCard({
  token,
  index,
  onOpen,
  onBroadcast,
  isBroadcasting,
}: {
  token: LongTailToken;
  index: number;
  onOpen: (token: LongTailToken) => void;
  onBroadcast: (token: LongTailToken) => void;
  isBroadcasting?: boolean;
}) {
  const up1h = token.change1h >= 0;
  const up24h = token.change24h >= 0;

  return (
    <article
      className={`token-card ${isBroadcasting ? "on-desk" : ""}`}
      style={{ animationDelay: `${Math.min(index, 12) * 45}ms` }}
    >
      <div className="token-card-shell">
        <button type="button" className="token-card-btn" onClick={() => onOpen(token)}>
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
                {token.buys24h} / {token.sells24h}
              </dd>
            </div>
          </dl>

          <div className="token-signals">
            {token.signals.length ? (
              token.signals.map((signal) => <SignalBadge key={signal.id} signal={signal} />)
            ) : (
              <span className="signal-badge badge-info">Watchlist Quiet</span>
            )}
          </div>
        </button>

        <button
          type="button"
          className={`broadcast-chip ${isBroadcasting ? "live" : ""}`}
          onClick={(event) => {
            event.stopPropagation();
            onBroadcast(token);
          }}
          aria-label={`Broadcast $${token.symbol} on Mina's desk`}
          title="Broadcast this on Mina's live desk"
        >
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
            <path
              fill="currentColor"
              d="M3 10v4h3l5 4V6L6 10H3zm12.5 2a2.5 2.5 0 0 0-1.5-2.3v4.6a2.5 2.5 0 0 0 1.5-2.3zm-1.5-6.1v2.1a4.5 4.5 0 0 1 0 8v2.1a6.5 6.5 0 0 0 0-12.2z"
            />
          </svg>
          {isBroadcasting ? "On air" : "Broadcast this"}
        </button>
      </div>
    </article>
  );
}
