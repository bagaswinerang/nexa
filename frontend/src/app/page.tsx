"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import NexaLettermark from "@/components/brand/logo";
import LanguageSelector from "@/components/layout/language-selector";
import { fmtPct, fmtUsd, useTr } from "@/components/ui/kit";
import { useBnbTicker } from "@/hooks/use-bnb-ticker";
import { TRADING_UI_CONFIG } from "@/config/trading-config";
import { cn } from "@/lib/utils";

const GUARD = TRADING_UI_CONFIG.AI_GUARDRAIL;

export default function LandingPage() {
  const tr = useTr();

  const steps = [
    {
      title: tr("Read the market", "Baca pasar"),
      body: tr(
        "Hourly candles and 5m, 1h and 4h price changes for BNB/USDT from Binance, plus the Crypto Fear & Greed index.",
        "Candle per jam serta perubahan harga 5m, 1j, dan 4j BNB/USDT dari Binance, ditambah indeks Crypto Fear & Greed.",
      ),
    },
    {
      title: tr("Simulate 3,000 paths", "Simulasikan 3.000 jalur"),
      body: tr(
        "A Python engine runs Geometric Brownian Motion on recent volatility and reports the probability BNB closes higher in 24h.",
        "Engine Python menjalankan Geometric Brownian Motion dari volatilitas terkini dan menghitung peluang BNB ditutup lebih tinggi dalam 24 jam.",
      ),
    },
    {
      title: tr("Score seven factors", "Beri skor tujuh faktor"),
      body: tr(
        "Momentum (5m, 1h, 4h), RSI, volume, sentiment and the simulation are each scored from −1 to +1 and combined with fixed weights into one signal. It is plain arithmetic: the same inputs always give the same call.",
        "Momentum (5m, 1j, 4j), RSI, volume, sentimen, dan hasil simulasi masing-masing diberi skor −1 sampai +1, lalu digabung dengan bobot tetap menjadi satu sinyal. Murni aritmetika: input yang sama selalu menghasilkan keputusan yang sama.",
      ),
    },
    {
      title: tr("Check the guardrails", "Cek guardrail"),
      body: tr(
        `BUY or SELL only if the signal clears ${GUARD.ALPHA_ENTRY_THRESHOLD * 100} points, otherwise HOLD. At most one trade every ${GUARD.COOLDOWN_MINUTES} minutes, sized by signal strength and volatility and capped at 25% of the agent's funds. ${GUARD.GAS_RESERVE_BNB} tBNB is always kept for gas.`,
        `BUY atau SELL hanya jika sinyal melewati ${GUARD.ALPHA_ENTRY_THRESHOLD * 100} poin, selain itu HOLD. Maksimal satu trade tiap ${GUARD.COOLDOWN_MINUTES} menit, ukurannya mengikuti kekuatan sinyal dan volatilitas, dibatasi 25% dana agen. ${GUARD.GAS_RESERVE_BNB} tBNB selalu disisakan untuk gas.`,
      ),
    },
    {
      title: tr("Explain it", "Jelaskan"),
      body: tr(
        "Gemini 4 Hydrogen reads the numbers and writes a short note on the market regime and the risks. It cannot change the action; if Gemini is down, the trade logic still runs.",
        "Gemini 4 Hydrogen membaca angka-angkanya dan menulis catatan singkat soal kondisi pasar dan risikonya. Gemini tidak bisa mengubah aksi; jika Gemini mati, logika trade tetap berjalan.",
      ),
    },
    {
      title: tr("Swap on PancakeSwap", "Swap di PancakeSwap"),
      body: tr(
        "The agent's own signer wallet swaps tBNB ↔ tUSDT through the PancakeSwap V2 router on BSC testnet.",
        "Wallet signer milik agen menukar tBNB ↔ tUSDT lewat router PancakeSwap V2 di BSC testnet.",
      ),
    },
    {
      title: tr("Keep the receipt", "Simpan buktinya"),
      body: tr(
        "Each call is stored with its factor scores, explanation and BscScan hash, then graded against the Binance price a minute later, so accuracy is measured, not claimed.",
        "Setiap keputusan disimpan bersama skor faktor, penjelasan, dan hash BscScan, lalu dinilai terhadap harga Binance semenit kemudian, jadi akurasinya diukur, bukan diklaim.",
      ),
    },
  ];

  const surfaces = [
    {
      href: "/dashboard/live-agent",
      name: tr("Live agent", "Agen live"),
      body: tr(
        "Deposit test funds, run an analysis cycle, swap manually, and read the agent's decision log.",
        "Setor dana testnet, jalankan siklus analisis, swap manual, dan baca log keputusan agen.",
      ),
    },
    {
      href: "/dashboard/finance",
      name: tr("Journal", "Jurnal"),
      body: tr(
        "Every deposit, withdrawal and swap for your wallet, plus a scorecard of the model's past predictions.",
        "Semua setoran, penarikan, dan swap untuk wallet Anda, plus rapor prediksi model sebelumnya.",
      ),
    },
    {
      href: "/dashboard/quant",
      name: tr("Quant lab", "Lab kuant"),
      body: tr(
        "Run the Monte Carlo engine yourself for 1h to 24h horizons and inspect the percentile table.",
        "Jalankan sendiri engine Monte Carlo untuk horizon 1–24 jam dan lihat tabel persentilnya.",
      ),
    },
    {
      href: "/dashboard",
      name: tr("Ask Nexa", "Tanya Nexa"),
      body: tr(
        "A chat assistant that can pull live prices, run simulations and search your own trade history.",
        "Asisten chat yang bisa mengambil harga live, menjalankan simulasi, dan mencari riwayat trade Anda.",
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Nav */}
      <header className="border-b border-line">
        <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" aria-label="Nexa home">
            <NexaLettermark size={22} showWordmark />
          </Link>
          <div className="flex items-center gap-1 sm:gap-2">
            <a href="#how" className="btn-ghost btn-sm hidden sm:inline-flex">
              {tr("How it works", "Cara kerja")}
            </a>
            <a href="#product" className="btn-ghost btn-sm hidden sm:inline-flex">
              {tr("Product", "Produk")}
            </a>
            <LanguageSelector className="mx-1" />
            <Link href="/dashboard" className="btn-primary btn-sm">
              {tr("Open app", "Buka aplikasi")}
            </Link>
          </div>
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl gap-12 px-5 pb-20 pt-14 sm:px-8 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:pt-24">
        <div>
          <p className="text-sm text-ink-3">
            {tr("BNB Smart Chain testnet · hackathon build", "BNB Smart Chain testnet · versi hackathon")}
          </p>
          <h1 className="mt-4 max-w-xl text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
            {tr("A BNB trading agent that shows its work.", "Agen trading BNB yang menunjukkan cara kerjanya.")}
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-2">
            {tr(
              "Nexa scores BNB/USDT on seven market factors, including a 3,000-path Monte Carlo run, and only swaps on PancakeSwap when the combined signal clears its guardrails. Gemini writes up every call, and each one is stored with its numbers and a BscScan hash.",
              "Nexa memberi skor BNB/USDT dari tujuh faktor pasar, termasuk simulasi Monte Carlo 3.000 jalur, dan hanya swap di PancakeSwap jika sinyal gabungannya lolos guardrail. Gemini menuliskan penjelasan setiap keputusan, dan semuanya disimpan bersama angka dan hash BscScan.",
            )}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/dashboard/live-agent" className="btn-primary h-10 px-4">
              {tr("Try the live agent", "Coba agen live")}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="#how" className="btn-ghost h-10 px-4">
              {tr("How a trade is decided", "Bagaimana trade diputuskan")}
            </a>
          </div>
        </div>

        <LiveMarketPanel />
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-8 border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_1.6fr]">
          <div className="lg:sticky lg:top-10 lg:self-start">
            <h2 className="text-2xl font-semibold tracking-tight">
              {tr("How a trade is decided", "Bagaimana trade diputuskan")}
            </h2>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-2">
              {tr(
                "Seven steps, every cycle. Most cycles end in HOLD, which is the point: the agent is built to skip weak signals rather than trade on noise. The numeric model decides; the LLM only explains.",
                "Tujuh langkah di setiap siklus. Kebanyakan siklus berakhir HOLD, dan memang itu tujuannya: agen dibuat untuk melewatkan sinyal lemah, bukan trading karena noise. Model numerik yang memutuskan; LLM hanya menjelaskan.",
              )}
            </p>
          </div>
          <ol className="border-t border-line">
            {steps.map((step, index) => (
              <li
                key={step.title}
                className="grid grid-cols-[2.5rem_1fr] gap-x-4 border-b border-line py-5 sm:grid-cols-[3rem_12rem_1fr]"
              >
                <span className="num font-mono text-sm text-ink-3">{String(index + 1).padStart(2, "0")}</span>
                <h3 className="text-sm font-medium text-ink">{step.title}</h3>
                <p className="col-start-2 mt-1 text-sm leading-relaxed text-ink-2 sm:col-start-3 sm:mt-0">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Product surfaces */}
      <section id="product" className="scroll-mt-8 border-t border-line">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <h2 className="text-2xl font-semibold tracking-tight">{tr("In the app", "Di dalam aplikasi")}</h2>
          <div className="mt-8 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2">
            {surfaces.map((surface) => (
              <Link
                key={surface.name}
                href={surface.href}
                className="group flex flex-col justify-between gap-6 bg-canvas p-6 transition-colors hover:bg-panel"
              >
                <div>
                  <h3 className="text-base font-medium">{surface.name}</h3>
                  <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-2">{surface.body}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-sm text-ink-3 transition-colors group-hover:text-ink">
                  {tr("Open", "Buka")}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>

          <p className="mt-10 text-sm text-ink-3">
            {tr("Built with", "Dibangun dengan")} Next.js · Hono · FastAPI + NumPy · Gemini 4 Hydrogen · Supabase · Foundry ·
            PancakeSwap V2
          </p>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-sm text-ink-3 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex items-center gap-3">
            <NexaLettermark size={18} />
            <span>
              {tr(
                "Testnet only. tBNB and tUSDT have no monetary value. Not financial advice.",
                "Khusus testnet. tBNB dan tUSDT tidak bernilai uang. Bukan saran keuangan.",
              )}
            </span>
          </div>
          <div className="flex gap-5">
            <Link href="/dashboard" className="hover:text-ink">
              Dashboard
            </Link>
            <a href="https://testnet.bscscan.com" target="_blank" rel="noreferrer" className="hover:text-ink">
              BscScan
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function LiveMarketPanel() {
  const tr = useTr();
  const { ticker, failed } = useBnbTicker();

  const rangePosition =
    ticker && ticker.high > ticker.low
      ? Math.min(100, Math.max(0, ((ticker.price - ticker.low) / (ticker.high - ticker.low)) * 100))
      : 50;

  const rules = [
    [tr("Entry signal", "Sinyal masuk"), `≥ ${GUARD.ALPHA_ENTRY_THRESHOLD * 100} pts`],
    [tr("Cooldown", "Jeda"), `${GUARD.COOLDOWN_MINUTES} min`],
    [tr("Max size", "Ukuran maks."), tr("25% of funds", "25% dana")],
    [tr("Gas reserve", "Cadangan gas"), `${GUARD.GAS_RESERVE_BNB} tBNB`],
    [tr("Venue", "Tempat"), "PancakeSwap V2"],
  ];

  return (
    <div className="panel overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <span className="text-sm font-medium">BNB / USDT</span>
        <span className="text-xs text-ink-3">
          {failed && !ticker
            ? tr("Binance unreachable", "Binance tidak terjangkau")
            : ticker
              ? `Binance · ${ticker.updatedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`
              : tr("Loading…", "Memuat…")}
        </span>
      </div>

      <div className="px-5 pb-5 pt-4">
        <div className="flex items-baseline gap-3">
          <span className="num text-4xl font-medium tracking-tight">{ticker ? fmtUsd(ticker.price) : "—"}</span>
          {ticker && (
            <span className={cn("num text-sm", ticker.changePct >= 0 ? "text-up" : "text-down")}>
              {fmtPct(ticker.changePct)} 24h
            </span>
          )}
        </div>

        <div className="mt-5">
          <div className="relative h-1 rounded-full bg-line-strong">
            <span
              className="absolute top-1/2 h-3 w-[2px] -translate-y-1/2 bg-ink transition-[left] duration-500"
              style={{ left: `${rangePosition}%` }}
            />
          </div>
          <div className="num mt-2 flex justify-between text-xs text-ink-3">
            <span>
              {tr("24h low", "Terendah 24j")} {ticker ? fmtUsd(ticker.low) : "—"}
            </span>
            <span>
              {tr("high", "tertinggi")} {ticker ? fmtUsd(ticker.high) : "—"}
            </span>
          </div>
        </div>
      </div>

      <dl className="border-t border-line bg-canvas/40 px-5 py-3">
        <div className="mb-2 text-xs text-ink-3">{tr("Agent rules", "Aturan agen")}</div>
        {rules.map(([term, value]) => (
          <div key={term} className="flex justify-between py-1 text-sm">
            <dt className="text-ink-2">{term}</dt>
            <dd className="num font-mono text-[13px] text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
