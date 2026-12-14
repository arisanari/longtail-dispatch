import type { LongTailToken } from "./types";
import { formatAge, formatUsd } from "./format";

/**
 * Transparent LongTail risk heuristic (NOT financial advice).
 *
 * Design intent for the Analytics track:
 * - Most Solana long-tail trending / fresh pools should land CAUTION or DANGER.
 * - SAFE-ish is rare and requires positive evidence (liquidity, age, calm tape).
 * - High volume/liquidity is a RED FLAG (thin book vs flow / wash risk), never a safety cite.
 *
 * Risk points (higher = riskier):
 * | Factor                              | Points |
 * |-------------------------------------|--------|
 * | Top-10 holders ≥ 70%                | +40    |
 * | Top-10 holders ≥ 55%                | +28    |
 * | Top-10 holders ≥ 40%                | +14    |
 * | Liquidity < $8k                     | +36    |
 * | Liquidity < $25k                    | +24    |
 * | Liquidity < $100k                   | +14    |
 * | Vol/liq ≥ 30×                       | +28    |
 * | Vol/liq ≥ 10×                       | +16    |
 * | Pool age < 6h                       | +26    |
 * | Pool age < 24h                      | +18    |
 * | Pool age < 72h (3d)                 | +10    |
 * | 24h change ≥ +500%                  | +22    |
 * | 24h change ≤ −50%                   | +18    |
 * | 1h change ≥ +80% or ≤ −20%          | +12    |
 * | Sell share ≥ 58% (tape ≥ 40 tx)     | +14    |
 *
 * Soft positive discounts (cannot wipe a stacked risk profile):
 * | Liquidity ≥ $100k                   | −8     |
 * | Pool age ≥ 7d                       | −6     |
 * | Top-10 holders < 25% (when known)   | −8     |
 * | |24h| < 40% and |1h| < 15%         | −4     |
 *
 * Verdict thresholds (long-tail trending skews CAUTION/DANGER):
 *   score ≥ 42 → DANGER
 *   score ≥ 14 → CAUTION
 *   else       → SAFE-ish only if the positive-evidence gate also passes
 *
 * SAFE-ish gate (all required):
 *   - liquidity ≥ $150k
 *   - pool age ≥ 7d (168h)
 *   - |24h| < 80% and |1h| < 25%
 *   - vol/liq < 8×
 *   - if top-10 known: top-10 < 35%
 *
 * Reasons:
 *   - SAFE-ish → positive facts only (liq / age / holders / calm tape)
 *   - CAUTION / DANGER → negative drivers that scored points
 *
 * Note on top-10: Solana `getTokenLargestAccounts` includes the pool vault /
 * LP token account when it is among the largest holders. We do not currently
 * exclude the vault automatically (mint-only RPC); treat concentration as an
 * upper-bound heuristic and label it as such when citing.
 */

export type RiskLevel = "safe" | "caution" | "danger";

export type RiskReason = {
  id: string;
  label: string;
  points: number;
  polarity: "risk" | "safe";
};

export type RiskVerdict = {
  level: RiskLevel;
  label: string;
  score: number;
  reasons: RiskReason[];
  cite: string;
  disclaimer: string;
  hasConcentration: boolean;
};

const DISCLAIMER =
  "Heuristic only — not financial advice. Live CoinGecko + Solana RPC inputs.";

function buySellShare(token: LongTailToken): {
  buyShare: number;
  sellShare: number;
  total: number;
} {
  const total = token.buys24h + token.sells24h;
  if (total <= 0) return { buyShare: 0.5, sellShare: 0.5, total: 0 };
  return {
    buyShare: token.buys24h / total,
    sellShare: token.sells24h / total,
    total,
  };
}

function pushRisk(
  reasons: RiskReason[],
  score: { value: number },
  id: string,
  label: string,
  points: number,
) {
  reasons.push({ id, label, points, polarity: "risk" });
  score.value += points;
}

