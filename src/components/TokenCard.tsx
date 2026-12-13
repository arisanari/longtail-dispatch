"use client";

import type { LongTailToken } from "@/lib/types";
import { formatAge, formatPct, formatUsd } from "@/lib/format";
import { SignalBadge } from "./SignalBadge";

export function TokenCard({
  token,
  index,
  onOpen,
  onQueue,
  isOnStream,
}: {
  token: LongTailToken;
  index: number;
  onOpen: (token: LongTailToken) => void;
  onQueue: (token: LongTailToken) => void;
  isOnStream?: boolean;
}) {
  const up1h = token.change1h >= 0;
  const up24h = token.change24h >= 0;

  return (
    <article
      className={`token-card ${isOnStream ? "on-desk" : ""}`}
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
          className={`broadcast-chip ${isOnStream ? "live" : ""}`}
          onClick={(event) => {
            event.stopPropagation();
            onQueue(token);
          }}
          aria-label={`Queue $${token.symbol} on stream`}
          title="Queue on Mina's livestream"
        >
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
            <path
              fill="currentColor"
              d="M8 5v14l11-7L8 5zm-5 2h2v10H3V7zm16 0h2v10h-2V7z"
            />
          </svg>
          {isOnStream ? "On stream" : "Queue on Stream"}
        </button>
      </div>
    </article>
  );
}
