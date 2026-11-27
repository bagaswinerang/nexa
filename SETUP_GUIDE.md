# Nexa — Panduan Setup

Semua yang perlu disiapkan agar Nexa jalan di lokal. Urutannya sudah disusun supaya tiap langkah bisa langsung dicoba.

---

## Checklist

| # | Item | Wajib? | Dipakai untuk |
|:--|:--|:--|:--|
| 1 | Gemini API key | Wajib | Penjelasan keputusan, chat, embedding |
| 2 | Project Supabase + migrasi | Wajib | Jurnal, prediksi, pencarian semantik |
| 3 | Wallet agen (private key testnet) | Wajib untuk trading | Swap, setor, tarik |
| 4 | WalletConnect project ID | Wajib untuk connect wallet | RainbowKit di frontend |
| 5 | MetaMask + BSC testnet + tBNB | Wajib untuk mencoba | Setor dana ke agen |
| 6 | Binance API key | Tidak perlu | Engine memakai endpoint publik |
| 7 | Foundry | Hanya jika deploy ulang kontrak | Kontrak identitas sudah ter-deploy |

---

## 1. Gemini API key

1. Buka https://aistudio.google.com/apikey lalu klik **Create API key**.
2. Taruh key-nya di `backend/.env`:

```env
GOOGLE_GEMINI_API_KEY=AIza...
# Kosongkan untuk memakai urutan default
GEMINI_MODEL=
```

**Urutan model default:**
1. `gemini-4-hydrogen`
2. `gemini-3.8-flash`
3. `gemini-3.5-flash`
4. `gemini-3.1-flash-lite`

**Tentang tier API:**
- `gemini-4-hydrogen` tersedia di tier gratis.
- `gemini-4-neon`, `-carbon`, dan `-argon` butuh tier berbayar. Di tier gratis ketiganya mengembalikan `RESOURCE_EXHAUSTED`.
- Embedding memakai `gemini-embedding-001`.

**Cek model yang tersedia untuk key kamu:**

```bash
curl -s -H "x-goog-api-key: $GOOGLE_GEMINI_API_KEY" \
  "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200"
```

---

## 2. Supabase

1. Buat project di https://supabase.com.
2. Buka **Settings → API**, lalu salin **Project URL** dan **anon public key** ke `backend/.env`:

```env
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGci...
```

3. Buka **SQL Editor** dan jalankan file berikut **sesuai urutan**:
   1. `backend/migrations/schema.sql`: tabel `transactions` (jurnal).
   2. `backend/migrations/paper-trading.sql`: tabel `paper_predictions` (rapor model).
   3. `backend/migrations/semantic-search.sql`: ekstensi `vector`, kolom embedding, dan fungsi `match_user_history` untuk chat.

Jika langkah 2 terlewat, halaman Journal akan menampilkan peringatan "Riwayat prediksi belum tersedia".

---

## 3. Wallet agen

Agen trading memakai wallet sendiri di backend, jadi trade tidak butuh popup wallet.

1. Buat wallet **baru khusus testnet**. Jangan pakai wallet yang berisi dana asli.
2. Isi `backend/.env`:

```env
AGENT_PRIVATE_KEY=0x...
AGENT_WALLET_ADDRESS=0x...
BSC_RPC_URL=https://data-seed-prebsc-1-s1.binance.org:8545
BSC_CHAIN_ID=97
PANCAKESWAP_ROUTER=0xD99D1c33F9fC3444f8101754aBC46c52416550D1
WBNB_ADDRESS=0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd
USDT_ADDRESS=0x337610d27c682E347C9cD60BD4b3b107C9d34dDd
```

3. Isi wallet agen dengan sedikit tBNB untuk gas (faucet, langkah 5) dan tUSDT sebagai modal beli, lewat tombol **Setor** di halaman Live agent.
4. Belum punya tUSDT? Pilih **Jual BNB** di panel Swap manual. Agen akan menukar sebagian tBNB-nya menjadi tUSDT.

Konvensinya: tUSDT adalah modal, tBNB adalah posisi. BUY = beli BNB dengan tUSDT, SELL = jual BNB ke tUSDT.

