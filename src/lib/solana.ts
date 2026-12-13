import { withCache } from "./cache";
import type { SolanaTokenOnchain } from "./types";

const CACHE_TTL_MS = 60_000;

/**
 * Official public Solana endpoints block getTokenLargestAccounts (hard 429).
 * Keep a short fallback list of public providers that still serve the method.
 */
const FALLBACK_RPCS = [
  "https://solana-mainnet.gateway.tatum.io",
  "https://api.mainnet-beta.solana.com",
  "https://api.mainnet.solana.com",
];

function configuredRpc(): string {
  return process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
}

function rpcCandidates(): string[] {
  const primary = configuredRpc();
  return [primary, ...FALLBACK_RPCS.filter((url) => url !== primary)];
}

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

function isRateLimited(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const status = "status" in error ? (error as { status?: number }).status : null;
  const message =
    "message" in error && typeof (error as { message?: unknown }).message === "string"
      ? (error as { message: string }).message.toLowerCase()
      : "";
  return (
    status === 429 ||
    message.includes("too many requests") ||
    message.includes("rate limit")
  );
}

async function rpcCallOnce<T>(
  url: string,
  method: string,
  params: unknown[],
): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });

  if (res.status === 429) {
    const err = new Error(`Solana RPC HTTP 429 for ${method}`) as Error & {
      status?: number;
    };
    err.status = 429;
    throw err;
  }

  if (!res.ok) {
    throw new Error(`Solana RPC HTTP ${res.status} for ${method}`);
  }

  const json = (await res.json()) as {
    result?: T;
    error?: { message?: string; code?: number };
  };

  if (json.error) {
    const err = new Error(
      `Solana RPC error ${json.error.code ?? ""}: ${json.error.message || "unknown"}`,
    ) as Error & { status?: number };
    if (
      json.error.code === 429 ||
      (json.error.message || "").toLowerCase().includes("too many requests")
    ) {
      err.status = 429;
    }
    throw err;
  }

  if (json.result === undefined) {
    throw new Error(`Solana RPC returned empty result for ${method}`);
  }

  return json.result;
}

async function rpcCall<T>(method: string, params: unknown[]): Promise<{
  result: T;
  rpcUrl: string;
}> {
  let lastError: unknown;

  for (const url of rpcCandidates()) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const result = await rpcCallOnce<T>(url, method, params);
        return { result, rpcUrl: url };
      } catch (error) {
        lastError = error;
        if (isRateLimited(error)) {
          await sleep(350 * (attempt + 1));
          // Prefer switching providers for hard method bans.
          if (attempt >= 1) break;
          continue;
        }
        break;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`Solana RPC failed for ${method}`);
}

type TokenSupplyResult = {
  value: {
    amount: string;
    decimals: number;
    uiAmount: number | null;
    uiAmountString: string;
  };
};

type LargestAccountsResult = {
  value: Array<{
    address: string;
    amount: string;
    decimals: number;
    uiAmount: number | null;
    uiAmountString: string;
  }>;
};

export async function getTokenOnchain(
  mint: string,
): Promise<{ data: SolanaTokenOnchain; cached: boolean }> {
  const { data, cached } = await withCache(
    `solana:token:${mint}`,
    CACHE_TTL_MS,
    async () => {
      // Sequential calls reduce free-tier RPC burst rate-limits.
      const supplyRes = await rpcCall<TokenSupplyResult>("getTokenSupply", [mint]);
      const largestRes = await rpcCall<LargestAccountsResult>(
        "getTokenLargestAccounts",
        [mint],
      );

      const supply = supplyRes.result;
      const largest = largestRes.result;

      const totalSupply =
        supply.value.uiAmount ??
        (Number(supply.value.uiAmountString) ||
          Number(supply.value.amount) / 10 ** supply.value.decimals);

      const accounts = (largest.value || []).slice(0, 10).map((account) => {
        const uiAmount =
          account.uiAmount ??
          (Number(account.uiAmountString) ||
            Number(account.amount) / 10 ** account.decimals);
        const pct = totalSupply > 0 ? (uiAmount / totalSupply) * 100 : 0;
        return {
          address: account.address,
          uiAmount,
          pct,
        };
      });

      const top10Amount = accounts.reduce((sum, a) => sum + a.uiAmount, 0);
      const top10HolderPct =
        totalSupply > 0 ? (top10Amount / totalSupply) * 100 : 0;

      const payload: SolanaTokenOnchain = {
        mint,
        totalSupply,
        decimals: supply.value.decimals,
        top10HolderPct,
        top10Amount,
        largestAccounts: accounts,
        rpcUrl: largestRes.rpcUrl || supplyRes.rpcUrl,
      };
      return payload;
    },
  );

  return { data, cached };
}
