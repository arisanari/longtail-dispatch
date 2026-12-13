export type SignalKind =
  | "high_momentum"
  | "strong_buy_flow"
  | "thin_liquidity"
  | "fresh_launch"
  | "volume_spike"
  | "sell_pressure";

export type SignalBadge = {
  id: SignalKind;
  label: string;
  tone: "bull" | "warn" | "info" | "risk";
};

export type LongTailToken = {
  id: string;
  poolAddress: string;
  name: string;
  symbol: string;
  mint: string;
  imageUrl: string | null;
  priceUsd: number;
  change1h: number;
  change24h: number;
  volume24h: number;
  liquidityUsd: number;
  buys24h: number;
  sells24h: number;
  poolCreatedAt: string;
  poolAgeHours: number;
  dex: string;
  dexId: string;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  geckoTerminalUrl: string;
  solscanUrl: string;
  jupiterUrl: string;
  signals: SignalBadge[];
  momentumScore: number;
};

export type OhlcvCandle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type SolanaTokenOnchain = {
  mint: string;
  totalSupply: number;
  decimals: number;
  top10HolderPct: number;
  top10Amount: number;
  largestAccounts: Array<{
    address: string;
    uiAmount: number;
    pct: number;
  }>;
  rpcUrl: string;
};

export type FeedResponse = {
  source: "pro" | "demo" | "public";
  cached: boolean;
  fetchedAt: string;
  tokens: LongTailToken[];
};
