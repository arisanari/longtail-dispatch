import { isBluechipToken } from "./bluechips";
import { num, poolAgeHours } from "./format";
import { deriveSignals, momentumScore } from "./signals";
import type { FeedResponse, LongTailToken, OhlcvCandle } from "./types";
import { withCache } from "./cache";

const CACHE_TTL_MS = 60_000;

type ApiSource = "pro" | "demo" | "public";

type GeckoPool = {
  id: string;
  type: string;
  attributes: {
    address: string;
    name: string;
    pool_created_at: string;
    base_token_price_usd: string | null;
    fdv_usd: string | null;
    market_cap_usd: string | null;
    price_change_percentage?: Record<string, string>;
    transactions?: Record<
      string,
      { buys?: number; sells?: number; buyers?: number; sellers?: number }
    >;
    volume_usd?: Record<string, string>;
    reserve_in_usd?: string;
  };
  relationships?: {
    base_token?: { data?: { id?: string } };
    quote_token?: { data?: { id?: string } };
    dex?: { data?: { id?: string } };
  };
};

type GeckoIncluded = {
  id: string;
  type: string;
  attributes?: {
    address?: string;
    name?: string;
    symbol?: string;
    image_url?: string | null;
  };
};

type GeckoListResponse = {
  data: GeckoPool[];
  included?: GeckoIncluded[];
};

function resolveEndpoint(): {
  source: ApiSource;
  baseUrl: string;
  headers: HeadersInit;
} {
  const key = process.env.COINGECKO_API_KEY?.trim();
  const tier = (process.env.COINGECKO_API_TIER || "pro").toLowerCase();

  if (key) {
    if (tier === "demo") {
      return {
        source: "demo",
        baseUrl: "https://api.coingecko.com/api/v3/onchain",
        headers: { "x-cg-demo-api-key": key },
      };
    }
    return {
      source: "pro",
      baseUrl: "https://pro-api.coingecko.com/api/v3/onchain",
      headers: { "x-cg-pro-api-key": key },
    };
  }

  return {
    source: "public",
    baseUrl: "https://api.geckoterminal.com/api/v2",
    headers: { Accept: "application/json" },
  };
}

async function geckoFetch<T>(path: string, query = ""): Promise<{
  source: ApiSource;
  json: T;
}> {
  const { source, baseUrl, headers } = resolveEndpoint();
  const url = `${baseUrl}${path}${query ? `?${query}` : ""}`;
  const res = await fetch(url, {
    headers,
    next: { revalidate: 0 },
    cache: "no-store",
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `CoinGecko request failed (${res.status}) ${path}: ${body.slice(0, 240)}`,
    );
  }

  return { source, json: (await res.json()) as T };
}

