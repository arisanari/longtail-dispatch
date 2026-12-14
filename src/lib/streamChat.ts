import type { LongTailToken } from "./types";
import { formatSignedMove, moveDirection } from "./broadcast";
import { formatAge, formatPct, formatUsd } from "./format";

export type ChatTone = "pump" | "warn" | "fresh" | "flow" | "neutral" | "mina" | "viewer";

export type StreamChatMessage = {
  id: string;
  kind: "chat" | "superchat";
  tone: ChatTone;
  user: string;
  text: string;
  tokenMint?: string;
  tokenSymbol?: string;
  amountLabel?: string;
  createdAt: number;
};

const VIEWER_NAMES = [
  "solfog",
  "pumpkitty",
  "rpc_raven",
  "gecko_gremlin",
  "jup_junkie",
  "longtail_luna",
  "whale_watch_99",
  "mintmoth",
  "dex_dove",
  "onchain_oreo",
  "slippage_sam",
  "candle_crab",
];

function pickName(seed: number): string {
  return VIEWER_NAMES[Math.abs(seed) % VIEWER_NAMES.length];
}

function hashSeed(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) h = (h * 31 + input.charCodeAt(i)) | 0;
  return h;
}

export function buildSuperChat(token: LongTailToken): StreamChatMessage | null {
  const thin = token.signals.some((s) => s.id === "thin_liquidity");
  const momentum = token.signals.some((s) => s.id === "high_momentum");
  const volumeSpike = token.signals.some((s) => s.id === "volume_spike");
  const drop = token.change1h <= -12 || token.change24h <= -30;

  if (momentum || (Math.abs(token.change1h) >= 20 && token.volume24h >= 80_000)) {
    const change = token.change1h;
    const flat = Math.abs(change) < 0.5;
    const rising = !flat && change > 0;
    const falling = !flat && change < 0;
    const moveVerb = flat
      ? "holding"
      : rising
        ? change >= 20
          ? "blasting"
          : "pumping"
        : change <= -12
          ? "dumping"
          : "bleeding";
    return {
      id: `sc-move-${token.mint}-${Math.round(change * 10)}`,
      kind: "superchat",
      tone: rising ? "pump" : falling ? "warn" : "neutral",
      user: pickName(hashSeed(token.mint + (rising ? "pump" : falling ? "dump" : "flat"))),
      amountLabel: rising ? "SUPER" : falling ? "ALERT" : "SUPER",
      text: `$${token.symbol} ${moveVerb} ${formatPct(change)} (1h) on ${formatUsd(token.volume24h, true)} volume — Mina cover this!!`,
      tokenMint: token.mint,
      tokenSymbol: token.symbol,
      createdAt: Date.now(),
    };
  }

  if (thin || drop) {
    return {
      id: `sc-warn-${token.mint}-${Math.round(token.liquidityUsd)}`,
      kind: "superchat",
      tone: "warn",
      user: pickName(hashSeed(token.mint + "warn")),
      amountLabel: "ALERT",
      text: drop
        ? `$${token.symbol} just printed ${formatPct(token.change1h)} in 1h… rug radar?? Liq ${formatUsd(token.liquidityUsd, true)}`
        : `$${token.symbol} thin liq ${formatUsd(token.liquidityUsd, true)} vs vol ${formatUsd(token.volume24h, true)} — careful chat`,
      tokenMint: token.mint,
      tokenSymbol: token.symbol,
      createdAt: Date.now(),
    };
  }

  if (volumeSpike) {
    return {
      id: `sc-vol-${token.mint}`,
      kind: "superchat",
      tone: "pump",
      user: pickName(hashSeed(token.mint + "vol")),
      amountLabel: "VOLUME",
      text: `Volume spike on $${token.symbol}: ${formatUsd(token.volume24h, true)} vs liq ${formatUsd(token.liquidityUsd, true)} on ${token.dex}`,
      tokenMint: token.mint,
      tokenSymbol: token.symbol,
      createdAt: Date.now(),
    };
  }

  return null;
}

export function buildRegularChat(token: LongTailToken, salt = 0): StreamChatMessage {
  const totalTx = token.buys24h + token.sells24h;
  const buyShare = totalTx > 0 ? Math.round((token.buys24h / totalTx) * 100) : 50;
  const seed = hashSeed(token.mint) + salt;
  const templates = [
    {
      tone: "flow" as const,
      text: `$${token.symbol} tape: ${token.buys24h} buys / ${token.sells24h} sells (~${buyShare}% buys). ${token.dex} vibes.`,
    },
    {
      tone: "fresh" as const,
      text: `Is $${token.symbol} still fresh? Pool age ${formatAge(token.poolAgeHours)} on ${token.dex}.`,
    },
    {
      tone: "neutral" as const,
      text: `$${token.symbol} @ ${formatUsd(token.priceUsd)} · 24h ${formatPct(token.change24h)} · liq ${formatUsd(token.liquidityUsd, true)}`,
    },
    {
      tone: "flow" as const,
      text: `Chat, ${formatUsd(token.volume24h, true)} volume on $${token.symbol} — Mina, pull the Solana holder check?`,
    },
  ];
  const pick = templates[Math.abs(seed) % templates.length];
  return {
    id: `chat-${token.mint}-${salt}-${pick.tone}`,
    kind: "chat",
    tone: pick.tone,
    user: pickName(seed),
    text: pick.text,
    tokenMint: token.mint,
    tokenSymbol: token.symbol,
    createdAt: Date.now(),
  };
}

