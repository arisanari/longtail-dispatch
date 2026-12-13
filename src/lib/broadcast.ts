import type { LongTailToken } from "./types";
import { formatAge, formatPct, formatUsd } from "./format";

export type AnchorExpression = "reporting" | "excited" | "alert";

export const ANCHOR = {
  name: "Mina",
  title: "24/7 Solana Long-Tail Chaos Desk",
  handle: "@mina.longtail",
} as const;

export const EXPRESSION_SRC: Record<AnchorExpression, string> = {
  reporting: "/anchor/reporting.jpg",
  excited: "/anchor/excited.jpg",
  alert: "/anchor/alert.jpg",
};

/** Full pixel-aligned sprite set for Live2D-style blink + lip-sync. */
export const MINA_SPRITES = {
  reporting: {
    open: "/anchor/reporting.jpg",
    closed: "/anchor/reporting-closed.jpg",
    blink: "/anchor/reporting-blink.jpg",
  },
  excited: {
    open: "/anchor/excited.jpg",
    closed: "/anchor/excited-closed.jpg",
    blink: "/anchor/excited-blink.jpg",
  },
  alert: {
    open: "/anchor/alert-open.jpg",
    closed: "/anchor/alert.jpg",
    blink: "/anchor/alert-blink.jpg",
  },
} as const;

export const ALL_MINA_SPRITE_URLS = [
  MINA_SPRITES.reporting.open,
  MINA_SPRITES.reporting.closed,
  MINA_SPRITES.reporting.blink,
  MINA_SPRITES.excited.open,
  MINA_SPRITES.excited.closed,
  MINA_SPRITES.excited.blink,
  MINA_SPRITES.alert.open,
  MINA_SPRITES.alert.closed,
  MINA_SPRITES.alert.blink,
] as const;

export function pickExpression(
  token: LongTailToken,
  top10HolderPct?: number | null,
): AnchorExpression {
  const hasThin = token.signals.some((s) => s.id === "thin_liquidity");
  const hasSell = token.signals.some((s) => s.id === "sell_pressure");
  const sharpDrop = token.change1h <= -10 || token.change24h <= -25;
  const concentrated = typeof top10HolderPct === "number" && top10HolderPct >= 60;
  if (hasThin || hasSell || sharpDrop || concentrated) return "alert";

  const hasMomentum = token.signals.some((s) => s.id === "high_momentum");
  const pumping = token.change1h >= 12 || token.change24h >= 40;
  if (hasMomentum || pumping) return "excited";

  return "reporting";
}

/** Punchy VTuber streamer commentary — every number is live CoinGecko/Solana data. */
export function buildStreamerReaction(
  token: LongTailToken,
  top10HolderPct?: number | null,
): string {
  const expression = pickExpression(token, top10HolderPct);
  const totalTx = token.buys24h + token.sells24h;
  const buyShare =
    totalTx > 0 ? Math.round((token.buys24h / totalTx) * 100) : 50;

  if (
    typeof top10HolderPct === "number" &&
    top10HolderPct >= 60 &&
    expression === "alert"
  ) {
    return `Wait, I just checked Solana RPC and the top 10 wallets hold ${top10HolderPct.toFixed(1)}% of $${token.symbol} supply… yeah chat, keep your eyes open on this one! Price is ${formatUsd(token.priceUsd)}, 1h ${formatPct(token.change1h)}, liquidity ${formatUsd(token.liquidityUsd, true)}.`;
  }

  if (expression === "excited") {
    return `WHOA chat, look at $${token.symbol} — up ${formatPct(token.change1h)} in one hour with ${token.buys24h.toLocaleString("en-US")} buys! Volume already hit ${formatUsd(token.volume24h, true)} on ${token.dex}, 24h ${formatPct(token.change24h)}, liquidity ${formatUsd(token.liquidityUsd, true)}. Buy flow sits around ${buyShare}% — this long-tail is LOUD.`;
  }

  if (expression === "alert") {
    if (token.liquidityUsd > 0 && token.liquidityUsd < 25_000) {
      return `Hold on chat, don't FOMO blindly into $${token.symbol} — liquidity is only ${formatUsd(token.liquidityUsd, true)} against ${formatUsd(token.volume24h, true)} volume. One big sell and this chart drops fast! 1h ${formatPct(token.change1h)}, buys ${token.buys24h} / sells ${token.sells24h}.`;
    }
    return `Okay chat, slow down on $${token.symbol}. 1h is ${formatPct(token.change1h)}, 24h ${formatPct(token.change24h)}, and the tape is ${token.buys24h} buys vs ${token.sells24h} sells on ${token.dex}. Liquidity ${formatUsd(token.liquidityUsd, true)} — stay sharp.`;
  }

  return `Alright chat, $${token.symbol} (${token.name}) is on the desk at ${formatUsd(token.priceUsd)}. 1h ${formatPct(token.change1h)}, 24h ${formatPct(token.change24h)}, vol ${formatUsd(token.volume24h, true)}, liq ${formatUsd(token.liquidityUsd, true)}. Pool age ${formatAge(token.poolAgeHours)} on ${token.dex} — ${buyShare}% buy flow. Let's keep watching.`;
}

export function buildClipSummary(
  token: LongTailToken,
  top10HolderPct?: number | null,
): string {
  return [
    `[LIVE] Mina's Solana Long-Tail Clip — $${token.symbol}`,
    buildStreamerReaction(token, top10HolderPct),
    `Price ${formatUsd(token.priceUsd)} · 1h ${formatPct(token.change1h)} · 24h ${formatPct(token.change24h)} · Vol ${formatUsd(token.volume24h, true)} · Liq ${formatUsd(token.liquidityUsd, true)}`,
    top10HolderPct != null
      ? `Solana RPC Top-10 holders: ${top10HolderPct.toFixed(1)}%`
      : null,
    "Powered by CoinGecko API · Not financial advice",
  ]
    .filter(Boolean)
    .join("\n");
}

export function pickEnglishFemaleVoice(
  voices: SpeechSynthesisVoice[],
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const preferred = voices.find(
    (v) =>
      /en(-|_)?(US|GB|AU|IN)?/i.test(v.lang) &&
      /(female|samantha|victoria|karen|moira|tessa|fiona|zira|google us english|microsoft jenny|aria|emma|sara)/i.test(
        v.name,
      ),
  );
  if (preferred) return preferred;
  const english = voices.find((v) => v.lang.toLowerCase().startsWith("en"));
  return english || voices[0] || null;
}
