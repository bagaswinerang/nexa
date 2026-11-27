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

## 2. Cara mendaftarkan agen

**Dari dashboard (disarankan):**
1. Hubungkan wallet di BSC testnet (chain 97) yang punya sedikit tBNB untuk gas.
2. Buka halaman **Live agent**, lalu tekan **Daftarkan identitas agen** di panel *Identitas on-chain*.
3. Konfirmasi di wallet. Setelah blok terkonfirmasi, panel menampilkan `#agentId`, wallet agen, dan link ke NFT-nya di BscScan.

**Yang dikirim ke kontrak:** `register(uri, agentWallet)`.
- `agentWallet` = signer agen dari backend.
- `uri` = metadata JSON sebagai `data:application/json;base64,...`, berisi nama, deskripsi strategi, pair, venue, owner, dan wallet agen.

Metadata ini tersimpan langsung di kontrak, jadi tidak perlu IPFS. Kodenya ada di [`frontend/src/hooks/use-nexa-contract.ts`](frontend/src/hooks/use-nexa-contract.ts).

**Lewat BscScan (alternatif):** buka kontrak, masuk ke **Write contract**, lalu **Connect to Web3** dan panggil `register(uri, wallet)`. Cek hasilnya dengan `agentOf(owner)` dan `agentInfo(agentId)`.

Per pengecekan terakhir, `totalAgents()` masih `0`.

---

## 3. Yang belum dikerjakan

- **Mengubah URI atau wallet dari dashboard.** `setAgentURI` dan `setAgentWallet` sudah ada di ABI, tapi belum ada tombolnya.
- **Kontrak jurnal on-chain.** Belum ada. Jurnal disimpan di Supabase, dan setiap swap atau setoran on-chain tetap punya hash BscScan sebagai bukti.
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
NEXT_PUBLIC_NEXA_IDENTITY_ADDRESS=0xD28C0817e9FD45cA99E1Ff154925c87a335e2F5a   # juga default-nya jika dikosongkan

# contracts/.env (hanya untuk deploy)
PRIVATE_KEY=                   # tanpa 0x
BSC_TESTNET_RPC=https://data-seed-prebsc-1-s1.binance.org:8545
BSCSCAN_API_KEY=
```
