# LongTail Dispatch

**Mina’s 24/7 Solana Long-Tail Chaos Desk** — a YouTube Live / Twitch-style VTuber livestream for the **Long Tail: a CoinGecko API Hackathon on Solana**.

**Track:** Analytics, Data & Media

**Live demo:** https://longtail-dispatch.vercel.app  
**Demo video:** (coming soon)  
**GitHub:** https://github.com/arisanari/longtail-dispatch

Watch Mina react to emerging Solana tokens with punchy streamer commentary, Super Chat–style market alerts, live CoinGecko pool metrics, and Solana RPC top-10 holder concentration checks. Market data on screen — prices, price changes, volume, liquidity, buys/sells, pool age, top-10 holder concentration, and the risk badges derived from them — is live from the CoinGecko Onchain API and Solana mainnet RPC, never fabricated. The "watching" viewer count, the chat usernames, and other stream flavor are simulated for the livestream presentation; the chat messages and Super Chat–style alerts themselves are generated from real token data.

The **deployed** instance at the live demo URL uses the **CoinGecko Onchain API (Demo plan)** with the API key set **server-side only** (`COINGECKO_API_KEY` / `COINGECKO_API_TIER=demo` on Vercel — never `NEXT_PUBLIC_*`). API responses report `source: "demo"`.

## Features

- Livestream-style 16:9 player + live chat (not a dry SaaS dashboard)
- Long-tail Solana feeds (trending + fresh pools; bluechips/stables filtered out)
- Mina HUD: live price, 1h/24h %, OHLCV sparkline, **Top-10 Holder Concentration %**
- Chat Super Chats / messages driven by real CoinGecko pool stats
- Deep Dive drawer: OHLCV chart, Solana concentration, Solscan / GeckoTerminal / Jupiter
- **Risk heuristic** (SAFE-ish / CAUTION / DANGER) with transparent thresholds
- Streamer persona with session memory; SAFE-ish lines are **not** buy signals
- **Voice:** Kokoro TTS in a **Web Worker** (WebGPU → WASM) so the UI never freezes; if the first line isn’t ready in a few seconds, `speechSynthesis` speaks immediately and Kokoro takes over once warm

## Screenshots

![Mina livestream player + chat](docs/screenshots/01-brief-hero.png)

![Risk badges on the trending desk](docs/screenshots/08-risk-cards-v2.png)

![Deep dive with risk + chart](docs/screenshots/09-deep-dive-v2.png)

![Fresh pools feed](docs/screenshots/04-fresh-pools.png)

## Local setup

```bash
npm install
cp .env.example .env.local   # optional — works without a CoinGecko key
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment variables

| Variable | Purpose |
| --- | --- |
| `COINGECKO_API_KEY` | Optional. Pro or Demo CoinGecko Onchain API key (server-side only). |
| `COINGECKO_API_TIER` | `pro` (default) or `demo`. |
| `SOLANA_RPC_URL` | Optional Solana mainnet RPC. Defaults to public mainnet with fallbacks for `getTokenLargestAccounts`. |

There is **no** `NEXT_PUBLIC_*` API key. Secrets stay on the server. `.env*` is gitignored except `.env.example`.

## How CoinGecko API is used

All CoinGecko traffic is server-side under `src/app/api/pools/...`. Responses are cached in-memory (~60s) to respect rate limits.

| App route | Upstream endpoint |
| --- | --- |
| `/api/pools/trending` | `GET /networks/solana/trending_pools` |
| `/api/pools/new` | `GET /networks/solana/new_pools` |
| `/api/pools/[address]/ohlcv` | `GET /networks/solana/pools/{address}/ohlcv/{timeframe}` |

Base URL selection:

- Key + `COINGECKO_API_TIER=pro` → `https://pro-api.coingecko.com/api/v3/onchain` (`x-cg-pro-api-key`)
- Key + `COINGECKO_API_TIER=demo` → `https://api.coingecko.com/api/v3/onchain` (`x-cg-demo-api-key`)
- No key → public GeckoTerminal `https://api.geckoterminal.com/api/v2/...`

