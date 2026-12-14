# LongTail Dispatch

**Mina’s 24/7 Solana Long-Tail Chaos Desk** — a YouTube Live / Twitch-style VTuber livestream for the **Long Tail: a CoinGecko API Hackathon on Solana** (Analytics, Data & Media track).

Watch Mina react to emerging Solana tokens with punchy streamer commentary, Super Chat–style market alerts, live CoinGecko pool metrics, and Solana RPC top-10 holder concentration checks. Every number on screen is live — never fabricated.

## Why it is useful

- Feels like a real livestream (16:9 player + live chat), not a dry SaaS dashboard.
- Surfaces **long-tail** Solana tokens (bluechips/stables filtered out).
- Mina’s HUD shows live price, 1h/24h %, mini OHLCV sparkline, and **Top-10 Holder Concentration %** from Solana RPC as she covers each token.
- Chat Super Chats and messages are generated from **real** CoinGecko pool stats; clicking one puts that token on stream.
- Viewers can ask Mina in chat (symbol / name / mint) or tap prompt chips; she answers with live data.
- Deep Dive drawer: full OHLCV chart, Solana concentration, Solscan / GeckoTerminal / Jupiter links.
- **Risk heuristic** (SAFE-ish / CAUTION / DANGER) from liquidity, vol/liq, pool age, buy/sell tape, moves, and Solana top-10 holders — badges on cards, HUD, and deep dive with the top reasons. Not financial advice.
- Mina’s streamer persona (tail gang, catchphrases, chat callouts, session memory) cites those risk reasons on coverage.
- **Voice:** Kokoro TTS in-browser (Apache-2.0, `kokoro-js` / Transformers.js) with calm `af_heart` when Voice On; falls back to English `speechSynthesis` if WASM/WebGPU can’t load.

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
| `SOLANA_RPC_URL` | Optional. Defaults to `https://api.mainnet-beta.solana.com` (with fallbacks for `getTokenLargestAccounts`). |

## How CoinGecko API is used

All CoinGecko traffic is server-side (API routes under `src/app/api/pools/...`). Keys never reach the browser.

1. **Trending long-tail** — `GET /networks/solana/trending_pools` via `/api/pools/trending`
2. **Fresh pools** — `GET /networks/solana/new_pools` via `/api/pools/new`
3. **OHLCV / sparkline** — `GET /networks/solana/pools/{address}/ohlcv/{timeframe}` via `/api/pools/[address]/ohlcv`

Endpoint base selection:

- Key + `COINGECKO_API_TIER=pro` → `https://pro-api.coingecko.com/api/v3/onchain` with `x-cg-pro-api-key`
- Key + `COINGECKO_API_TIER=demo` → `https://api.coingecko.com/api/v3/onchain` with `x-cg-demo-api-key`
- No key → public GeckoTerminal `https://api.geckoterminal.com/api/v2/...`

Responses are cached in-memory for **60 seconds**.

**Powered by CoinGecko API** — [coingecko.com/en/api](https://www.coingecko.com/en/api)

## How Solana is used

1. Solana pool/token market data arrives through CoinGecko’s Solana onchain network endpoints.
2. As Mina features a token (auto-stream, Next, Queue on Stream, or chat click), the server calls Solana Mainnet RPC:
   - `getTokenSupply` → total supply
   - `getTokenLargestAccounts` → **Top-10 Holder Concentration %** (shown in the stream HUD + Deep Dive)
3. Each token links out to Solscan, GeckoTerminal, and Jupiter (`SOL-<mint>`).

## Screenshots

![Mina livestream player + live chat](docs/screenshots/01-brief-hero.png)

![Stream queue with Queue on Stream](docs/screenshots/02-trending-feed.png)

![Deep-dive drawer with chart and Solana concentration](docs/screenshots/03-deep-dive-drawer.png)

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Local development server |
| `npm run build` | Production build |
| `npm start` | Serve production build |
| `npm run lint` | ESLint |

## Voice credits

Mina’s optional local voice uses **[Kokoro](https://github.com/hexgrad/kokoro)** (`kokoro-js`, Apache-2.0) running entirely in the browser. The model downloads only after you click **Voice On**. If Kokoro can’t start, the app falls back to the browser’s `speechSynthesis` English female voice.

## Disclaimer

LongTail Dispatch is a hackathon analytics/media demo. Streamer reactions and risk badges are entertainment / transparent heuristics over live market data — **not financial advice**.
