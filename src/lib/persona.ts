import type { AnchorExpression } from "./broadcast";
import { formatPct, formatUsd } from "./format";
import { formatSignedMove, moveDirection } from "./moves";
import type { RiskLevel, RiskVerdict } from "./risk";
import { scoreRisk } from "./risk";
import type { LongTailToken } from "./types";

export type CoverStance = "hyped" | "warned" | "neutral";

export type CoverMemory = {
  mint: string;
  symbol: string;
  stance: CoverStance;
  verdict: RiskLevel;
  change1hAtCover: number;
  coveredAt: number;
};

type LinePick = {
  id: string;
  text: string;
  expression: AnchorExpression;
};

const NICK = "tail gang";
const MAX_LINE = 210;

function trimLine(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= MAX_LINE) return clean;
  return `${clean.slice(0, MAX_LINE - 1).trim()}…`;
}

function pickVariant<T extends { id: string }>(
  items: T[],
  recentIds: string[],
  salt = 0,
): T {
  const fresh = items.filter((i) => !recentIds.includes(i.id));
  const pool = fresh.length ? fresh : items;
  const idx = Math.abs(salt) % pool.length;
  return pool[idx]!;
}

/** Client-session memory for Mina's running bits. */
export class MinaSessionMemory {
  covers: CoverMemory[] = [];
  recentLineIds: string[] = [];
  milestonesHit = new Set<number>();
  coverCount = 0;
  startedAt = Date.now();
  lastAsideAt = 0;

  rememberLine(id: string) {
    this.recentLineIds = [...this.recentLineIds.slice(-7), id];
  }

  recordCover(token: LongTailToken, risk: RiskVerdict, stance: CoverStance) {
    this.covers = [
      ...this.covers.filter((c) => c.mint !== token.mint).slice(-11),
      {
        mint: token.mint,
        symbol: token.symbol,
        stance,
        verdict: risk.level,
        change1hAtCover: token.change1h,
        coveredAt: Date.now(),
      },
    ];
    this.coverCount += 1;
  }

  findPrior(mint: string): CoverMemory | undefined {
    return this.covers.find((c) => c.mint === mint);
  }
}

let sessionSingleton: MinaSessionMemory | null = null;

export function getMinaSession(): MinaSessionMemory {
  if (!sessionSingleton) sessionSingleton = new MinaSessionMemory();
  return sessionSingleton;
}

export function resetMinaSessionForTests() {
  sessionSingleton = new MinaSessionMemory();
}

function stanceFor(risk: RiskVerdict, token: LongTailToken): CoverStance {
  const dir = moveDirection(token.change1h);
  if (risk.level === "danger" || dir === "down") return "warned";
  if (dir === "up" && (token.change1h >= 12 || token.change24h >= 40)) return "hyped";
  return "neutral";
}

function memoryBit(
  session: MinaSessionMemory,
  token: LongTailToken,
): LinePick | null {
  const prior = session.findPrior(token.mint);
  if (!prior) return null;
  const nowDir = moveDirection(token.change1h);
  const move = formatSignedMove(token.change1h);

  if (prior.stance === "hyped" && (nowDir === "down" || token.change1h < prior.change1hAtCover - 8)) {
    return pickVariant(
      [
        {
          id: "mem-oops-1",
          text: `About $${token.symbol} earlier… let's pretend that never happened. It's ${move} now. ${NICK}, we do not speak of this.`,
          expression: "alert" as const,
        },
        {
          id: "mem-oops-2",
          text: `Uh — $${token.symbol} sequel just dropped and it's ${move}. I hyped it. I regret nothing. (I regret everything.)`,
          expression: "alert" as const,
        },
        {
          id: "mem-oops-3",
          text: `Tail gang… remember when I got excited about $${token.symbol}? Yeah. ${move}. Moving on. Rapidly.`,
          expression: "alert" as const,
        },
      ],
      session.recentLineIds,
      token.symbol.length + Math.round(token.change1h),
    );
  }

  if (prior.stance === "warned" && nowDir === "down" && token.change1h <= -8) {
    return pickVariant(
      [
        {
          id: "mem-smug-1",
          text: `Told you $${token.symbol} looked spicy — now it's ${move}. I'm not smug. Okay I'm a little smug.`,
          expression: "alert" as const,
        },
        {
          id: "mem-smug-2",
          text: `$${token.symbol} dumping (${move}) after my caution call. ${NICK}, write that down. For science.`,
          expression: "alert" as const,
        },
      ],
      session.recentLineIds,
      token.symbol.length * 3,
    );
  }

  return null;
}

function leakyAside(salt: number): string {
  const bits = [
    " I'm not buying… (I want to buy.)",
    " Purely educational. (My finger hovered.)",
    " We stay disciplined. (Chat, ignore my eyes.)",
    " Not financial advice — just vibes and CoinGecko numbers.",
  ];
  return bits[Math.abs(salt) % bits.length]!;
}

function riskCite(risk: RiskVerdict): string {
  if (!risk.reasons.length) return risk.cite;
  return risk.reasons
    .slice(0, 2)
    .map((r) => r.label)
    .join(", ");
}