**Data powered by [CoinGecko API](https://www.coingecko.com/en/api).**

## How Solana is used

1. Solana pool/token market data arrives through CoinGecko’s Solana onchain network endpoints.
2. When Mina features a token, the server calls Solana **mainnet** RPC:
   - `getTokenSupply` → total supply
   - `getTokenLargestAccounts` → **Top-10 Holder Concentration %** (HUD + Deep Dive)
3. Outbound links: Solscan, GeckoTerminal, Jupiter (`SOL-<mint>`).

**Note:** `getTokenLargestAccounts` can include the pool vault / LP token account in the top-10. We treat concentration as an upper-bound heuristic and label cites accordingly (automatic vault exclusion needs pool account mapping we do not assume from mint-only RPC).

## Risk heuristic

Transparent scoring lives in `src/lib/risk.ts` (not financial advice). Design intent: **most long-tail trending tokens should land CAUTION or DANGER**. SAFE-ish is rare and needs positive evidence.

### Risk points (higher = riskier)

| Factor | Points |
| --- | --- |
| Top-10 holders ≥ 70% | +40 |
| Top-10 holders ≥ 55% | +28 |
| Top-10 holders ≥ 40% | +14 |
| Liquidity < $8k | +36 |
| Liquidity < $25k | +24 |
| Liquidity < $100k | +14 |
| Vol/liq ≥ 30× | +28 |
| Vol/liq ≥ 10× | +16 |
| Pool age < 6h | +26 |
| Pool age < 24h | +18 |
| Pool age < 72h | +10 |
| 24h change ≥ +500% | +22 |
| 24h change ≤ −50% | +18 |
| 1h ≥ +80% or ≤ −20% | +12 |
| Sell share ≥ 58% (≥ 40 tx) | +14 |

High **vol/liq is a red flag** (thin pool vs flow / wash risk) — never cited as a safety reason.

### Soft discounts (cannot wipe a stacked risk profile)

| Factor | Discount |
| --- | --- |
| Liquidity ≥ $100k | −8 |
| Pool age ≥ 7d | −6 |
| Top-10 < 25% (when known) | −8 |
| \|24h\| < 40% and \|1h\| < 15% | −4 |

### Verdict thresholds

| Score | Verdict |
| --- | --- |
| ≥ 42 | DANGER |
| ≥ 14 | CAUTION |
| else + **SAFE-ish gate** | SAFE-ish |

**SAFE-ish gate** (all required): liquidity ≥ ~$150k, pool age ≥ 7d, `|24h|` < 80% and `|1h|` < 25%, vol/liq < 8×, and if top-10 is known it must be < 35%.

**Reason labels:** SAFE-ish shows positive facts only (`Liquidity $1.2M`, `Pool 120d old`, `Top-10 hold 18%`). CAUTION / DANGER show the negative drivers.

## Persona & voice notes

- Mina’s copy cites the risk reasons above. A SAFE-ish call means “less cursed on paper,” **not** a buy signal.
- Kokoro (`kokoro-js`, Apache-2.0) runs in a Web Worker; preferred voice `af_heart`.
- Cold start: `speechSynthesis` within a few seconds if Kokoro isn’t warm yet.
- Demo artifacts: `mina-voice-sample-v2.webm` is offline Node Kokoro `af_heart`; `mina-persona-v2.webm` is the persona recording muxed with the same engine’s audio.

## Art notes

Mina’s on-stream look is a PNGTuber-style sprite set (idle / speaking / alert / excited) composited over a streamer-room background. Sprites use opacity/visibility swaps (no crossfade) so transparent PNGs stay clean on camera.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Local development server |
| `npm run build` | Production build |
| `npm start` | Serve production build |
| `npm run lint` | ESLint |

## Credits

- **Data powered by [CoinGecko API](https://www.coingecko.com/en/api)**
- **[Kokoro](https://github.com/hexgrad/kokoro)** (`kokoro-js`, Apache-2.0)
- Solana JSON-RPC (`getTokenSupply`, `getTokenLargestAccounts`)

## Disclaimer

LongTail Dispatch is a hackathon analytics/media demo. Streamer reactions and risk badges are entertainment / transparent heuristics over live market data — **not financial advice**.

## License

MIT — see [LICENSE](./LICENSE).