export function scoreRisk(
  token: LongTailToken,
  top10HolderPct?: number | null,
): RiskVerdict {
  const riskReasons: RiskReason[] = [];
  const score = { value: 0 };
  const hasConcentration =
    typeof top10HolderPct === "number" && Number.isFinite(top10HolderPct);
  const volLiq =
    token.liquidityUsd > 0 ? token.volume24h / token.liquidityUsd : 0;

  if (hasConcentration) {
    const pct = top10HolderPct as number;
    if (pct >= 70) {
      pushRisk(
        riskReasons,
        score,
        "holders70",
        `Top-10 hold ${pct.toFixed(1)}% (incl. possible LP vault)`,
        40,
      );
    } else if (pct >= 55) {
      pushRisk(
        riskReasons,
        score,
        "holders55",
        `Top-10 hold ${pct.toFixed(1)}% (incl. possible LP vault)`,
        28,
      );
    } else if (pct >= 40) {
      pushRisk(
        riskReasons,
        score,
        "holders40",
        `Top-10 hold ${pct.toFixed(1)}% (incl. possible LP vault)`,
        14,
      );
    }
  }

  if (token.liquidityUsd > 0 && token.liquidityUsd < 8_000) {
    pushRisk(
      riskReasons,
      score,
      "liq8k",
      `Liquidity ${formatUsd(token.liquidityUsd, true)}`,
      36,
    );
  } else if (token.liquidityUsd > 0 && token.liquidityUsd < 25_000) {
    pushRisk(
      riskReasons,
      score,
      "liq25k",
      `Liquidity ${formatUsd(token.liquidityUsd, true)}`,
      24,
    );
  } else if (token.liquidityUsd > 0 && token.liquidityUsd < 100_000) {
    pushRisk(
      riskReasons,
      score,
      "liq100k",
      `Liquidity ${formatUsd(token.liquidityUsd, true)}`,
      14,
    );
  }

  // High vol/liq is risk — never a safety cite.
  if (volLiq >= 30) {
    pushRisk(
      riskReasons,
      score,
      "vl30",
      `Vol/liq ${volLiq.toFixed(1)}× (thin vs flow)`,
      28,
    );
  } else if (volLiq >= 10) {
    pushRisk(
      riskReasons,
      score,
      "vl10",
      `Vol/liq ${volLiq.toFixed(1)}× (thin vs flow)`,
      16,
    );
  }

  if (token.poolAgeHours < 6) {
    pushRisk(
      riskReasons,
      score,
      "age6",
      `Pool ${formatAge(token.poolAgeHours)} old`,
      26,
    );
  } else if (token.poolAgeHours < 24) {
    pushRisk(
      riskReasons,
      score,
      "age24",
      `Pool ${formatAge(token.poolAgeHours)} old`,
      18,
    );
  } else if (token.poolAgeHours < 72) {
    pushRisk(
      riskReasons,
      score,
      "age72",
      `Pool ${formatAge(token.poolAgeHours)} old`,
      10,
    );
  }

  if (token.change24h >= 500) {
    pushRisk(
      riskReasons,
      score,
      "pump24h",
      `24h ${token.change24h.toFixed(0)}% (extreme)`,
      22,
    );
  } else if (token.change24h <= -50) {
    pushRisk(
      riskReasons,
      score,
      "dump24h",
      `24h ${token.change24h.toFixed(1)}%`,
      18,
    );
  }

  if (token.change1h >= 80 || token.change1h <= -20) {
    pushRisk(
      riskReasons,
      score,
      "move1h",
      `1h ${token.change1h.toFixed(1)}%`,
      12,
    );
  }

  const { sellShare, total } = buySellShare(token);
  if (total >= 40 && sellShare >= 0.58) {
    pushRisk(
      riskReasons,
      score,
      "sells",
      `Sells ${Math.round(sellShare * 100)}% of tape`,
      14,
    );
  }

  // Soft discounts — cannot wipe a stacked risk profile.
  let discount = 0;
  if (token.liquidityUsd >= 100_000) discount += 8;
  if (token.poolAgeHours >= 24 * 7) discount += 6;
  if (hasConcentration && (top10HolderPct as number) < 25) discount += 8;
  if (Math.abs(token.change24h) < 40 && Math.abs(token.change1h) < 15) {
    discount += 4;
  }
  score.value = Math.max(0, score.value - discount);

  riskReasons.sort((a, b) => b.points - a.points);

  let level: RiskLevel = "safe";
  if (score.value >= 42) level = "danger";
  else if (score.value >= 14) level = "caution";

  // SAFE-ish requires positive evidence, not merely "low score".
  const calmMoves =
    Math.abs(token.change24h) < 80 && Math.abs(token.change1h) < 25;
  const safeGate =
    token.liquidityUsd >= 150_000 &&
    token.poolAgeHours >= 24 * 7 &&
    calmMoves &&
    volLiq < 8 &&
    (!hasConcentration || (top10HolderPct as number) < 35);

  if (level === "safe" && !safeGate) {
    level = "caution";
    if (!riskReasons.length) {
      // Prefer a concrete, speakable miss over jargon like "evidence gate".
      let gateLabel = "Not enough positive evidence yet";
      if (token.liquidityUsd < 150_000) {
        gateLabel = `Liquidity only ${formatUsd(token.liquidityUsd, true)}`;
      } else if (token.poolAgeHours < 24 * 7) {
        gateLabel = `Pool only ${formatAge(token.poolAgeHours)} old`;
      } else if (!calmMoves) {
        gateLabel =
          Math.abs(token.change24h) >= 80
            ? `24h ${token.change24h.toFixed(0)}% still hot`
            : `1h ${token.change1h.toFixed(1)}% still hot`;
      } else if (volLiq >= 8) {
        gateLabel = `Vol/liq ${volLiq.toFixed(1)}× still elevated`;
      } else if (hasConcentration && (top10HolderPct as number) >= 35) {
        gateLabel = `Top-10 hold ${(top10HolderPct as number).toFixed(1)}%`;
      }
      riskReasons.push({
        id: "gate",
        label: gateLabel,
        points: 8,
        polarity: "risk",
      });
    }
  }

  const label =
    level === "danger" ? "DANGER" : level === "caution" ? "CAUTION" : "SAFE-ish";

  const positive: RiskReason[] = [];
  if (token.liquidityUsd >= 150_000) {
    positive.push({
      id: "pos-liq",
      label: `Liquidity ${formatUsd(token.liquidityUsd, true)}`,
      points: 0,
      polarity: "safe",
    });
  }
  if (token.poolAgeHours >= 24 * 7) {
    positive.push({
      id: "pos-age",
      label: `Pool ${formatAge(token.poolAgeHours)} old`,
      points: 0,
      polarity: "safe",
    });
  }
  if (hasConcentration && (top10HolderPct as number) < 35) {
    positive.push({
      id: "pos-hold",
      label: `Top-10 hold ${(top10HolderPct as number).toFixed(1)}%`,
      points: 0,
      polarity: "safe",
    });
  }
  if (calmMoves && volLiq < 8) {
    positive.push({
      id: "pos-calm",
      label: "Moves + vol/liq look moderate",
      points: 0,
      polarity: "safe",
    });
  }

  const reasons =
    level === "safe"
      ? positive.slice(0, 3)
      : riskReasons.slice(0, 3);

  const cite =
    reasons.length > 0
      ? reasons.map((r) => r.label).join(" · ")
      : level === "safe"
        ? "Positive evidence gate cleared"
        : "Elevated long-tail risk flags";

  return {
    level,
    label,
    score: score.value,
    reasons,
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
