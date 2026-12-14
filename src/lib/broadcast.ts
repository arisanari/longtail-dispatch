import type { LongTailToken } from "./types";
import { formatPct, formatUsd } from "./format";
import { formatSignedMove, moveDirection } from "./moves";
import { buildMinaLine } from "./persona";
import { scoreRisk } from "./risk";

export type AnchorExpression = "reporting" | "excited" | "alert";
export type { MoveDirection } from "./moves";
export { formatSignedMove, moveDirection } from "./moves";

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

export function pickExpression(
  token: LongTailToken,
  top10HolderPct?: number | null,
): AnchorExpression {
  const risk = scoreRisk(token, top10HolderPct);
  const dir1h = moveDirection(token.change1h);

  if (risk.level === "danger" || dir1h === "down") return "alert";
  if (dir1h === "up" && (token.change1h >= 8 || token.change24h >= 40)) {
    return "excited";
  }
  return "reporting";
}

/** Persona-forward streamer line (risk cite + direction-aware). */
export function buildStreamerReaction(
  token: LongTailToken,
  top10HolderPct?: number | null,
): string {
  return buildMinaLine({ token, top10HolderPct, kind: "cover" }).text;
}

export function buildClipSummary(
  token: LongTailToken,
  top10HolderPct?: number | null,
): string {
  const risk = scoreRisk(token, top10HolderPct);
  return [
    `[LIVE] Mina's Solana Long-Tail Clip — $${token.symbol}`,
    buildStreamerReaction(token, top10HolderPct),
    `Risk ${risk.label}: ${risk.cite}`,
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
