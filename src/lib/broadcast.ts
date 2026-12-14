import type { LongTailToken } from "./types";
import { formatAge, formatPct, formatUsd } from "./format";

export type AnchorExpression = "reporting" | "excited" | "alert";

export const ANCHOR = {
  name: "Mina",
  title: "24/7 Solana Long-Tail Chaos Desk",
  handle: "@mina.longtail",
} as const;

/** Bust browser cache after casual-hoodie sprite swap. */
export const MINA_SPRITE_CACHE = "v=casual-hoodie-1";

function spriteUrl(path: string): string {
  return `${path}?${MINA_SPRITE_CACHE}`;
}

export const EXPRESSION_SRC: Record<AnchorExpression, string> = {
  reporting: spriteUrl("/anchor/reporting.png"),
  excited: spriteUrl("/anchor/excited.png"),
  alert: spriteUrl("/anchor/alert.png"),
};

/** Transparent PNG cutouts — pixel-aligned blink + lip-sync set. */
export const MINA_SPRITES = {
  reporting: {
    open: spriteUrl("/anchor/reporting.png"),
    closed: spriteUrl("/anchor/reporting-closed.png"),
    blink: spriteUrl("/anchor/reporting-blink.png"),
  },
  excited: {
    open: spriteUrl("/anchor/excited.png"),
    closed: spriteUrl("/anchor/excited-closed.png"),
    blink: spriteUrl("/anchor/excited-blink.png"),
  },
  alert: {
    open: spriteUrl("/anchor/alert-open.png"),
    closed: spriteUrl("/anchor/alert.png"),
    blink: spriteUrl("/anchor/alert-blink.png"),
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

export type MoveDirection = "up" | "down" | "flat";

/** Direction helpers — never produce "up -" or "down +". */
export function moveDirection(change: number): MoveDirection {
  if (!Number.isFinite(change) || Math.abs(change) < 0.5) return "flat";
  return change > 0 ? "up" : "down";
}

export function formatSignedMove(change: number): string {
  const dir = moveDirection(change);
  if (dir === "flat") return `flat at ${Math.abs(change).toFixed(1)}%`;
  if (dir === "up") return `up ${formatPct(change)}`;
  return `down ${Math.abs(change).toFixed(1)}%`;
}

export function pickExpression(
  token: LongTailToken,
  top10HolderPct?: number | null,
): AnchorExpression {
  const hasThin = token.signals.some((s) => s.id === "thin_liquidity");
  const hasSell = token.signals.some((s) => s.id === "sell_pressure");
  const dir1h = moveDirection(token.change1h);
  const sharpDrop = token.change1h <= -10 || token.change24h <= -25;
  const concentrated =
    typeof top10HolderPct === "number" && top10HolderPct >= 60;

  // Negative 1h never gets the hype face — even after a big 24h day.
  if (hasThin || hasSell || sharpDrop || concentrated || dir1h === "down") {
    return "alert";
  }

  const hasMomentum = token.signals.some((s) => s.id === "high_momentum");
  const pumping = token.change1h >= 12 || token.change24h >= 40;
  if (dir1h === "up" && (hasMomentum || pumping || token.change1h >= 8)) {
    return "excited";
  }

  return "reporting";
}

function coolingNote(token: LongTailToken): string {
  if (moveDirection(token.change1h) === "down" && token.change24h >= 40) {
    return ` Cooling off after a ${formatPct(token.change24h)} day.`;
  }
  return "";
}

/** Punchy VTuber streamer commentary — every number is live CoinGecko/Solana data. */
export function buildStreamerReaction(
  token: LongTailToken,
  top10HolderPct?: number | null,
): string {
  const expression = pickExpression(token, top10HolderPct);
  const dir1h = moveDirection(token.change1h);
  const move1h = formatSignedMove(token.change1h);
  const totalTx = token.buys24h + token.sells24h;
  const buyShare =
    totalTx > 0 ? Math.round((token.buys24h / totalTx) * 100) : 50;
  const cool = coolingNote(token);

  if (
    typeof top10HolderPct === "number" &&
    top10HolderPct >= 60 &&
    expression === "alert"
  ) {
    return `Wait, I just checked Solana RPC and the top 10 wallets hold ${top10HolderPct.toFixed(1)}% of $${token.symbol} supply… yeah chat, keep your eyes open on this one! Price is ${formatUsd(token.priceUsd)}, 1h ${move1h}, liquidity ${formatUsd(token.liquidityUsd, true)}.${cool}`;
  }

  if (expression === "excited" && dir1h === "up") {
    return `WHOA chat, look at $${token.symbol} — ${move1h} in one hour with ${token.buys24h.toLocaleString("en-US")} buys! Volume already hit ${formatUsd(token.volume24h, true)} on ${token.dex}, 24h ${formatPct(token.change24h)}, liquidity ${formatUsd(token.liquidityUsd, true)}. Buy flow sits around ${buyShare}% — this long-tail is LOUD.`;
  }

  if (expression === "alert" || dir1h === "down") {
    if (token.liquidityUsd > 0 && token.liquidityUsd < 25_000) {
      return `Hold on chat, don't FOMO blindly into $${token.symbol} — liquidity is only ${formatUsd(token.liquidityUsd, true)} against ${formatUsd(token.volume24h, true)} volume. One big sell and this chart drops fast! 1h ${move1h}, buys ${token.buys24h} / sells ${token.sells24h}.${cool}`;
    }
    if (dir1h === "down") {
      const dumpLine =
        token.change1h <= -8
          ? `it's dumping, ${move1h} in one hour`
          : `it's ${move1h} in one hour`;
      return `Okay chat, slow down on $${token.symbol} — ${dumpLine}. 24h ${formatPct(token.change24h)}, tape is ${token.buys24h} buys vs ${token.sells24h} sells on ${token.dex}. Liquidity ${formatUsd(token.liquidityUsd, true)} — stay sharp.${cool}`;
    }
    return `Okay chat, slow down on $${token.symbol}. 1h is ${move1h}, 24h ${formatPct(token.change24h)}, and the tape is ${token.buys24h} buys vs ${token.sells24h} sells on ${token.dex}. Liquidity ${formatUsd(token.liquidityUsd, true)} — stay sharp.${cool}`;
  }

  if (dir1h === "flat") {
    return `Alright chat, $${token.symbol} (${token.name}) is holding — 1h ${move1h} at ${formatUsd(token.priceUsd)}. 24h ${formatPct(token.change24h)}, vol ${formatUsd(token.volume24h, true)}, liq ${formatUsd(token.liquidityUsd, true)}. Pool age ${formatAge(token.poolAgeHours)} on ${token.dex} — ${buyShare}% buy flow. Let's keep watching.`;
  }

  return `Alright chat, $${token.symbol} (${token.name}) is on the desk at ${formatUsd(token.priceUsd)}. 1h ${move1h}, 24h ${formatPct(token.change24h)}, vol ${formatUsd(token.volume24h, true)}, liq ${formatUsd(token.liquidityUsd, true)}. Pool age ${formatAge(token.poolAgeHours)} on ${token.dex} — ${buyShare}% buy flow. Let's keep watching.`;
}

export function buildClipSummary(
  token: LongTailToken,
  top10HolderPct?: number | null,
): string {
  return [
    `[LIVE] Mina's Solana Long-Tail Clip — $${token.symbol}`,
    buildStreamerReaction(token, top10HolderPct),
    `Price ${formatUsd(token.priceUsd)} · 1h ${formatSignedMove(token.change1h)} · 24h ${formatPct(token.change24h)} · Vol ${formatUsd(token.volume24h, true)} · Liq ${formatUsd(token.liquidityUsd, true)}`,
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
