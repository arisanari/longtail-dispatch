import type { LongTailToken } from "./types";
import { formatAge, formatPct, formatUsd } from "./format";

export type AnchorExpression = "reporting" | "excited" | "alert";

export const ANCHOR = {
  name: "Mina",
  title: "LongTail News Anchor",
  handle: "@mina.longtail",
} as const;

export const EXPRESSION_SRC: Record<AnchorExpression, string> = {
  reporting: "/anchor/reporting.jpg",
  excited: "/anchor/excited.jpg",
  alert: "/anchor/alert.jpg",
};

export function pickExpression(token: LongTailToken): AnchorExpression {
  const hasThin = token.signals.some((s) => s.id === "thin_liquidity");
  const hasSell = token.signals.some((s) => s.id === "sell_pressure");
  const sharpDrop = token.change1h <= -10 || token.change24h <= -25;
  if (hasThin || hasSell || sharpDrop) return "alert";

  const hasMomentum = token.signals.some((s) => s.id === "high_momentum");
  const pumping = token.change1h >= 12 || token.change24h >= 40;
  if (hasMomentum || pumping) return "excited";

  return "reporting";
}

export function buildBulletinScript(token: LongTailToken, index: number): string {
  const expression = pickExpression(token);
  const totalTx = token.buys24h + token.sells24h;
  const buyShare =
    totalTx > 0 ? Math.round((token.buys24h / totalTx) * 100) : 50;
  const riskNote = token.signals
    .filter((s) => s.tone === "warn" || s.tone === "risk")
    .map((s) => s.label)
    .join(", ");
  const bullNote = token.signals
    .filter((s) => s.tone === "bull" || s.tone === "info")
    .map((s) => s.label)
    .slice(0, 2)
    .join(" and ");

  const opener =
    expression === "excited"
      ? `Breaking on the Solana long-tail desk — $${token.symbol} is surging!`
      : expression === "alert"
        ? `Heads up from the long-tail desk — $${token.symbol} needs a careful look.`
        : `Coming up next on LongTail Dispatch — $${token.symbol}.`;

  const body = `${token.name} is printing at ${formatUsd(token.priceUsd)}, with a one-hour move of ${formatPct(token.change1h)} and twenty-four hour change of ${formatPct(token.change24h)}. Volume sits at ${formatUsd(token.volume24h, true)} against ${formatUsd(token.liquidityUsd, true)} in liquidity, and the tape shows ${token.buys24h} buys versus ${token.sells24h} sells — about ${buyShare}% buy flow. This ${token.dex} pool is ${formatAge(token.poolAgeHours)} old.`;

  const closer =
    expression === "alert"
      ? riskNote
        ? `Risk note: ${riskNote}. Stay sharp out there.`
        : `Liquidity is thin enough that slips can bite — trade carefully.`
      : bullNote
        ? `Desk signals lighting up: ${bullNote}.`
        : `That's the read from Mina on the Solana long-tail wire.`;

  return `Headline ${index + 1}. ${opener} ${body} ${closer}`;
}

export function buildTickerText(tokens: LongTailToken[]): string {
  if (!tokens.length) return "Waiting on live CoinGecko Solana long-tail movers…";
  return tokens
    .slice(0, 12)
    .map(
      (t) =>
        `$${t.symbol} ${formatPct(t.change1h)} · vol ${formatUsd(t.volume24h, true)} · liq ${formatUsd(t.liquidityUsd, true)}`,
    )
    .join("   ◆   ");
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
