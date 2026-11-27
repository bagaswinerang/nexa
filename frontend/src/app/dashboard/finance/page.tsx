"use client";

import { useEffect, useMemo, useState } from "react";
import { useAccount } from "wagmi";
import { ExternalLink, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { useLanguage } from "@/components/layout/language-provider";
import {
  Badge,
  Callout,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  Panel,
  Segmented,
  Stat,
  StatRow,
  StatusDot,
  fmtPct,
  fmtSignedUsd,
  fmtUsd,
  shortHash,
  toneOf,
  useTr,
} from "@/components/ui/kit";
import {
  createTransaction,
  deleteTransaction,
  getPaperPredictions,
  getTransactions,
  type PaperPrediction,
  type Transaction,
} from "@/lib/api";
import {
  cleanLedgerNote,
  explorerTxUrl,
  isTxHash,
  ledgerKind,
  ledgerLabel,
  ledgerSign,
  ledgerTone,
} from "@/lib/ledger";
import { cn } from "@/lib/utils";

const CATEGORIES = ["Trade Profit", "Trade Loss", "Deposit", "Withdrawal", "Trading Fee", "Staking Yield"];
const COMMON_PAIRS = ["BNB/USDT", "BTC/USDT", "ETH/USDT", "SOL/USDT", "USDT"];
type Filter = "all" | "trades" | "deposit" | "withdrawal";

/** PnL of a settled prediction, using the same rules the backend grader uses. */
function predictionOutcome(prediction: PaperPrediction) {
  const isManual = prediction.model_version === "manual" || prediction.summary?.startsWith("[Manual Swap]");
  const hasPrices = prediction.settlement_price !== null && prediction.entry_price !== null;
  const priceDiff = hasPrices
    ? Number((Number(prediction.settlement_price) - Number(prediction.entry_price)).toFixed(2))
    : 0;
  const pnl = !hasPrices
    ? Number(prediction.simulated_pnl_usdt) || 0
    : isManual
      ? priceDiff
      : prediction.action === "SELL"
        ? -priceDiff
        : priceDiff;
  const correct = isManual
    ? priceDiff >= 0
    : prediction.action === "BUY"
      ? priceDiff > 0
      : prediction.action === "SELL"
        ? priceDiff < 0
        : priceDiff >= 0;
  return { isManual, pnl, correct };
}

export default function FinancePage() {
  const { language } = useLanguage();
  const tr = useTr();
  const { isConnected, address } = useAccount();
  const targetWallet = address ? address.toLowerCase() : "";

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [paperPredictions, setPaperPredictions] = useState<PaperPrediction[]>([]);
  const [paperError, setPaperError] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [dbConnected, setDbConnected] = useState<boolean | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Transaction | null>(null);
  const [newTx, setNewTx] = useState({ category: "Trade Profit", amount: "", pair: "BNB/USDT", note: "" });

  const fetchLedger = async (showLoading = true) => {
    if (!targetWallet) {
      setTransactions([]);
      setPaperPredictions([]);
      setPaperError(false);
      setDbConnected(null);
      return;
    }
    if (showLoading) setIsLoading(true);
    setIsRefreshing(true);
    try {
      let predictionFailed = false;
      const [res, paper] = await Promise.all([
        getTransactions(targetWallet, 100),
        getPaperPredictions(targetWallet, 100).catch(() => {
          predictionFailed = true;
          return { predictions: [] as PaperPrediction[] };
        }),
      ]);
      setDbConnected(true);
      setPaperPredictions(paper.predictions);
      setPaperError(predictionFailed);
      setTransactions(res.transactions ?? []);
    } catch (err) {
      console.error("Could not fetch transactions:", err);
      setDbConnected(false);
      setTransactions([]);
      setPaperPredictions([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    void fetchLedger(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetWallet]);

  /* ── derived figures ── */
  const sum = (categories: string[]) =>
    transactions.filter((t) => categories.includes(t.category)).reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const totalDeposit = sum(["Deposit"]);
  const totalWithdrawal = sum(["Withdrawal"]);
  const netPnL = sum(["Trade Profit", "Staking Yield"]) - sum(["Trade Loss", "Trading Fee"]);
  const activeBalance = totalDeposit - totalWithdrawal + netPnL;
  const winCount = transactions.filter((t) => t.category === "Trade Profit").length;
  const lossCount = transactions.filter((t) => t.category === "Trade Loss").length;
  const winRate = winCount + lossCount > 0 ? (winCount / (winCount + lossCount)) * 100 : null;

  const settled = paperPredictions.filter((p) => p.settled_at);
  const settledTrades = settled.filter((p) => p.action !== "HOLD");
  const paperNetPnl = settledTrades.reduce((s, p) => s + predictionOutcome(p).pnl, 0);
  const paperAccuracy = settledTrades.length
    ? (settledTrades.filter((p) => p.direction_correct).length / settledTrades.length) * 100
    : null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((tx) => {
      const kind = ledgerKind(tx.category);
      const matchesFilter =
        filter === "all" ||
        (filter === "trades" && (tx.category === "Trade Profit" || tx.category === "Trade Loss" || kind === "swap")) ||
        (filter === "deposit" && kind === "deposit") ||
        (filter === "withdrawal" && kind === "withdrawal");
      const matchesQuery =
        !q ||
        tx.category.toLowerCase().includes(q) ||
        String(tx.note || "").toLowerCase().includes(q) ||
        String(tx.pair || "").toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [transactions, filter, query]);

  /* ── mutations ── */
  const handleAdd = async () => {
    const amount = parseFloat(newTx.amount);
    if (!amount || !targetWallet) return;
    const isIncome = ["Trade Profit", "Deposit", "Staking Yield"].includes(newTx.category);
    const optimistic: Transaction = {
      id: `tx-${Date.now()}`,
      user_address: targetWallet,
      category: newTx.category,
      amount,
      is_income: isIncome,
      pair: newTx.pair,
      note: newTx.note || ledgerLabel(newTx.category, "en"),
      created_at: new Date().toISOString(),
    };
    setTransactions((prev) => [optimistic, ...prev]);
    setShowAdd(false);
    setNewTx({ category: "Trade Profit", amount: "", pair: "BNB/USDT", note: "" });

    try {
      const res = await createTransaction({
        user_address: targetWallet,
        amount,
        category: optimistic.category,
        note: optimistic.note,
        is_income: isIncome,
        pair: optimistic.pair,
      });
      if (res.transaction) {
        setTransactions((prev) => prev.map((t) => (t.id === optimistic.id ? res.transaction : t)));
      }
    } catch (err) {
      console.error("Failed to save entry:", err);
      setTransactions((prev) => prev.filter((t) => t.id !== optimistic.id));
    }
  };

  const handleDelete = async (tx: Transaction) => {
    setPendingDelete(null);
    setTransactions((prev) => prev.filter((t) => t.id !== tx.id));
    if (!tx.id.startsWith("tx-")) {
      try {
        await deleteTransaction(tx.id);
      } catch (err) {
        console.error("Failed to delete entry:", err);
        void fetchLedger(false);
      }
    }
  };

  const dateFmt = (iso: string, withTime = false) =>
    new Date(iso).toLocaleString(language === "id" ? "id-ID" : "en-US", {
      day: "numeric",
      month: "short",
      year: withTime ? undefined : "numeric",
      hour: withTime ? "2-digit" : undefined,
      minute: withTime ? "2-digit" : undefined,
    });

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Journal", "Jurnal")}
        description={tr(
          "Capital movements and trades for your wallet, and how the model's past calls actually played out.",
          "Pergerakan modal dan trade untuk wallet Anda, serta hasil nyata dari keputusan model sebelumnya.",
        )}
        actions={
          <>
            {targetWallet && (
              <button
                type="button"
                onClick={() => void fetchLedger(false)}
                disabled={isRefreshing}
                className="btn-ghost btn-sm"
              >
                <RefreshCw className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")} />
                {tr("Refresh", "Muat ulang")}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              disabled={!targetWallet}
              className="btn-primary btn-sm"
            >
              <Plus className="h-3.5 w-3.5" />
              {tr("Add entry", "Tambah entri")}
            </button>
          </>
        }
      />

      {!isConnected && (
        <Callout tone="info">
          {tr("Connect a wallet to load its journal.", "Hubungkan wallet untuk memuat jurnalnya.")}
        </Callout>
      )}
      {dbConnected === false && (
        <Callout tone="down" action={<button className="btn-secondary btn-sm" onClick={() => void fetchLedger()}>{tr("Retry", "Coba lagi")}</button>}>
          {tr("Couldn't reach the journal database. Is the backend running?", "Tidak bisa terhubung ke database jurnal. Apakah backend berjalan?")}
        </Callout>
      )}

      <StatRow>
        <Stat
          label={tr("Balance", "Saldo")}
          value={fmtUsd(activeBalance)}
          hint={tr("deposits − withdrawals + PnL", "setoran − penarikan + PnL")}
        />
        <Stat
          label={tr("Realised PnL", "PnL terealisasi")}
          value={fmtSignedUsd(netPnL)}
          valueTone={toneOf(netPnL)}
          hint={
            winRate === null
              ? tr("no closed trades", "belum ada trade ditutup")
              : `${winRate.toFixed(1)}% win · ${winCount}W ${lossCount}L`
          }
        />
        <Stat label={tr("Deposited", "Disetor")} value={fmtUsd(totalDeposit)} />
        <Stat label={tr("Withdrawn", "Ditarik")} value={fmtUsd(totalWithdrawal)} />
      </StatRow>

      {/* Ledger */}
      <Panel
        title={tr("Entries", "Entri")}
        meta={
          dbConnected ? (
            <StatusDot tone="up">
              {filtered.length} / {transactions.length}
            </StatusDot>
          ) : undefined
        }
        bodyClassName="p-0"
      >
        <div className="flex flex-col gap-3 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <Segmented<Filter>
            label={tr("Filter entries", "Filter entri")}
            size="sm"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: tr("All", "Semua") },
              { value: "trades", label: tr("Trades", "Trade") },
              { value: "deposit", label: tr("Deposits", "Setoran") },
              { value: "withdrawal", label: tr("Withdrawals", "Penarikan") },
            ]}
          />
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr("Search note, pair, category", "Cari catatan, pair, kategori")}
              aria-label={tr("Search entries", "Cari entri")}
              className="field h-8 pl-8 text-[13px]"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-px p-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-10 animate-pulse rounded bg-raised/60" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            className="px-4"
            title={
              transactions.length === 0
                ? tr("No entries yet", "Belum ada entri")
                : tr("Nothing matches this filter", "Tidak ada yang cocok dengan filter ini")
            }
            description={
              transactions.length === 0
                ? tr(
                    "Deposits and swaps from the live agent are recorded automatically. You can also add an entry by hand.",
                    "Setoran dan swap dari agen live tercatat otomatis. Anda juga bisa menambah entri manual.",
                  )
                : undefined
            }
          />
        ) : (
          <>
            {/* Mobile list */}
            <ul className="md:hidden">
              {filtered.map((tx) => {
                const kind = ledgerKind(tx.category);
                const tone = ledgerTone[kind];
                return (
                  <li key={tx.id} className="flex items-start justify-between gap-3 border-b border-line/60 px-4 py-3 last:border-b-0">
                    <div className="min-w-0">
                      <div className="truncate text-sm text-ink">{cleanLedgerNote(tx.note) || ledgerLabel(tx.category, language)}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-3">
                        <Badge tone={tone}>{ledgerLabel(tx.category, language)}</Badge>
                        <span>{tx.pair || "BNB/USDT"}</span>
                        <span>{dateFmt(tx.created_at)}</span>
                        {isTxHash(tx.tx_hash) && (
                          <a href={explorerTxUrl(tx.tx_hash, tx.pair)} target="_blank" rel="noreferrer" className="font-mono hover:text-ink">
                            {shortHash(tx.tx_hash)}
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className={cn("num text-sm", tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-ink")}>
                        {ledgerSign(kind)}
                        {fmtUsd(Number(tx.amount))}
                      </span>
                      <button type="button" onClick={() => setPendingDelete(tx)} className="icon-btn h-7 w-7" aria-label={tr("Delete entry", "Hapus entri")}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="pl-4">{tr("Date", "Tanggal")}</th>
                    <th>{tr("Note", "Catatan")}</th>
                    <th>{tr("Type", "Jenis")}</th>
                    <th>Pair</th>
                    <th>{tr("Transaction", "Transaksi")}</th>
                    <th className="text-right">{tr("Amount", "Jumlah")}</th>
                    <th className="w-10 pr-4" aria-label={tr("Actions", "Aksi")} />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((tx) => {
                    const kind = ledgerKind(tx.category);
                    const tone = ledgerTone[kind];
                    return (
                      <tr key={tx.id} className="group">
                        <td className="num whitespace-nowrap pl-4 text-ink-3">{dateFmt(tx.created_at)}</td>
                        <td className="max-w-[320px]">
                          <div className="truncate text-ink" title={cleanLedgerNote(tx.note)}>
                            {cleanLedgerNote(tx.note) || "—"}
                          </div>
                        </td>
                        <td>
                          <Badge tone={tone}>{ledgerLabel(tx.category, language)}</Badge>
                        </td>
                        <td className="whitespace-nowrap text-ink-2">{tx.pair || "BNB/USDT"}</td>
                        <td>
                          {isTxHash(tx.tx_hash) ? (
                            <a
                              href={explorerTxUrl(tx.tx_hash, tx.pair)}
                              target="_blank"
                              rel="noreferrer"
                              title={tx.tx_hash}
                              className="inline-flex items-center gap-1 font-mono text-xs text-ink-2 hover:text-ink"
                            >
                              {shortHash(tx.tx_hash, 8, 6)}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <span className="text-xs text-ink-3">{tr("off-chain", "off-chain")}</span>
                          )}
                        </td>
                        <td className={cn("num whitespace-nowrap text-right", tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-ink")}>
                          {ledgerSign(kind)}
                          {fmtUsd(Number(tx.amount))}
                        </td>
                        <td className="pr-4 text-right">
                          <button
                            type="button"
                            onClick={() => setPendingDelete(tx)}
                            className="icon-btn h-7 w-7 opacity-0 focus:opacity-100 group-hover:opacity-100"
                            aria-label={tr("Delete entry", "Hapus entri")}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Panel>

      {/* Model scorecard */}
      <Panel
        title={tr("Model scorecard", "Rapor model")}
        meta={tr("each call graded against Binance one minute later", "setiap keputusan dinilai terhadap Binance semenit kemudian")}
        bodyClassName="p-0"
      >
        <div className="grid grid-cols-2 gap-4 border-b border-line px-4 py-4 sm:grid-cols-4">
          <Stat label={tr("Settled", "Selesai")} value={String(settled.length)} hint={`${paperPredictions.length - settled.length} ${tr("pending", "menunggu")}`} />
          <Stat
            label={tr("Took a position", "Mengambil posisi")}
            value={String(settledTrades.length)}
            hint={settled.length ? `${((settledTrades.length / settled.length) * 100).toFixed(0)}% ${tr("of calls", "dari keputusan")}` : undefined}
          />
          <Stat label={tr("Direction right", "Arah benar")} value={paperAccuracy === null ? "—" : `${paperAccuracy.toFixed(1)}%`} />
          <Stat label={tr("Simulated PnL", "PnL simulasi")} value={fmtSignedUsd(paperNetPnl)} valueTone={toneOf(paperNetPnl)} />
        </div>

        {paperError && (
          <div className="px-4 pt-4">
            <Callout tone="warn">
              {tr(
                "Prediction history isn't available. Run backend/migrations/paper-trading.sql on Supabase to enable it.",
                "Riwayat prediksi belum tersedia. Jalankan backend/migrations/paper-trading.sql di Supabase untuk mengaktifkannya.",
              )}
            </Callout>
          </div>
        )}

        {paperPredictions.length === 0 ? (
          <EmptyState
            className="px-4"
            title={tr("No predictions stored", "Belum ada prediksi tersimpan")}
            description={tr(
              "Each analysis cycle on the live agent page stores one prediction here.",
              "Setiap siklus analisis di halaman agen live menyimpan satu prediksi di sini.",
            )}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[860px]">
              <thead>
                <tr>
                  <th className="pl-4">{tr("Time", "Waktu")}</th>
                  <th>{tr("Call", "Keputusan")}</th>
                  <th className="text-right">{tr("Signal P(up)", "Sinyal P(naik)")}</th>
                  <th className="text-right">MC P(up)</th>
                  <th className="text-right">5m</th>
                  <th>Fear & Greed</th>
                  <th className="text-right">{tr("Entry → settle", "Masuk → hasil")}</th>
                  <th>{tr("Result", "Hasil")}</th>
                  <th className="pr-4 text-right">PnL</th>
                </tr>
              </thead>
              <tbody>
                {paperPredictions.map((p) => {
                  const pending = !p.settled_at;
                  const { isManual, pnl, correct } = predictionOutcome(p);
                  const factors = p.gemini_factor_scores;
                  return (
                    <tr key={p.id}>
                      <td className="num whitespace-nowrap pl-4 text-ink-3">{dateFmt(p.predicted_at, true)}</td>
                      <td className="whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <Badge tone={p.action === "BUY" ? "up" : p.action === "SELL" ? "down" : "neutral"}>{p.action}</Badge>
                          {isManual ? (
                            <span className="text-xs text-ink-3">{tr("manual", "manual")}</span>
                          ) : (
                            <span
                              className="num text-xs text-ink-3"
                              title={
                                factors?.momentum_5m !== undefined
                                  ? `5m ${factors.momentum_5m.toFixed(2)} · RSI ${factors.rsi?.toFixed(2) ?? "—"} · Vol ${factors.volume?.toFixed(2) ?? "—"} · F&G ${factors.sentiment?.toFixed(2) ?? "—"} · MC ${factors.monte_carlo_24h?.toFixed(2) ?? "—"}`
                                  : undefined
                              }
                            >
                              {Number(p.confidence).toFixed(0)}%
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="num text-right text-ink-2">{Number(p.gemini_up_probability).toFixed(1)}%</td>
                      <td className="num text-right text-ink-2">{(Number(p.monte_carlo_probability_up) * 100).toFixed(1)}%</td>
                      <td className={cn("num text-right", toneOf(Number(p.change_5m_pct)) === "down" ? "text-down" : "text-ink-2")}>
                        {fmtPct(Number(p.change_5m_pct), 3)}
                      </td>
                      <td className="whitespace-nowrap text-ink-2">
                        {p.fear_greed_index === null ? "—" : `${p.fear_greed_index} ${p.fear_greed_label || ""}`}
                      </td>
                      <td className="num whitespace-nowrap text-right text-ink-2">
                        {fmtUsd(Number(p.entry_price))}
                        {p.settlement_price !== null && <span className="text-ink-3"> → {fmtUsd(Number(p.settlement_price))}</span>}
                      </td>
                      <td>
                        {pending ? (
                          <Badge tone="warn">{tr("Pending", "Menunggu")}</Badge>
                        ) : (
                          <Badge tone={correct ? "up" : "down"}>{correct ? tr("Right", "Tepat") : tr("Wrong", "Meleset")}</Badge>
                        )}
                      </td>
                      <td className={cn("num pr-4 text-right", pending ? "text-ink-3" : pnl >= 0 ? "text-up" : "text-down")}>
                        {pending ? "—" : fmtSignedUsd(pnl)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="border-t border-line px-4 py-3 text-xs leading-relaxed text-ink-3">
          {tr(
            "Each signal is graded as a 1 BNB position valued in USDT at prediction time, settled against the Binance price one minute later with 0.3% round-trip fees. It measures accuracy; it is not a portfolio balance or an on-chain trade.",
            "Setiap sinyal dinilai sebagai posisi 1 BNB (dalam USDT saat prediksi), diselesaikan terhadap harga Binance semenit kemudian dengan biaya round-trip 0,3%. Ini ukuran akurasi, bukan saldo portofolio atau transaksi on-chain.",
          )}
        </p>
      </Panel>

      {/* Add entry */}
      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title={tr("Add journal entry", "Tambah entri jurnal")}
        description={tr(
          "For activity that happened outside Nexa. Agent swaps and deposits are recorded automatically.",
          "Untuk aktivitas di luar Nexa. Swap dan setoran agen tercatat otomatis.",
        )}
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setShowAdd(false)}>
              {tr("Cancel", "Batal")}
            </button>
            <button type="button" className="btn-primary" onClick={handleAdd} disabled={!parseFloat(newTx.amount)}>
              {tr("Save entry", "Simpan entri")}
            </button>
          </>
        }
      >
        <Field label={tr("Type", "Jenis")}>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={newTx.category === cat}
                onClick={() => setNewTx({ ...newTx, category: cat })}
                className={cn(
                  "h-8 rounded border px-2 text-[13px] transition-colors",
                  newTx.category === cat
                    ? "border-ink-3 bg-raised text-ink"
                    : "border-line-strong text-ink-2 hover:border-ink-3 hover:text-ink",
                )}
              >
                {ledgerLabel(cat, language)}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Pair" htmlFor="entry-pair">
            <select
              id="entry-pair"
              value={newTx.pair}
              onChange={(e) => setNewTx({ ...newTx, pair: e.target.value })}
              className="field"
            >
              {COMMON_PAIRS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </Field>
          <Field label={tr("Amount (USDT)", "Jumlah (USDT)")} htmlFor="entry-amount">
            <input
              id="entry-amount"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={newTx.amount}
              onChange={(e) => setNewTx({ ...newTx, amount: e.target.value })}
              placeholder="0.00"
              className="field num"
            />
          </Field>
        </div>
        <Field label={tr("Note (optional)", "Catatan (opsional)")} htmlFor="entry-note">
          <input
            id="entry-note"
            type="text"
            value={newTx.note}
            onChange={(e) => setNewTx({ ...newTx, note: e.target.value })}
            placeholder={tr("e.g. Closed BNB long at resistance", "mis. Tutup long BNB di resistance")}
            className="field"
          />
        </Field>
      </Modal>

      {/* Delete confirm */}
      <Modal
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        title={tr("Delete this entry?", "Hapus entri ini?")}
        description={
          pendingDelete && isTxHash(pendingDelete.tx_hash)
            ? tr(
                "This removes it from the Nexa journal only. The on-chain transaction stays on BscScan.",
                "Ini hanya menghapus dari jurnal Nexa. Transaksi on-chain tetap ada di BscScan.",
              )
            : tr("This can't be undone.", "Tindakan ini tidak bisa dibatalkan.")
        }
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setPendingDelete(null)}>
              {tr("Cancel", "Batal")}
            </button>
            <button
              type="button"
              className="btn bg-down text-white hover:bg-down/90"
              onClick={() => pendingDelete && void handleDelete(pendingDelete)}
            >
              {tr("Delete", "Hapus")}
            </button>
          </>
        }
      />
    </div>
  );
}
