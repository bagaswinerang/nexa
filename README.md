# Nexa

> A BNB/USDT trading agent on BNB Smart Chain testnet that shows its work: every call comes with its factor scores, a written explanation and, when it trades, a BscScan hash.

[Live app](https://frontend-weld-psi-75sbyfvmt9.vercel.app/) · [Agent identity contract on BscScan](https://testnet.bscscan.com/address/0xD28C0817e9FD45cA99E1Ff154925c87a335e2F5a)

**Agent identity contract (BSC testnet):** `0xD28C0817e9FD45cA99E1Ff154925c87a335e2F5a`

---

## Problem

Trading BNB/USDT by hand is tiring and emotional. Most trading bots don't help much, because they're black boxes: you can't see why a trade happened, you can't check it on-chain, and you can't ask about your own history.

## What Nexa does

- **Decides with numbers, explains with an LLM.** A deterministic model scores seven market factors and combines them into one signal. The trade decision comes from that signal. Gemini only writes the explanation and can't change the action.
- **Trades for real on testnet.** The agent swaps tBNB ↔ tUSDT through the PancakeSwap V2 router from its own signer wallet, so there's no wallet pop-up for every trade.
- **Keeps receipts.** Every deposit, withdrawal, swap and prediction is stored in Supabase with its BscScan hash. Each prediction is graded against the Binance price a minute later, so accuracy is measured instead of claimed.
- **Answers questions about your activity.** A Gemini chat assistant uses function calling and vector search over your own journal.

---

## How a trade is decided

Each cycle runs these steps. While the agent is running, it repeats every 5 minutes until you press Stop or make a manual swap.

1. **Read the market.** Hourly candles plus 5m, 1h, 4h and 24h changes for BNB/USDT from Binance, and the Crypto Fear & Greed index.
2. **Simulate.** The Python engine runs 3,000 Geometric Brownian Motion paths over 24h and returns the probability that BNB ends higher.
3. **Score seven factors.** Each factor is scored from −1 to +1 and combined with fixed weights into the signal (alpha):

   | Factor | Weight | Source |
   |---|---|---|
   | Momentum 5m | 10% | Binance 5-minute change |
   | Momentum 1h | 20% | Binance 1-hour change |
   | Momentum 4h | 20% | Binance 4-hour change |
   | RSI (14, hourly) | 15% | Oversold is bullish, overbought is bearish |
   | Volume | 10% | Z-score of the latest hourly volume, in the direction of the last move |
   | Sentiment | 10% | Fear & Greed index |
   | Monte Carlo 24h | 15% | Probability of finishing above spot |

   The weights live in [`backend/src/config/trading-rules.ts`](backend/src/config/trading-rules.ts).
4. **Apply the guardrails.** tUSDT is the capital and tBNB is the position.
   - alpha ≥ +0.15 → **BUY** BNB (swap tUSDT → tBNB).
   - alpha ≤ −0.15 → **SELL** BNB (swap tBNB → tUSDT), never touching the gas reserve.
   - Anything else → **HOLD**.
   - At most one trade every 5 minutes.
   - Size = |alpha| × 25% × (30% target vol ÷ realised vol), capped at 25% of the available balance.
   - 0.001 tBNB is always kept for gas.
   - A BNB position held for 24h is sold back to tUSDT.
5. **Explain.** Gemini 4 Hydrogen writes a short note on the market regime and the risks. If Gemini is unavailable, a fallback text is used and the numeric decision still runs.
6. **Execute and record.** The swap goes through PancakeSwap V2. The decision, factor scores, explanation and tx hash are stored in Supabase and embedded for search.

```mermaid
flowchart TD
    A[Binance candles + ticker] --> F[7-factor score]
    S[Fear & Greed] --> F
    MC[Monte Carlo 24h<br/>3,000 GBM paths] --> F
    F --> G{alpha vs ±0.15<br/>+ cooldown}
    G -->|≥ +0.15| B[BUY BNB: tUSDT → tBNB]
    G -->|≤ −0.15| C[SELL BNB: tBNB → tUSDT]
    G -->|otherwise| H[HOLD]
    F --> X[Gemini explains<br/>cannot change action]
    B --> R[(Supabase journal<br/>+ BscScan hash)]
    C --> R
    H --> R
    X --> R
    R --> P[Graded vs Binance<br/>1 minute later]
```

---

## App

| Page | What it's for |
|---|---|
| **Landing** (`/`) | What Nexa does, a live BNB/USDT ticker, and the agent's rules |
| **Overview** (`/dashboard`) | Live price, agent wallet balances, your capital, recent activity. The current signal is computed only when you press **Get call**, so opening the page doesn't spend a Gemini request. |
| **Live agent** (`/dashboard/live-agent`) | Deposit and withdraw test funds, start or stop the agent, buy or sell BNB by hand, register your on-chain agent identity, read the decision log |
| **Journal** (`/dashboard/finance`) | Every deposit, withdrawal and swap for your wallet, plus a scorecard of the model's past predictions |
| **Quant lab** (`/dashboard/quant`) | Run the Monte Carlo engine yourself for 1h–24h horizons: percentile fan chart, final-price histogram, percentile table |
| **Ask Nexa** (press `/` anywhere in the dashboard) | Chat assistant with live prices, simulations and search over your own journal |

The interface is available in English and Indonesian.

## Architecture

```mermaid
flowchart LR
    U[User wallet] -->|Deposit / withdraw| AG[Agent signer wallet]
    FE[Next.js frontend :3000] -->|/api/backend proxy| BE[Hono backend :3001]
    BE --> EN[FastAPI engine :3002<br/>Monte Carlo + market data]
    BE --> GM[Gemini 4 Hydrogen<br/>explanations + chat]
    BE --> DB[(Supabase<br/>Postgres + pgvector)]
    BE --> AG
    AG -->|Swap| PC[PancakeSwap V2<br/>BSC testnet]
    ID[NexaAgentIdentity<br/>soulbound ERC-721] -.-> AG
```

| Folder | Stack | Role |
|---|---|---|
| `frontend/` | Next.js 15, Tailwind, wagmi + RainbowKit, Recharts | UI, wallet connection, deposit signing |
| `backend/` | Hono (TypeScript), viem, `@google/generative-ai`, Supabase | Signal, agent loop, PancakeSwap execution, journal, chat |
| `engine/` | FastAPI, NumPy (Python 3.11) | Monte Carlo simulation and Binance market data |
| `contracts/` | Foundry, Solidity 0.8.24, OpenZeppelin | `NexaAgentIdentity`, a soulbound agent identity NFT |

### Agent identity

[`NexaAgentIdentity.sol`](contracts/src/NexaAgentIdentity.sol) is a non-transferable ERC-721 that follows the ERC-8004 idea of a verifiable agent:

- Each owner can mint one identity with `register(uri, agentWallet)`.
- The identity links the owner to an agent wallet and a metadata URI.
- It's deployed on BSC testnet at the address above.

On the Live agent page, **Register agent identity** mints it from your connected wallet and links it to the agent's signer. The metadata is stored on-chain as a `data:` URI, so nothing needs to be pinned to IPFS.

### AI models

| Use | Model |
|---|---|
| Chat and trade explanations | `gemini-4-hydrogen` |
| Fallback, in order | `gemini-3.8-flash`, `gemini-3.5-flash`, `gemini-3.1-flash-lite` |
| Embeddings | `gemini-embedding-001` (768 dimensions) |

- To override the model, set `GEMINI_MODEL` in `backend/.env`.
- `gemini-4-neon`, `-carbon` and `-argon` need a paid Gemini API tier.

---

## Running locally

You need Node 20+, Python 3.11, a Supabase project and a Gemini API key. [SETUP_GUIDE.md](SETUP_GUIDE.md) walks through each one.

```bash
# 1. Database: in the Supabase SQL editor, run in this order
#    backend/migrations/schema.sql
#    backend/migrations/paper-trading.sql
#    backend/migrations/semantic-search.sql

# 2. Engine (:3002)
cd engine
cp .env.example .env
pip install -r requirements.txt
uvicorn main:app --port 3002

# 3. Backend (:3001)
cd backend
cp .env.example .env        # set GOOGLE_GEMINI_API_KEY, SUPABASE_URL, SUPABASE_ANON_KEY, AGENT_PRIVATE_KEY
npm install
npm run dev

# 4. Frontend (:3000)
cd frontend
cp .env.example .env.local  # set NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID
npm install
npm run dev
```

The frontend reaches the backend through its own `/api/backend` proxy. In production, set `NEXA_BACKEND_URL` on the frontend server instead of exposing the backend publicly.

> **Never commit real keys.** `.env` files are git-ignored. Use a testnet-only wallet for `AGENT_PRIVATE_KEY`.

## Status

- Running on BSC testnet with real PancakeSwap swaps between tBNB and tUSDT.
- Working: signal, agent loop, journal, prediction grading, Quant lab, chat and identity registration.
- Next: mainnet.

## Disclaimer

Nexa is a hackathon project on testnet. tBNB and tUSDT have no monetary value. Nothing here is financial advice.
