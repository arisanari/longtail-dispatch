import type { LongTailToken } from "./types";
import { formatAge, formatUsd } from "./format";

/**
 * Transparent LongTail risk heuristic (NOT financial advice).
 *
 * Scoring table (points accumulate; higher = riskier):
 * | Factor                         | Points |
 * |--------------------------------|--------|
 * | Top-10 holders ≥ 70%           | +40    |
 * | Top-10 holders ≥ 55%           | +25    |
 * | Top-10 holders ≥ 45%           | +12    |
 * | Liquidity < $8k                | +30    |
 * | Liquidity < $25k               | +18    |
 * | Volume/Liquidity ≥ 8×          | +15    |
 * | Volume/Liquidity ≥ 4×          | +8     |
 * | Pool age < 6h                  | +20    |
 * | Pool age < 24h                 | +10    |
 * | Sell share ≥ 58% (sells≥40)    | +15    |
 * | 1h change ≤ −15%               | +12    |
 * | 24h change ≤ −40%              | +10    |
 *
 * Verdict thresholds:
 *   score ≥ 55 → DANGER
 *   score ≥ 28 → CAUTION
 *   else       → SAFE-ish
 *
 * Top-10 concentration is optional (Solana RPC). When missing, scoring
 * still runs on CoinGecko pool metrics; the badge notes RPC is pending.
 */

export type RiskLevel = "safe" | "caution" | "danger";

export type RiskReason = {
  id: string;
  label: string;
  points: number;
};

export type RiskVerdict = {
  level: RiskLevel;
  label: string;
  score: number;
  reasons: RiskReason[];
  /** Short subtitle-friendly cite of top drivers */
  cite: string;
  disclaimer: string;
  hasConcentration: boolean;
};

const DISCLAIMER =
  "Heuristic only — not financial advice. Live CoinGecko + Solana RPC inputs.";

function buySellShare(token: LongTailToken): { buyShare: number; sellShare: number; total: number } {
  const total = token.buys24h + token.sells24h;
  if (total <= 0) return { buyShare: 0.5, sellShare: 0.5, total: 0 };
  return {
    buyShare: token.buys24h / total,
    sellShare: token.sells24h / total,
    total,
  };
}

export function scoreRisk(
  token: LongTailToken,
  top10HolderPct?: number | null,
): RiskVerdict {
  const reasons: RiskReason[] = [];
  let score = 0;
  const hasConcentration =
    typeof top10HolderPct === "number" && Number.isFinite(top10HolderPct);

  if (hasConcentration) {
    const pct = top10HolderPct as number;
    if (pct >= 70) {
      reasons.push({
        id: "holders70",
        label: `Top-10 hold ${pct.toFixed(1)}%`,
        points: 40,
      });
      score += 40;
    } else if (pct >= 55) {
      reasons.push({
        id: "holders55",
        label: `Top-10 hold ${pct.toFixed(1)}%`,
        points: 25,
      });
      score += 25;
    } else if (pct >= 45) {
      reasons.push({
        id: "holders45",
        label: `Top-10 hold ${pct.toFixed(1)}%`,
        points: 12,
      });
      score += 12;
    }
  }

  if (token.liquidityUsd > 0 && token.liquidityUsd < 8_000) {
    reasons.push({
      id: "liq8k",
      label: `Liquidity ${formatUsd(token.liquidityUsd, true)}`,
      points: 30,
    });
    score += 30;
  } else if (token.liquidityUsd > 0 && token.liquidityUsd < 25_000) {
    reasons.push({
      id: "liq25k",
      label: `Liquidity ${formatUsd(token.liquidityUsd, true)}`,
      points: 18,
    });
    score += 18;
  }

  const volLiq =
    token.liquidityUsd > 0 ? token.volume24h / token.liquidityUsd : 0;
  if (volLiq >= 8) {
    reasons.push({
      id: "vl8",
      label: `Vol/liq ${volLiq.toFixed(1)}×`,
      points: 15,
    });
    score += 15;
  } else if (volLiq >= 4) {
    reasons.push({
      id: "vl4",
      label: `Vol/liq ${volLiq.toFixed(1)}×`,
      points: 8,
    });
    score += 8;
  }

  if (token.poolAgeHours < 6) {
    reasons.push({
      id: "age6",
      label: `Pool ${formatAge(token.poolAgeHours)} old`,
      points: 20,
    });
    score += 20;
  } else if (token.poolAgeHours < 24) {
    reasons.push({
      id: "age24",
      label: `Pool ${formatAge(token.poolAgeHours)} old`,
      points: 10,
    });
    score += 10;
  }

  const { sellShare, total } = buySellShare(token);
  if (total >= 40 && sellShare >= 0.58) {
    reasons.push({
      id: "sells",
      label: `Sells ${Math.round(sellShare * 100)}% of tape`,
      points: 15,
    });
    score += 15;
  }

  if (token.change1h <= -15) {
    reasons.push({
      id: "drop1h",
      label: `1h ${token.change1h.toFixed(1)}%`,
      points: 12,
    });
    score += 12;
  }

  if (token.change24h <= -40) {
    reasons.push({
      id: "drop24h",
      label: `24h ${token.change24h.toFixed(1)}%`,
      points: 10,
    });
    score += 10;
  }

  reasons.sort((a, b) => b.points - a.points);
  const top = reasons.slice(0, 3);

  let level: RiskLevel = "safe";
  if (score >= 55) level = "danger";
  else if (score >= 28) level = "caution";

  const label =
    level === "danger" ? "DANGER" : level === "caution" ? "CAUTION" : "SAFE-ish";

  const cite =
    top.length > 0
      ? top.map((r) => r.label).join(" · ")
      : hasConcentration
        ? "No major red flags in the heuristic"
        : "Pool metrics look calm · RPC holders pending";

  return {
    level,
    label,
    score,
    reasons: top,
    cite,
    disclaimer: DISCLAIMER,
    hasConcentration,
  };
}

export function riskLevelClass(level: RiskLevel): string {
  if (level === "danger") return "risk-danger";
  if (level === "caution") return "risk-caution";
  return "risk-safe";
}
