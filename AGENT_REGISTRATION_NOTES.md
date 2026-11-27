# Catatan Registrasi Agen — Nexa

Status identitas on-chain Nexa Agent di BNB Chain, dan apa yang masih perlu dikerjakan.

---

## 1. Yang sudah ada

**Kontrak identitas:** [`contracts/src/NexaAgentIdentity.sol`](contracts/src/NexaAgentIdentity.sol)

- **Bentuk:** ERC-721 soulbound bernama `Nexa Autonomous Agent` (`NEXA-AGENT`), mengikuti ide ERC-8004 tentang agen yang bisa diverifikasi.
- **Satu identitas per owner:** `register` akan revert dengan `AlreadyRegistered` jika owner sudah punya identitas.
- **Tidak bisa dipindahtangankan:** semua transfer revert dengan `NonTransferable`.
- **Data yang disimpan:**
  - `agentOf[owner]` → `agentId`
  - `agentWallet[agentId]` → wallet signer agen
  - `tokenURI(agentId)` → URI metadata
- **Fungsi:** `register(uri, wallet)`, `setAgentURI`, `setAgentWallet`, `agentInfo`, `totalAgents`.
- **Event:** `AgentRegistered`, `AgentWalletUpdated`, `AgentURIUpdated`.

**Deployment (BSC testnet, chain 97):**
- Alamat kontrak: `0xD28C0817e9FD45cA99E1Ff154925c87a335e2F5a`
- Script deploy: [`contracts/script/DeployAgentIdentity.s.sol`](contracts/script/DeployAgentIdentity.s.sol)
- Catatan broadcast: `contracts/broadcast/DeployAgentIdentity.s.sol/97/`

**Wallet signer agen:** dikonfigurasi di `backend/.env` lewat `AGENT_PRIVATE_KEY` dan `AGENT_WALLET_ADDRESS`. Wallet ini yang mengeksekusi swap di PancakeSwap V2.

---

## 2. Cara mendaftarkan agen sekarang

Dashboard belum punya tombol registrasi, jadi pendaftaran dilakukan langsung ke kontrak.

1. Siapkan metadata agen sebagai JSON di IPFS atau URL HTTPS statis. Contoh:

```json
{
  "name": "Nexa Quant Agent",
  "description": "BNB/USDT agent on BSC testnet. Deterministic 7-factor signal; Gemini explains, never decides.",
  "strategy": "quant-v3",
  "pair": "BNB/USDT",
  "venue": "PancakeSwap V2",
  "agent_wallet": "0x...",
  "identity_contract": "0xD28C0817e9FD45cA99E1Ff154925c87a335e2F5a"
}
```

2. Buka kontraknya di BscScan testnet, masuk ke **Write contract**, lalu **Connect to Web3** dengan wallet owner.
3. Panggil `register(uri, wallet)`. Isi `uri` dengan link metadata dan `wallet` dengan alamat wallet signer agen. Jika diisi `0x0`, wallet default-nya `msg.sender`.
4. Cek hasilnya lewat `agentOf(owner)` dan `agentInfo(agentId)`.

---

## 3. Yang belum dikerjakan

- **Tombol registrasi di dashboard.** Hook [`frontend/src/hooks/use-nexa-contract.ts`](frontend/src/hooks/use-nexa-contract.ts) dan `NEXT_PUBLIC_NEXA_IDENTITY_ADDRESS` sudah ada, tapi belum dipakai di halaman mana pun. Perlu dicek dulu apakah ABI di `frontend/src/lib/contracts.ts` sudah cocok dengan `NexaAgentIdentity` sebelum dipakai.
- **Menampilkan identitas di UI.** Misalnya `agentId` dan link ke NFT-nya di halaman Live agent.
- **Kontrak jurnal on-chain.** Belum ada. Jurnal saat ini disimpan di Supabase, dan setiap swap atau setoran on-chain tetap punya hash BscScan sebagai bukti.
- **Mainnet.** Ganti `BSC_CHAIN_ID=56`, RPC, router, dan alamat token, lalu deploy ulang kontraknya.

---

## 4. Env terkait

```env
# backend/.env
AGENT_PRIVATE_KEY=0x...        # wallet signer agen (khusus testnet)
AGENT_WALLET_ADDRESS=0x...
BSC_CHAIN_ID=97                # 97 testnet / 56 mainnet
BSC_RPC_URL=https://data-seed-prebsc-1-s1.binance.org:8545

# frontend/.env.local
NEXT_PUBLIC_NEXA_IDENTITY_ADDRESS=0xD28C0817e9FD45cA99E1Ff154925c87a335e2F5a

# contracts/.env (hanya untuk deploy)
PRIVATE_KEY=                   # tanpa 0x
BSC_TESTNET_RPC=https://data-seed-prebsc-1-s1.binance.org:8545
BSCSCAN_API_KEY=
```