export type MinaLineContext = {
  token: LongTailToken;
  top10HolderPct?: number | null;
  viewerName?: string | null;
  kind?: "cover" | "chat_reply" | "superchat_thanks";
  session?: MinaSessionMemory;
};

export type MinaLineResult = {
  text: string;
  expression: AnchorExpression;
  risk: RiskVerdict;
  templateId: string;
  stance: CoverStance;
};

/** Build a short, personality-forward coverage line with variety + memory. */
export function buildMinaLine(ctx: MinaLineContext): MinaLineResult {
  const session = ctx.session || getMinaSession();
  const risk = scoreRisk(ctx.token, ctx.top10HolderPct);
  const token = ctx.token;
  const dir = moveDirection(token.change1h);
  const move1h = formatSignedMove(token.change1h);
  const reasons = riskCite(risk);
  const salt =
    token.symbol.length * 17 +
    Math.round(token.change1h * 10) +
    session.coverCount * 3 +
    (ctx.viewerName?.length || 0);

  // Chat / superchat thank-you path
  if (ctx.kind === "chat_reply" || ctx.kind === "superchat_thanks") {
    const who =
      ctx.viewerName && ctx.viewerName !== "You"
        ? ctx.viewerName
        : NICK;
    const thanks = pickVariant(
      [
        {
          id: "ty-1",
          text: `Thanks ${who}! Pulling $${token.symbol} — 1h ${move1h}, risk ${risk.label} because ${reasons}.`,
          expression: "reporting" as const,
        },
        {
          id: "ty-2",
          text: `${who} asking the real questions — $${token.symbol} is ${move1h}. Verdict ${risk.label}: ${reasons}.`,
          expression: "reporting" as const,
        },
        {
          id: "ty-3",
          text: `Appreciate you ${who}! On $${token.symbol} now. ${risk.label} call — ${reasons}. Live data only.`,
          expression: "reporting" as const,
        },
      ],
      session.recentLineIds,
      salt,
    );
    const expression: AnchorExpression =
      risk.level === "danger" || dir === "down"
        ? "alert"
        : dir === "up" && (token.change1h >= 10 || token.change24h >= 40)
          ? "excited"
          : thanks.expression;
    const text = trimLine(
      risk.level === "danger"
        ? `${thanks.text} Chat, this is a trap 🙃`
        : risk.level === "safe"
          ? `${thanks.text} Still not a buy signal — just less cursed on paper.`
          : thanks.text,
    );
    session.rememberLine(thanks.id);
    const stance = stanceFor(risk, token);
    session.recordCover(token, risk, stance);
    return { text, expression, risk, templateId: thanks.id, stance };
  }

  // Memory callback if we covered this mint before
  const mem = memoryBit(session, token);
  if (mem && Math.random() < 0.85) {
    session.rememberLine(mem.id);
    const stance = stanceFor(risk, token);
    session.recordCover(token, risk, stance);
    return {
      text: trimLine(`${mem.text} Risk ${risk.label}: ${reasons}.`),
      expression: mem.expression,
      risk,
      templateId: mem.id,
      stance,
    };
  }

  let pick: LinePick;

  if (risk.level === "danger") {
    pick = pickVariant(
      [
        {
          id: "danger-1",
          text: `Chat, this is a trap 🙃 $${token.symbol} reads ${risk.label} — ${reasons}. 1h ${move1h}. Don't FOMO the rug.`,
          expression: "alert",
        },
        {
          id: "danger-2",
          text: `Okay ${NICK}, red flag city: $${token.symbol} is ${risk.label} (${reasons}). Price ${formatUsd(token.priceUsd)}, 1h ${move1h}.`,
          expression: "alert",
        },
        {
          id: "danger-3",
          text: `Hands where I can see them — $${token.symbol} hits ${risk.label}. Drivers: ${reasons}. I'm not buying… (I want to buy.)`,
          expression: "alert",
        },
      ],
      session.recentLineIds,
      salt,
    );
  } else if (risk.level === "safe") {
    // Positive evidence only — NEVER a buy signal.
    pick = pickVariant(
      [
        {
          id: "safe-1",
          text: `$${token.symbol} clears the soft bar (${reasons}). Still a long-tail desk — watch the tape, ${NICK}. 1h ${move1h}.`,
          expression: "reporting",
        },
        {
          id: "safe-2",
          text: `Heuristic ${risk.label} on $${token.symbol}: ${reasons}. That's "less cursed on paper," not a green light. Price ${formatUsd(token.priceUsd)}.`,
          expression: "reporting",
        },
        {
          id: "safe-3",
          text: `$${token.symbol} has some positive evidence — ${reasons}. I'm not buying… (I want to buy.) We stay disciplined.`,
          expression: "reporting",
        },
      ],
      session.recentLineIds,
      salt,
    );
  } else if (dir === "up" && (token.change1h >= 10 || token.change24h >= 40)) {
    pick = pickVariant(
      [
        {
          id: "pump-1",
          text: `WAIT WAIT WAIT — $${token.symbol} ${move1h} in one hour! Vol ${formatUsd(token.volume24h, true)}. Risk ${risk.label}: ${reasons}.`,
          expression: "excited",
        },
        {
          id: "pump-2",
          text: `WAIT WAIT WAIT ${NICK}!! $${token.symbol} is cooking (${move1h}). Still ${risk.label} though — ${reasons}.`,
          expression: "excited",
        },
        {
          id: "pump-3",
          text: `Heart rate up — $${token.symbol} ${move1h}, 24h ${formatPct(token.change24h)}. Verdict ${risk.label}: ${reasons}.${leakyAside(salt)}`,
          expression: "excited",
        },
      ],
      session.recentLineIds,
      salt,
    );
  } else if (dir === "down") {
    pick = pickVariant(
      [
        {
          id: "down-1",
          text: `Slow down on $${token.symbol} — ${move1h}. Risk ${risk.label} from ${reasons}. Stay sharp, ${NICK}.`,
          expression: "alert",
        },
        {
          id: "down-2",
          text: `$${token.symbol} slipping (${move1h}). Heuristic says ${risk.label}: ${reasons}. Not advice — just the tape.`,
          expression: "alert",
        },
        {
          id: "down-3",
          text: `Chart's frowning on $${token.symbol}: ${move1h}. ${risk.label} because ${reasons}.`,
          expression: "alert",
        },
      ],
      session.recentLineIds,
      salt,
    );
  } else if (dir === "flat") {
    pick = pickVariant(
      [
        {
          id: "flat-1",
          text: `$${token.symbol} is holding — 1h ${move1h}. Risk ${risk.label}: ${reasons}. Honestly? Kinda boring. I respect it.`,
          expression: "reporting",
        },
        {
          id: "flat-2",
          text: `Flat coin hour. $${token.symbol} ${move1h}. ${risk.label} — ${reasons}. Someone send a plot twist.`,
          expression: "reporting",
        },
        {
          id: "flat-3",
          text: `${NICK}, $${token.symbol} is vibing sideways (${move1h}). Verdict ${risk.label}. ${reasons}.`,
          expression: "reporting",
        },
      ],
      session.recentLineIds,
      salt,
    );
  } else {
    pick = pickVariant(
      [
        {
          id: "cover-1",
          text: `On the desk: $${token.symbol} at ${formatUsd(token.priceUsd)}, 1h ${move1h}. Risk ${risk.label} — ${reasons}.`,
          expression: "reporting",
        },
        {
          id: "cover-2",
          text: `Covering $${token.symbol} for ${NICK}. ${move1h}, liq ${formatUsd(token.liquidityUsd, true)}. ${risk.label}: ${reasons}.`,
          expression: "reporting",
        },
        {
          id: "cover-3",
          text: `Live look at $${token.symbol} — ${move1h}. Heuristic ${risk.label} because ${reasons}.${leakyAside(salt + 1)}`,
          expression: "reporting",
        },
      ],
      session.recentLineIds,
      salt,
    );
  }

  // Soft-override expression to stay direction/risk honest
  let expression = pick.expression;
  if (risk.level === "danger" || dir === "down") expression = "alert";
  else if (dir === "up" && pick.expression === "excited") expression = "excited";

  session.rememberLine(pick.id);
  const stance = stanceFor(risk, token);
  session.recordCover(token, risk, stance);

  return {
    text: trimLine(pick.text),
    expression,
    risk,
    templateId: pick.id,
    stance,
  };
}

