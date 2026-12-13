/** Normalize ticker display so "$GOAT" never becomes "$$GOAT". */
export function formatSymbol(symbol: string): string {
  const cleaned = symbol.replace(/^\$+/, "").trim();
  return cleaned ? `$${cleaned}` : "$???";
}

export function num(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function formatUsd(value: number, compact = false): string {
  if (!Number.isFinite(value)) return "—";
  if (compact || Math.abs(value) >= 1000) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      notation: "compact",
      maximumFractionDigits: 2,
    }).format(value);
  }
  if (Math.abs(value) >= 1) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 4,
    }).format(value);
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumSignificantDigits: 4,
  }).format(value);
}

export function formatPct(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
}

export function formatAge(hours: number): string {
  if (!Number.isFinite(hours) || hours < 0) return "—";
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m`;
  if (hours < 48) return `${hours.toFixed(1)}h`;
  const days = hours / 24;
  if (days < 14) return `${days.toFixed(1)}d`;
  return `${Math.round(days)}d`;
}

export function formatCompact(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

export function poolAgeHours(iso: string): number {
  const created = Date.parse(iso);
  if (!Number.isFinite(created)) return Number.POSITIVE_INFINITY;
  return (Date.now() - created) / (1000 * 60 * 60);
}

export function buildBriefCopy(tokens: Array<{
  symbol: string;
  name: string;
  change1h: number;
  change24h: number;
  volume24h: number;
  liquidityUsd: number;
}>): string {
  const lines = tokens.slice(0, 3).map((t, i) => {
    return `${i + 1}. $${t.symbol} (${t.name}) — 1h ${formatPct(t.change1h)}, 24h ${formatPct(t.change24h)}, vol ${formatUsd(t.volume24h, true)}, liq ${formatUsd(t.liquidityUsd, true)}`;
  });
  return [
    "LongTail Dispatch — 1-Minute Solana Long-Tail Brief",
    `As of ${new Date().toISOString()}`,
    "",
    ...lines,
    "",
    "Live data via CoinGecko Onchain API · Not financial advice",
  ].join("\n");
}
