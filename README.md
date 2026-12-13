# LongTail Dispatch

Editorial Solana long-tail newsroom for the **Long Tail: a CoinGecko API Hackathon on Solana** (Analytics, Data & Media track).

LongTail Dispatch turns live CoinGecko Onchain pool data into a 1-minute readable desk brief and news cards for emerging Solana tokens — with transparent momentum/risk badges and live Solana RPC holder concentration checks.

## Why it is useful

- Surfaces **long-tail** Solana tokens (bluechips/stables filtered out) instead of recycling majors.
- Converts raw pool JSON into editorial cards: price, 1h/24h change, volume, liquidity, buy/sell flow, pool age, DEX, and rule-based signal badges.
- Adds a meaningful Solana check in the deep-dive drawer: **total supply** + **top-10 holder concentration %** from mainnet RPC.
- Works immediately with zero keys via GeckoTerminal public onchain endpoints, and upgrades cleanly when `COINGECKO_API_KEY` is set.

## Local setup

```bash
npm install
cp .env.example .env.local   # optional — app works without a CoinGecko key
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment

| Variable | Purpose |
| --- | --- |
| `COINGECKO_API_KEY` | Optional. Enables Pro or Demo CoinGecko Onchain API. |
| `COINGECKO_API_TIER` | `pro` (default) or `demo`. |
| `SOLANA_RPC_URL` | Optional. Defaults to `https://api.mainnet-beta.solana.com`. |

## How CoinGecko API is used

All CoinGecko traffic is server-side (API routes under `src/app/api/pools/...`). Keys never reach the browser.

1. **Trending long-tail** — `GET /networks/solana/trending_pools` via `/api/pools/trending`
2. **Fresh pools** — `GET /networks/solana/new_pools` via `/api/pools/new`
3. **OHLCV chart** — `GET /networks/solana/pools/{address}/ohlcv/{timeframe}` via `/api/pools/[address]/ohlcv`

Endpoint base selection:

- Key + `COINGECKO_API_TIER=pro` → `https://pro-api.coingecko.com/api/v3/onchain` with `x-cg-pro-api-key`
- Key + `COINGECKO_API_TIER=demo` → `https://api.coingecko.com/api/v3/onchain` with `x-cg-demo-api-key`
- No key → public GeckoTerminal `https://api.geckoterminal.com/api/v2/...`

Responses are cached in-memory for **60 seconds**. Major bluechip/stable mints and symbols are filtered so the feed stays long-tail focused.

**Powered by CoinGecko API** — [coingecko.com/en/api](https://www.coingecko.com/en/api)

## How Solana is used

1. Solana **pool/token market data** arrives through CoinGecko’s Solana onchain network endpoints.
2. When a deep-dive drawer opens, the server calls Solana Mainnet RPC (`SOLANA_RPC_URL` or public mainnet-beta):
   - `getTokenSupply` → total supply
   - `getTokenLargestAccounts` → top wallets → **Top-10 Holder Concentration %**
3. Each token links out to Solscan, GeckoTerminal, and Jupiter swap (`SOL-<mint>`).

## Screenshots

![Desk brief and hero](docs/screenshots/01-brief-hero.png)

![Trending long-tail feed](docs/screenshots/02-trending-feed.png)

![Deep-dive drawer with chart and Solana concentration](docs/screenshots/03-deep-dive-drawer.png)

![Fresh pools tab](docs/screenshots/04-fresh-pools.png)

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Local development server |
| `npm run build` | Production build |
| `npm start` | Serve production build |
| `npm run lint` | ESLint |

## Disclaimer

LongTail Dispatch is a hackathon analytics/media demo. Signals are transparent rules over live market data — not financial advice.
