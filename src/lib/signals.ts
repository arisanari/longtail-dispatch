import type { LongTailToken, SignalBadge } from "./types";

export function deriveSignals(input: {
  change1h: number;
  change24h: number;
  volume24h: number;
  liquidityUsd: number;
  buys24h: number;
  sells24h: number;
  poolAgeHours: number;
}): SignalBadge[] {
  const badges: SignalBadge[] = [];
  const totalTx = input.buys24h + input.sells24h;
  const buyRatio = totalTx > 0 ? input.buys24h / totalTx : 0.5;

  if (input.change1h >= 12 || input.change24h >= 40) {
    badges.push({
      id: "high_momentum",
      label: "High Momentum",
      tone: "bull",
    });
  }

  if (buyRatio >= 0.58 && input.buys24h >= 40) {
    badges.push({
      id: "strong_buy_flow",
      label: "Strong Buy Flow",
      tone: "bull",
    });
  }

  if (buyRatio <= 0.42 && input.sells24h >= 40) {
    badges.push({
      id: "sell_pressure",
      label: "Sell Pressure",
      tone: "risk",
    });
  }

  if (input.liquidityUsd > 0 && input.liquidityUsd < 25_000) {
    badges.push({
      id: "thin_liquidity",
      label: "Thin Liquidity Risk",
      tone: "warn",
    });
  }

  if (input.poolAgeHours <= 24) {
    badges.push({
      id: "fresh_launch",
      label: "Fresh Launch",
      tone: "info",
    });
  }

  if (
    input.liquidityUsd > 0 &&
    input.volume24h / input.liquidityUsd >= 4 &&
    input.volume24h >= 50_000
  ) {
    badges.push({
      id: "volume_spike",
      label: "Volume Spike",
      tone: "info",
    });
  }

  return badges;
}

export function momentumScore(token: Pick<
  LongTailToken,
  "change1h" | "change24h" | "volume24h" | "liquidityUsd" | "buys24h" | "sells24h"
>): number {
  const totalTx = token.buys24h + token.sells24h;
  const buyBias = totalTx > 0 ? (token.buys24h - token.sells24h) / totalTx : 0;
  const volLiq =
    token.liquidityUsd > 0 ? Math.min(token.volume24h / token.liquidityUsd, 20) : 0;
  return (
    token.change1h * 2.2 +
    token.change24h * 0.55 +
    Math.log10(Math.max(token.volume24h, 1)) * 8 +
    volLiq * 3 +
    buyBias * 18
  );
}
