# Nexa — Ringkasan Proyek

## Tujuan

Nexa adalah agen trading BNB/USDT di BNB Smart Chain testnet.

- **Keputusan:** BUY/SELL/HOLD dihitung model numerik deterministik dari 7 faktor pasar.
- **Penjelasan:** Gemini cuma menulis penjelasannya dan tidak bisa mengubah aksi.
- **Eksekusi:** swap tBNB ↔ tUSDT di PancakeSwap V2 dari wallet signer milik agen.
- **Pencatatan:** setiap keputusan dan transaksi disimpan di Supabase beserta hash BscScan, lalu prediksinya dinilai terhadap harga Binance semenit kemudian.

Penjelasan lengkap untuk juri dan pengguna ada di [README.md](README.md).

---

## Arsitektur

```
[Frontend Next.js :3000]
        │  /api/backend (proxy same-origin)
        ▼
[Backend Hono :3001]  ← pusat: sinyal, loop agen, eksekusi, jurnal, chat
   │        │         │                │
   │        │         │                └→ PancakeSwap V2 (BSC testnet) via wallet signer agen
   │        │         └→ Supabase (Postgres + pgvector)
   │        └→ Gemini 4 Hydrogen (penjelasan + chat), gemini-embedding-001
   ▼
[Engine FastAPI :3002]  ← Monte Carlo (NumPy) + data pasar Binance
```

| Folder | Stack | Port | Tanggung jawab |
|:---|:---|:---|:---|
| `contracts/` | Foundry + Solidity 0.8.24 | — | Kontrak identitas agen (soulbound ERC-721) |
| `backend/` | Hono + TypeScript + viem | `:3001` | Sinyal 7 faktor, loop agen, swap, jurnal, paper trading, chat |
| `engine/` | FastAPI + NumPy (Python 3.11) | `:3002` | Simulasi Monte Carlo GBM dan data pasar Binance |
| `frontend/` | Next.js 15 + Tailwind + wagmi | `:3000` | Dashboard, grafik, chat, tanda tangan wallet |

---

## File penting

### `contracts/`
- `src/NexaAgentIdentity.sol`: NFT identitas agen, soulbound (satu per owner), menyimpan wallet agen dan URI metadata.
- `script/DeployAgentIdentity.s.sol`: script deploy ke BSC testnet.
- `broadcast/DeployAgentIdentity.s.sol/97/`: catatan deploy ke `0xD28C0817e9FD45cA99E1Ff154925c87a335e2F5a`.

### `backend/`
- `src/index.ts`: entry point, mendaftarkan route `/monte-carlo`, `/chat`, `/transactions`, `/live-trading`, `/health`, `/ready`.
- `src/config/trading-rules.ts`: **semua angka strategi** (bobot faktor, ambang ±0,15, cooldown 5 menit, ukuran maks. 25%, cadangan gas, biaya paper trading).
- `src/services/trading-forecast.ts`: skor 7 faktor dan alpha, plus penjelasan dari Gemini.
- `src/services/ai-recommend.ts`: mengubah alpha jadi BUY/SELL/HOLD dan ukuran posisi (tUSDT = modal, tBNB = posisi; BUY = tUSDT → tBNB).
- `src/services/autonomous-trading-service.ts`: loop agen (siklus tiap 5 menit sampai dihentikan, tutup paksa posisi setelah 24 jam).
- `src/services/pancakeswap-service.ts`: eksekusi swap, saldo, dan penarikan on-chain.
- `src/services/paper-trading-service.ts`: menyimpan prediksi dan menilainya setelah 1 menit.
- `src/services/gemini.ts`: chat dengan function calling, beserta urutan model fallback.
- `src/services/embedding.ts`: embedding untuk pencarian semantik.
- `migrations/`: skema Supabase. Jalankan `schema.sql`, lalu `paper-trading.sql`, lalu `semantic-search.sql`.

### `engine/`
- `main.py`: endpoint `/health`, `/market-data/{symbol}`, `/market-data/{symbol}/candles`, dan `/simulate`.
- `services/monte_carlo.py`: GBM dengan NumPy (default 3.000 jalur).
- `services/market_data.py`: data Binance dan Fear & Greed.

### `frontend/`
- `src/app/page.tsx`: landing page dengan ticker live dan penjelasan alur keputusan.
- `src/app/dashboard/`: halaman Overview, Live agent, Journal (`finance/`), dan Quant lab (`quant/`).
- `src/components/ui/kit.tsx`: komponen UI bersama (Panel, Stat, Badge, Modal, dan lainnya) serta helper format angka.
- `src/components/dashboard/live-pancakeswap-card.tsx`: kontrol agen, swap manual (Beli/Jual BNB), setor/tarik, registrasi identitas, dan log keputusan.
- `src/hooks/use-nexa-contract.ts` dan `src/lib/contracts.ts`: membaca dan mendaftarkan `NexaAgentIdentity` (ABI sesuai kontrak).
- `src/components/dashboard/monte-carlo-chart.tsx`: fan chart persentil dan histogram harga akhir.
- `src/components/chat/`: panel asisten "Tanya Nexa".
- `src/lib/api.ts`: wrapper ke backend. `src/lib/ledger.ts`: aturan tampilan entri jurnal.
- `tailwind.config.ts` dan `src/app/globals.css`: token desain.

---

## Prinsip desain UI

Tujuannya tampilan yang tenang dan padat data, bukan template "AI" yang generik.

- **Warna:**
  - Permukaan abu-abu netral.
  - Hijau brand cuma untuk logo dan satu aksi utama per layar.
  - Hijau/merah hanya untuk angka naik/turun.
- **Font:** IBM Plex Sans/Mono dengan angka tabular.
- **Gaya:** tanpa glow, gradien, glassmorphism, atau emoji.
- **Konten:** angka di UI harus nyata (dari API atau config), bukan placeholder.
- **Bahasa:** semua teks dua bahasa lewat `useTr()`.

---

## Cara menjalankan

Langkah lengkapnya ada di [README.md](README.md#running-locally), dan cara menyiapkan semua key ada di [SETUP_GUIDE.md](SETUP_GUIDE.md).
