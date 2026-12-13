"use client";

import { useEffect, useMemo, useState } from "react";
import type { FeedResponse, LongTailToken } from "@/lib/types";
import { BroadcastStage } from "./BroadcastStage";
import { TokenCard } from "./TokenCard";
import { TokenDrawer } from "./TokenDrawer";

type Tab = "trending" | "fresh";
type SortKey = "momentum" | "volume" | "liquidity" | "change1h";

export function DispatchApp() {
  const [tab, setTab] = useState<Tab>("trending");
  const [sort, setSort] = useState<SortKey>("momentum");
  const [query, setQuery] = useState("");
  const [safety, setSafety] = useState(true);
  const [trending, setTrending] = useState<FeedResponse | null>(null);
  const [fresh, setFresh] = useState<FeedResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<LongTailToken | null>(null);
  const [broadcastToken, setBroadcastToken] = useState<LongTailToken | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [trendingRes, freshRes] = await Promise.all([
          fetch("/api/pools/trending"),
          fetch("/api/pools/new"),
        ]);
        if (!trendingRes.ok || !freshRes.ok) {
          const fail = !trendingRes.ok ? await trendingRes.json() : await freshRes.json();
          throw new Error(fail.error || "Failed to load CoinGecko feeds");
        }
        const trendingJson = (await trendingRes.json()) as FeedResponse;
        const freshJson = (await freshRes.json()) as FeedResponse;
        if (cancelled) return;
        setTrending(trendingJson);
        setFresh(freshJson);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load feeds");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    const id = window.setInterval(load, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  const activeFeed = tab === "trending" ? trending : fresh;

  const filtered = useMemo(() => {
    let list = [...(activeFeed?.tokens || [])];
    if (safety) {
      const minLiquidity = tab === "fresh" ? 2_500 : 10_000;
      list = list.filter((t) => t.liquidityUsd >= minLiquidity);
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (t) =>
          t.symbol.toLowerCase().includes(q) ||
          t.name.toLowerCase().includes(q) ||
          t.mint.toLowerCase().includes(q),
      );
    }
    list.sort((a, b) => {
      if (sort === "volume") return b.volume24h - a.volume24h;
      if (sort === "liquidity") return b.liquidityUsd - a.liquidityUsd;
      if (sort === "change1h") return b.change1h - a.change1h;
      return b.momentumScore - a.momentumScore;
    });
    return list;
  }, [activeFeed, safety, query, sort, tab]);

  const deskTokens = useMemo(() => {
    const pool = [...(trending?.tokens || [])];
    pool.sort((a, b) => b.momentumScore - a.momentumScore);
    return pool.slice(0, 12);
  }, [trending]);

  function broadcastThis(token: LongTailToken) {
    setBroadcastToken(token);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="dispatch-shell">
      <header className="site-header">
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden />
          <div>
            <p className="brand-name">LongTail Dispatch</p>
            <p className="brand-tag">Mina · Solana long-tail desk</p>
          </div>
        </div>
        <div className="header-meta">
          <a
            className="powered"
            href="https://www.coingecko.com/en/api"
            target="_blank"
            rel="noreferrer"
          >
            Powered by CoinGecko API
          </a>
          <span className="live-dot">
            {activeFeed?.source ? `Live · ${activeFeed.source}` : "Connecting"}
          </span>
        </div>
      </header>

      <BroadcastStage
        tokens={deskTokens}
        loading={loading}
        featuredOverride={broadcastToken}
        onOpenDeepDive={setSelected}
        onClearOverride={() => setBroadcastToken(null)}
      />

      <section className="feed-section" id="feed">
        <div className="feed-toolbar">
          <div className="tabs" role="tablist" aria-label="Feed type">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "trending"}
              className={tab === "trending" ? "active" : ""}
              onClick={() => setTab("trending")}
            >
              Trending Long-Tail
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "fresh"}
              className={tab === "fresh" ? "active" : ""}
              onClick={() => setTab("fresh")}
            >
              Fresh Pools
            </button>
          </div>

          <div className="controls">
            <label>
              <span>Sort</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
                <option value="momentum">Momentum</option>
                <option value="volume">Volume</option>
                <option value="liquidity">Liquidity</option>
                <option value="change1h">1h Change</option>
              </select>
            </label>
            <label className="search">
              <span>Search</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Symbol, name, or mint"
              />
            </label>
            <label className="toggle">
              <input
                type="checkbox"
                checked={safety}
                onChange={(e) => setSafety(e.target.checked)}
              />
              <span>
                Safety filter (hide &lt; {tab === "fresh" ? "$2.5k" : "$10k"}{" "}
                liquidity)
              </span>
            </label>
          </div>
        </div>

        {error ? <div className="feed-error">{error}</div> : null}

        <div className="feed-meta">
          <span>
            {filtered.length} tokens
            {activeFeed?.cached ? " · cached 60s" : " · freshly fetched"}
          </span>
          {activeFeed?.fetchedAt ? (
            <span>Updated {new Date(activeFeed.fetchedAt).toLocaleTimeString()}</span>
          ) : null}
        </div>

        {loading && !filtered.length ? (
          <div className="feed-skeleton">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="skeleton-card" />
            ))}
          </div>
        ) : (
          <div className="token-grid">
            {filtered.map((token, index) => (
              <TokenCard
                key={token.id}
                token={token}
                index={index}
                onOpen={setSelected}
                onBroadcast={broadcastThis}
                isBroadcasting={broadcastToken?.mint === token.mint}
              />
            ))}
          </div>
        )}

        {!loading && !filtered.length && !error ? (
          <div className="feed-empty">
            No long-tail pools match these filters. Try clearing search or turning
            off the safety filter.
          </div>
        ) : null}
      </section>

      <footer className="site-footer">
        <div>
          <strong>LongTail Dispatch</strong>
          <p>
            Analytics, Data & Media track entry for Long Tail: a CoinGecko API
            Hackathon on Solana. Live data only — never fabricated token metrics.
            Hosted on-desk by Mina, LongTail News Anchor.
          </p>
        </div>
        <div className="footer-links">
          <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
            Powered by CoinGecko API
          </a>
          <a href="https://www.geckoterminal.com/solana" target="_blank" rel="noreferrer">
            GeckoTerminal Solana
          </a>
          <a href="https://solscan.io" target="_blank" rel="noreferrer">
            Solscan
          </a>
        </div>
      </footer>

      <TokenDrawer token={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
