"use client";

import { useEffect, useMemo, useState } from "react";
import type { FeedResponse, LongTailToken } from "@/lib/types";
import { buildBriefCopy, formatPct, formatUsd } from "@/lib/format";
import { AnchorMascot } from "./AnchorMascot";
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
  const [briefCopied, setBriefCopied] = useState(false);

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
      // Fresh launches often start thinner; keep a softer floor on that tab.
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

  const briefTokens = useMemo(() => {
    const pool = [...(trending?.tokens || [])];
    pool.sort((a, b) => b.momentumScore - a.momentumScore);
    return pool.slice(0, 3);
  }, [trending]);

  async function copyDeskBrief() {
    const text = buildBriefCopy(briefTokens);
    try {
      await navigator.clipboard.writeText(text);
      setBriefCopied(true);
      window.setTimeout(() => setBriefCopied(false), 1600);
    } catch {
      setBriefCopied(false);
    }
  }

  return (
    <div className="dispatch-shell">
      <header className="site-header">
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden />
          <div>
            <p className="brand-name">LongTail Dispatch</p>
            <p className="brand-tag">Solana long-tail newsroom</p>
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

      <section className="brief-hero">
        <div className="brief-copy">
          <p className="kicker">1-Minute Long-Tail Brief</p>
          <h1>LongTail Dispatch</h1>
          <p className="lede">
            Emerging Solana tokens, distilled into clear news cards with live
            CoinGecko pool metrics and Solana RPC concentration checks.
          </p>
          <div className="brief-cta">
            <button type="button" className="primary-btn" onClick={copyDeskBrief}>
              {briefCopied ? "Brief copied" : "Copy desk brief"}
            </button>
            <a className="ghost-btn" href="#feed">
              Open the wire
            </a>
          </div>
        </div>

        <div className="brief-stage">
          <AnchorMascot className="mascot float-in" />
          <div className="brief-board">
            <p className="board-label">Pip&apos;s top three right now</p>
            {loading && !briefTokens.length ? (
              <p className="board-empty">Gathering live deskside signals…</p>
            ) : briefTokens.length ? (
              <ol>
                {briefTokens.map((token, index) => (
                  <li key={token.mint}>
                    <button type="button" onClick={() => setSelected(token)}>
                      <span className="rank">{index + 1}</span>
                      <span className="brief-token">
                        <strong>${token.symbol}</strong>
                        <em>
                          1h {formatPct(token.change1h)} · vol{" "}
                          {formatUsd(token.volume24h, true)}
                        </em>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="board-empty">No long-tail leaders yet.</p>
            )}
          </div>
        </div>
      </section>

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