export function seedChatFeed(tokens: LongTailToken[]): StreamChatMessage[] {
  const messages: StreamChatMessage[] = [];
  const ranked = [...tokens].sort((a, b) => b.momentumScore - a.momentumScore);

  for (const token of ranked.slice(0, 8)) {
    const sc = buildSuperChat(token);
    if (sc) messages.push(sc);
  }

  ranked.slice(0, 10).forEach((token, i) => {
    messages.push(buildRegularChat(token, i + 1));
  });

  return messages
    .sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === "superchat" ? -1 : 1;
      return a.createdAt - b.createdAt;
    })
    .slice(0, 28);
}

export function findTokenFromQuery(
  query: string,
  tokens: LongTailToken[],
): LongTailToken | null {
  const q = query.trim().toLowerCase().replace(/^\$/, "");
  if (!q) return null;
  const exactSymbol = tokens.find((t) => t.symbol.toLowerCase() === q);
  if (exactSymbol) return exactSymbol;
  const exactMint = tokens.find((t) => t.mint.toLowerCase() === q);
  if (exactMint) return exactMint;
  const nameHit = tokens.find(
    (t) =>
      t.name.toLowerCase().includes(q) || t.symbol.toLowerCase().includes(q),
  );
  return nameHit || null;
}

export function minaChatReply(
  token: LongTailToken,
  top10HolderPct?: number | null,
): StreamChatMessage {
  const tip =
    top10HolderPct != null
      ? ` Top-10 wallets hold ${top10HolderPct.toFixed(1)}% (Solana RPC).`
      : "";
  const dir = moveDirection(token.change1h);
  const move1h = formatSignedMove(token.change1h);
  const cool =
    dir === "down" && token.change24h >= 40
      ? ` Cooling off after a ${formatPct(token.change24h)} day.`
      : "";
  const lead =
    dir === "up"
      ? `On it! $${token.symbol} is ${move1h} (1h)`
      : dir === "down"
        ? token.change1h <= -8
          ? `On it — careful though, $${token.symbol} is dumping (${move1h} in 1h)`
          : `On it — careful, $${token.symbol} is ${move1h} (1h)`
        : `On it! $${token.symbol} is holding (${move1h} in 1h)`;
  return {
    id: `mina-${token.mint}-${Date.now()}`,
    kind: "chat",
    tone: "mina",
    user: "Mina",
    text: `${lead}, vol ${formatUsd(token.volume24h, true)}, liq ${formatUsd(token.liquidityUsd, true)}.${tip}${cool} Pulling it onto stream now.`,
    tokenMint: token.mint,
    tokenSymbol: token.symbol,
    createdAt: Date.now(),
  };
}

export const PROMPT_CHIPS = [
  { id: "hottest", label: "Hottest pump?", kind: "hottest" as const },
  { id: "riskiest", label: "Riskiest pool?", kind: "riskiest" as const },
  { id: "fresh", label: "Fresh launches", kind: "fresh" as const },
  { id: "holders", label: "Check top holders", kind: "holders" as const },
];

export function resolvePromptChip(
  kind: "hottest" | "riskiest" | "fresh" | "holders",
  tokens: LongTailToken[],
): LongTailToken | null {
  if (!tokens.length) return null;
  if (kind === "hottest") {
    return [...tokens].sort((a, b) => b.change1h - a.change1h)[0] || null;
  }
  if (kind === "riskiest") {
    return (
      [...tokens]
        .filter((t) => t.liquidityUsd > 0)
        .sort((a, b) => {
          const aScore =
            (a.liquidityUsd < 25_000 ? 50 : 0) +
            (a.volume24h / Math.max(a.liquidityUsd, 1)) +
            (a.change1h < 0 ? Math.abs(a.change1h) : 0);
          const bScore =
            (b.liquidityUsd < 25_000 ? 50 : 0) +
            (b.volume24h / Math.max(b.liquidityUsd, 1)) +
            (b.change1h < 0 ? Math.abs(b.change1h) : 0);
          return bScore - aScore;
        })[0] || null
    );
  }
  if (kind === "fresh") {
    return [...tokens].sort((a, b) => a.poolAgeHours - b.poolAgeHours)[0] || null;
  }
  // holders: pick a high-momentum token to check on-stream (RPC fills in live)
  return [...tokens].sort((a, b) => b.momentumScore - a.momentumScore)[0] || null;
}
