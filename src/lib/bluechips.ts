/** Well-known Solana bluechips / stables filtered from the long-tail feed. */
export const BLUECHIP_MINTS = new Set(
  [
    "So11111111111111111111111111111111111111112", // WSOL / wrapped SOL
    "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
    "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
    "USD1ttGY1N17NEEHLmELoaybftRBUSErhqYiQzvEmuB", // USD1
    "3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh", // WBTC (Wormhole)
    "7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs", // WETH (Wormhole)
    "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn", // JitoSOL
    "mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So", // mSOL
    "bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1", // bSOL
    "7dHbWXmci3dT8UFYWYZweBLXgycu7Y3iL6trKn1Y7ARj", // stSOL
    "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", // BONK (major meme)
    "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", // JUP
    "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3", // PYTH
    "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R", // RAY
    "orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE", // ORCA
    "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm", // WIF
    "hntyVP6YFm1Hg1OWDZCzoazpdkZVRrbTAhW6wVSht1P", // HNT
    "kinXdEcpDQeHPEuQnqmUgtYykqKGVFk6PyqkmRZMGPr", // KIN
    "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr", // POPCAT
  ].map((m) => m.toLowerCase()),
);

export const BLUECHIP_SYMBOLS = new Set(
  [
    "SOL",
    "WSOL",
    "USDC",
    "USDT",
    "USD1",
    "WBTC",
    "WETH",
    "ETH",
    "BTC",
    "JITOSOL",
    "MSOL",
    "BSOL",
    "STSOL",
    "BONK",
    "JUP",
    "PYTH",
    "RAY",
    "ORCA",
    "WIF",
    "HNT",
    "KIN",
    "POPCAT",
  ].map((s) => s.toUpperCase()),
);

export function isBluechipToken(mint: string, symbol: string): boolean {
  if (BLUECHIP_MINTS.has(mint.toLowerCase())) return true;
  if (BLUECHIP_SYMBOLS.has(symbol.toUpperCase().replace(/^\$/, ""))) return true;
  return false;
}