/** Occasional stream-rhythm asides (greeting / hydration / milestone). */
export function maybeStreamAside(
  viewerCount: number,
  session: MinaSessionMemory = getMinaSession(),
): string | null {
  const milestones = [1500, 2000, 2500, 3000, 5000];
  for (const m of milestones) {
    if (viewerCount >= m && !session.milestonesHit.has(m)) {
      session.milestonesHit.add(m);
      return pickVariant(
        [
          {
            id: `mile-${m}-a`,
            text: `Wait — ${m.toLocaleString("en-US")} watching?? Hi new ${NICK}! Stay hydrated, touch grass, don't ape blindly.`,
          },
          {
            id: `mile-${m}-b`,
            text: `${m.toLocaleString("en-US")} souls in chat. Welcome aboard — heuristic risk badges are not financial advice.`,
          },
        ],
        session.recentLineIds,
        m,
      ).text;
    }
  }

  const elapsed = Date.now() - session.startedAt;
  if (elapsed > 90_000 && Date.now() - session.lastAsideAt > 120_000 && Math.random() < 0.22) {
    session.lastAsideAt = Date.now();
    const aside = pickVariant(
      [
        { id: "aside-hi", text: `Quick wave to anyone just joining — welcome ${NICK}! Long-tail desk is live.` },
        { id: "aside-water", text: `Hydration check: drink water. I'll be right back… emotionally. Still covering coins.` },
        { id: "aside-brb", text: `Brb chat — stretching. Don't buy anything cursed while I'm blinking.` },
      ],
      session.recentLineIds,
      session.coverCount,
    );
    session.rememberLine(aside.id);
    return aside.text;
  }

  return null;
}
