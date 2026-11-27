"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAccount } from "wagmi";
import { ArrowUpRight, Loader2, Sparkles } from "lucide-react";
import { useLanguage } from "@/components/layout/language-provider";
import {
  Badge,
  Callout,
  EmptyState,
  PageHeader,
  Panel,
  Stat,
  StatRow,
  fmtNum,
  fmtPct,
  fmtSignedUsd,
  fmtUsd,
  shortHash,
  toneOf,
  useTr,
} from "@/components/ui/kit";
import { useBnbTicker } from "@/hooks/use-bnb-ticker";
import {
  getLiveBalances,
  getTradingRecommendation,
  getTransactionSummary,
  getTransactions,
  type LiveBalancesResponse,
  type TradeRecommendation,
  type Transaction,
  type TransactionSummary,
} from "@/lib/api";
import { cleanLedgerNote, ledgerKind, ledgerLabel, ledgerSign, ledgerTone } from "@/lib/ledger";
import { cn } from "@/lib/utils";

export default function DashboardPage() {
  const { address, isConnected } = useAccount();
  const { language } = useLanguage();
  const tr = useTr();
  const { ticker, failed } = useBnbTicker();

  const [summary, setSummary] = useState<TransactionSummary | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [recommendation, setRecommendation] = useState<TradeRecommendation | null>(null);
  const [loading, setLoading] = useState(false);
  const [signalLoading, setSignalLoading] = useState(false);
  const [signalError, setSignalError] = useState(false);
  const [agentBalances, setAgentBalances] = useState<LiveBalancesResponse | null>(null);

  // Agent balances are a cheap on-chain read; no model call involved.
  useEffect(() => {
    getLiveBalances()
      .then(setAgentBalances)
      .catch(() => setAgentBalances(null));
  }, []);

  useEffect(() => {
    if (!address || !isConnected) {
      setSummary(null);
      setTransactions([]);
      setRecommendation(null);
      setSignalError(false);
      return;
    }
    const wallet = address.toLowerCase();
    let cancelled = false;
    setLoading(true);
    setRecommendation(null);
    setSignalError(false);

    void Promise.all([
      getTransactionSummary(wallet).catch(() => null),
      getTransactions(wallet, 6).catch(() => ({ transactions: [] as Transaction[] })),
    ]).then(([nextSummary, nextTransactions]) => {
      if (cancelled) return;
      setSummary(nextSummary);
      setTransactions(nextTransactions.transactions);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [address, isConnected]);

  // Calls Gemini, so it only runs when the user asks for it.
  const requestCall = async () => {
    if (!address) return;
    setSignalLoading(true);
    setSignalError(false);
    try {
      const result = await getTradingRecommendation(address.toLowerCase());
      setRecommendation(result.recommendation);
    } catch {
      setSignalError(true);
    } finally {
      setSignalLoading(false);
    }
  };

  const signal = recommendation?.signal.alpha ?? null;
  const actionTone =
    recommendation?.action === "BUY" ? "up" : recommendation?.action === "SELL" ? "down" : "neutral";

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Overview", "Ringkasan")}
        description={
          isConnected && address
            ? tr(`Wallet ${shortHash(address)}`, `Wallet ${shortHash(address)}`)
            : tr(
                "Live market data is shown below. Connect a wallet to load your balance, journal and the agent's current call.",
                "Data pasar live ada di bawah. Hubungkan wallet untuk memuat saldo, jurnal, dan keputusan agen saat ini.",
              )
        }
      />

      <StatRow>
        <Stat
          label="BNB / USDT"
          value={ticker ? fmtUsd(ticker.price) : "—"}
          delta={ticker ? `${fmtPct(ticker.changePct)} 24h` : undefined}
          deltaTone={toneOf(ticker?.changePct)}
          hint={failed && !ticker ? tr("Binance unreachable", "Binance tidak terjangkau") : "Binance"}
        />
        <Stat
          label={tr("Agent signal", "Sinyal agen")}
          value={signalLoading ? "…" : signal === null ? "—" : `${signal >= 0 ? "+" : "−"}${Math.abs(signal * 100).toFixed(1)}`}
          unit={signal === null ? undefined : "pts"}
          delta={recommendation?.action}
          deltaTone={actionTone}
          hint={
            signalLoading
              ? tr("Computing…", "Menghitung…")
              : recommendation
                ? `${recommendation.confidence.toFixed(0)}% ${tr("confidence", "keyakinan")}`
                : signalError
                  ? tr("Request failed", "Permintaan gagal")
                  : isConnected
                    ? tr("Not requested yet", "Belum diminta")
                    : tr("Connect wallet", "Hubungkan wallet")
          }
        />
        <Stat
          label={tr("Agent wallet", "Wallet agen")}
          value={agentBalances ? fmtNum(agentBalances.usdt_balance, 2) : "—"}
          unit="tUSDT"
          hint={agentBalances ? `${fmtNum(agentBalances.bnb_balance, 4)} tBNB` : undefined}
        />
        <Stat
          label={tr("Your capital", "Modal Anda")}
          value={summary ? fmtUsd(summary.active_balance ?? summary.balance ?? 0) : "—"}
          delta={summary?.net_pnl !== undefined ? `${fmtSignedUsd(summary.net_pnl)} PnL` : undefined}
          deltaTone={toneOf(summary?.net_pnl)}
          hint={loading ? tr("Loading…", "Memuat…") : undefined}
        />
      </StatRow>

      {!isConnected && (
        <Callout tone="info">
          {tr(
            "Nexa runs on BSC testnet. You'll need a wallet on chain 97 with some test BNB from the faucet.",
            "Nexa berjalan di BSC testnet. Anda butuh wallet di chain 97 dengan sedikit BNB testnet dari faucet.",
          )}
        </Callout>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Panel
          title={tr("Current signal", "Sinyal saat ini")}
          meta={recommendation ? new Date(recommendation.timestamp).toLocaleTimeString() : undefined}
          actions={
            <>
              <button
                type="button"
                onClick={() => void requestCall()}
                disabled={!isConnected || signalLoading}
                className="btn-secondary btn-sm"
              >
                {signalLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                {signalLoading
                  ? tr("Asking…", "Meminta…")
                  : recommendation
                    ? tr("Refresh call", "Perbarui")
                    : tr("Get call", "Minta keputusan")}
              </button>
              <Link href="/dashboard/live-agent" className="btn-ghost btn-sm">
                {tr("Open agent", "Buka agen")}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </>
          }
        >
          {recommendation ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={actionTone}>{recommendation.action}</Badge>
                <span className="text-sm text-ink-2">
                  {recommendation.confidence.toFixed(1)}% {tr("confidence", "keyakinan")}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-ink">{recommendation.summary}</p>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-line pt-4 sm:grid-cols-4">
                {[
                  ["5m", fmtPct(recommendation.market.price_change_5m_pct, 3)],
                  ["1h", fmtPct(recommendation.market.price_change_1h_pct)],
                  [tr("24h vol.", "Vol. 24j"), fmtPct(recommendation.market.volatility_24h_pct, 2, false)],
                  [
                    "Fear & Greed",
                    recommendation.sentiment.fear_greed_index === null
                      ? "—"
                      : `${recommendation.sentiment.fear_greed_index} ${recommendation.sentiment.fear_greed_label ?? ""}`,
                  ],
                ].map(([term, value]) => (
                  <div key={term}>
                    <dt className="label">{term}</dt>
                    <dd className="num mt-0.5 text-sm text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
              {recommendation.risk_warning && (
                <p className="text-xs leading-relaxed text-ink-3">{recommendation.risk_warning}</p>
              )}
            </div>
          ) : (
            <EmptyState
              className="py-4"
              title={
                signalLoading
                  ? tr("Computing the signal…", "Menghitung sinyal…")
                  : signalError
                    ? tr("Couldn't get a call", "Gagal mendapat keputusan")
                    : tr("No call requested", "Belum ada keputusan diminta")
              }
              description={
                !isConnected
                  ? tr("Connect a wallet to request one.", "Hubungkan wallet untuk memintanya.")
                  : signalError
                    ? tr(
                        "The backend or Gemini didn't respond. Try again in a moment.",
                        "Backend atau Gemini tidak merespons. Coba lagi sebentar lagi.",
                      )
                    : tr(
                        "Get call scores BNB/USDT on the seven factors, runs a fresh Monte Carlo and asks Gemini to explain the result. It uses one Gemini request, takes roughly 10–30 seconds, and never trades.",
                        "Minta keputusan akan memberi skor BNB/USDT dari tujuh faktor, menjalankan Monte Carlo baru, dan meminta Gemini menjelaskan hasilnya. Memakai satu permintaan Gemini, sekitar 10–30 detik, dan tidak pernah melakukan trade.",
                      )
              }
            />
          )}
        </Panel>

        <Panel title={tr("Your account", "Akun Anda")}>
          <dl className="space-y-3 text-sm">
            {[
              [tr("Deposited", "Disetor"), fmtUsd(summary?.total_deposit ?? null), "neutral"],
              [tr("Withdrawn", "Ditarik"), fmtUsd(summary?.total_withdrawal ?? null), "neutral"],
              [tr("Realised PnL", "PnL terealisasi"), fmtSignedUsd(summary?.net_pnl ?? null), toneOf(summary?.net_pnl)],
              [
                tr("Win rate", "Win rate"),
                summary?.win_rate !== undefined ? `${summary.win_rate.toFixed(1)}%` : "—",
                "neutral",
              ],
              [tr("Journal entries", "Entri jurnal"), summary ? String(summary.total_entries) : "—", "neutral"],
            ].map(([term, value, tone]) => (
              <div key={term} className="flex items-baseline justify-between gap-4">
                <dt className="text-ink-2">{term}</dt>
                <dd
                  className={cn(
                    "num",
                    tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-ink",
                  )}
                >
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      <Panel
        title={tr("Recent activity", "Aktivitas terbaru")}
        actions={
          <Link href="/dashboard/finance" className="btn-ghost btn-sm">
            {tr("Full journal", "Jurnal lengkap")}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        }
        bodyClassName="p-0"
      >
        {transactions.length === 0 ? (
          <EmptyState
            className="px-4"
            title={tr("Nothing recorded yet", "Belum ada catatan")}
            description={tr(
              "Deposits, withdrawals and swaps from the live agent show up here.",
              "Setoran, penarikan, dan swap dari agen live akan muncul di sini.",
            )}
          />
        ) : (
          <ul>
            {transactions.map((tx) => {
              const kind = ledgerKind(tx.category);
              const tone = ledgerTone[kind];
              return (
                <li
                  key={tx.id}
                  className="flex items-center justify-between gap-4 border-b border-line/60 px-4 py-3 last:border-b-0"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm text-ink">{cleanLedgerNote(tx.note) || ledgerLabel(tx.category, language)}</div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-ink-3">
                      <span>{ledgerLabel(tx.category, language)}</span>
                      <span aria-hidden>·</span>
                      <span>
                        {new Date(tx.created_at).toLocaleDateString(language === "id" ? "id-ID" : "en-US", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "num shrink-0 text-sm",
                      tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-ink",
                    )}
                  >
                    {ledgerSign(kind)}
                    {fmtUsd(Number(tx.amount))}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