Jika `AGENT_PRIVATE_KEY` kosong, halaman Live agent menampilkan peringatan dan tombol trading dinonaktifkan.

---

## 4. WalletConnect project ID

1. Buat project di https://cloud.reown.com (dulu bernama WalletConnect Cloud).
2. Salin Project ID ke `frontend/.env.local`:

```env
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=...
```

---

## 5. MetaMask, BSC testnet, dan tBNB

1. Install MetaMask, lalu tambahkan BSC testnet lewat https://chainlist.org/chain/97, atau isi manual:

   | Field | Nilai |
   |:--|:--|
   | RPC | `https://data-seed-prebsc-1-s1.binance.org:8545` |
   | Chain ID | `97` |
   | Simbol | `tBNB` |
   | Explorer | `https://testnet.bscscan.com` |

2. Ambil tBNB gratis di https://www.bnbchain.org/en/testnet-faucet.

---

## 6. Binance (tidak perlu)

Engine memakai endpoint publik Binance (`/api/v3/klines`, `/api/v3/ticker/24hr`) dengan fallback ke `data-api.binance.vision` untuk jaringan yang memblokir `api.binance.com`. `BINANCE_API_KEY` di `engine/.env` boleh dikosongkan.

---

## 7. Kontrak identitas agen (opsional)

`NexaAgentIdentity` sudah ter-deploy di BSC testnet pada `0xD28C0817e9FD45cA99E1Ff154925c87a335e2F5a`. Deploy ulang hanya perlu jika kontraknya diubah.

```bash
# Install Foundry: https://book.getfoundry.sh/getting-started/installation
cd contracts
git submodule update --init --recursive   # forge-std + openzeppelin-contracts
cp .env.example .env                      # isi PRIVATE_KEY (tanpa 0x) dan BSC_TESTNET_RPC
source .env

forge build
forge script script/DeployAgentIdentity.s.sol:DeployAgentIdentity \
  --rpc-url bsc_testnet --broadcast

# Opsional: verifikasi di BscScan (butuh BSCSCAN_API_KEY)
forge verify-contract <ADDRESS> src/NexaAgentIdentity.sol:NexaAgentIdentity --chain 97
```

Simpan alamat hasil deploy di `frontend/.env.local` sebagai `NEXT_PUBLIC_NEXA_IDENTITY_ADDRESS`.

Untuk mendaftarkan agen, buka halaman Live agent lalu tekan **Daftarkan identitas agen** di panel Identitas on-chain. Alternatifnya, panggil `register(uri, agentWallet)` dari tab **Write contract** di BscScan.

---

## Ringkasan file env

| File | Wajib diisi | Opsional |
|:--|:--|:--|
| `backend/.env` | `GOOGLE_GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `AGENT_PRIVATE_KEY`, `AGENT_WALLET_ADDRESS` | `GEMINI_MODEL`, `PYTHON_ENGINE_URL` (default `http://localhost:3002`), `ALLOWED_ORIGINS` |
| `frontend/.env.local` | `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | `NEXT_PUBLIC_NEXA_IDENTITY_ADDRESS`, `NEXA_BACKEND_URL` (production) |
| `engine/.env` | — | `BINANCE_API_KEY`, `BINANCE_SECRET_KEY`, `CORS_ORIGINS` |
| `contracts/.env` | `PRIVATE_KEY` (hanya untuk deploy) | `BSCSCAN_API_KEY` |

Semua file `.env` sudah di-ignore oleh git. **Jangan pernah commit private key.**

---

## Urutan yang disarankan

```
1. Gemini API key                     → 2 menit
2. Supabase + 3 file migrasi          → 5 menit
3. Isi backend/.env + frontend/.env.local
4. Jalankan engine, backend, frontend (lihat README)
   → Overview, Quant lab, dan Ask Nexa sudah jalan
5. MetaMask + BSC testnet + tBNB      → 5 menit
6. Wallet agen + isi tBNB
   → Live agent dan Journal jalan penuh
```