function mapPools(payload: GeckoListResponse): LongTailToken[] {
  const included = new Map(
    (payload.included || []).map((item) => [item.id, item]),
  );

  const tokens: LongTailToken[] = [];

  for (const pool of payload.data || []) {
    const baseId = pool.relationships?.base_token?.data?.id;
    const quoteId = pool.relationships?.quote_token?.data?.id;
    const dexId = pool.relationships?.dex?.data?.id || "unknown";
    const base = baseId ? included.get(baseId) : undefined;
    const quote = quoteId ? included.get(quoteId) : undefined;
    const dex = included.get(dexId);

    const mint = base?.attributes?.address || "";
    const symbol = (base?.attributes?.symbol || "UNK")
      .replace(/^\$+/, "")
      .toUpperCase();
    const name = base?.attributes?.name || pool.attributes.name || symbol;

    if (!mint || isBluechipToken(mint, symbol)) continue;

    // Prefer the non-bluechip side if base is a stable/bluechip pair oddity
    const quoteMint = quote?.attributes?.address || "";
    const quoteSymbol = (quote?.attributes?.symbol || "").toUpperCase();
    if (isBluechipToken(mint, symbol) && !isBluechipToken(quoteMint, quoteSymbol)) {
      continue;
    }

    const change1h = num(pool.attributes.price_change_percentage?.h1);
    const change24h = num(pool.attributes.price_change_percentage?.h24);
    const volume24h = num(pool.attributes.volume_usd?.h24);
    const liquidityUsd = num(pool.attributes.reserve_in_usd);
    const buys24h = num(pool.attributes.transactions?.h24?.buys);
    const sells24h = num(pool.attributes.transactions?.h24?.sells);
    const ageHours = poolAgeHours(pool.attributes.pool_created_at);
    const priceUsd = num(pool.attributes.base_token_price_usd);

    const token: LongTailToken = {
      id: pool.id,
      poolAddress: pool.attributes.address,
      name,
      symbol,
      mint,
      imageUrl: base?.attributes?.image_url || null,
      priceUsd,
      change1h,
      change24h,
      volume24h,
      liquidityUsd,
      buys24h,
      sells24h,
      poolCreatedAt: pool.attributes.pool_created_at,
      poolAgeHours: ageHours,
      dex: dex?.attributes?.name || dexId,
      dexId,
      fdvUsd:
        pool.attributes.fdv_usd == null ? null : num(pool.attributes.fdv_usd),
      marketCapUsd:
        pool.attributes.market_cap_usd == null
          ? null
          : num(pool.attributes.market_cap_usd),
      geckoTerminalUrl: `https://www.geckoterminal.com/solana/pools/${pool.attributes.address}`,
      solscanUrl: `https://solscan.io/token/${mint}`,
      jupiterUrl: `https://jup.ag/swap/SOL-${mint}`,
      signals: deriveSignals({
        change1h,
        change24h,
        volume24h,
        liquidityUsd,
        buys24h,
        sells24h,
        poolAgeHours: ageHours,
      }),
      momentumScore: 0,
    };
    token.momentumScore = momentumScore(token);
    tokens.push(token);
  }

  // Deduplicate by mint, keep highest momentum pool
  const byMint = new Map<string, LongTailToken>();
  for (const token of tokens) {
    const existing = byMint.get(token.mint);
    if (!existing || token.momentumScore > existing.momentumScore) {
      byMint.set(token.mint, token);
    }
  }

  return [...byMint.values()];
}

async function fetchPoolFeed(
  kind: "trending" | "new",
): Promise<FeedResponse> {
  const path =
    kind === "trending"
      ? "/networks/solana/trending_pools"
      : "/networks/solana/new_pools";
  const query =
    kind === "trending"
      ? "duration=24h&include=base_token,quote_token,dex"
      : "include=base_token,quote_token,dex";

  const { data, cached } = await withCache(
    `pools:${kind}`,
    CACHE_TTL_MS,
    async () => {
      const { source, json } = await geckoFetch<GeckoListResponse>(path, query);
      return {
        source,
        tokens: mapPools(json),
        fetchedAt: new Date().toISOString(),
      };
    },
  );

  return {
    source: data.source,
    cached,
    fetchedAt: data.fetchedAt,
    tokens: data.tokens,
  };
}

export function getTrendingLongTail(): Promise<FeedResponse> {
  return fetchPoolFeed("trending");
}

export function getFreshPools(): Promise<FeedResponse> {
  return fetchPoolFeed("new");
}

export async function getPoolOhlcv(
  poolAddress: string,
  timeframe: "minute" | "hour" | "day" = "minute",
  aggregate = 15,
  limit = 96,
): Promise<{
  source: ApiSource;
  cached: boolean;
  candles: OhlcvCandle[];
}> {
  const safeAddress = encodeURIComponent(poolAddress);
  const path = `/networks/solana/pools/${safeAddress}/ohlcv/${timeframe}`;
  const query = `aggregate=${aggregate}&limit=${limit}&currency=usd`;

  const { data, cached } = await withCache(
    `ohlcv:${poolAddress}:${timeframe}:${aggregate}:${limit}`,
    CACHE_TTL_MS,
    async () => {
      const { source, json } = await geckoFetch<{
        data?: {
          attributes?: {
            ohlcv_list?: Array<[number, number, number, number, number, number]>;
          };
        };
      }>(path, query);

      const list = json.data?.attributes?.ohlcv_list || [];
      const candles: OhlcvCandle[] = list
        .map(([time, open, high, low, close, volume]) => ({
          time,
          open,
          high,
          low,
          close,
          volume,
        }))
        .sort((a, b) => a.time - b.time);

      return { source, candles };
    },
  );

  return { source: data.source, cached, candles: data.candles };
}

export function getApiSourceLabel(source: ApiSource): string {
  if (source === "pro") return "CoinGecko Pro Onchain API";
  if (source === "demo") return "CoinGecko Demo Onchain API";
  return "GeckoTerminal public Onchain API";
}
