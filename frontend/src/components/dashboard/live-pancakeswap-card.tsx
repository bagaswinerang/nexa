"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, BadgeCheck, Check, Copy, ExternalLink, Loader2, Play, RefreshCw, Square } from "lucide-react";
import { useAccount, usePublicClient, useSendTransaction, useWriteContract } from "wagmi";
import { parseEther, parseUnits, type Address } from "viem";
import {
  createTransaction,
  executeLiveAutoTrade,
  executeLiveSwap,
  executeLiveWithdrawal,
  getLiveAutoTradeStatus,
  getLiveBalances,
  getPaperPredictions,
  getTransactionSummary,
  getTransactions,
  stopLiveAutoTrade,
  type LiveAutonomousDecision,
  type LiveAutonomousStatus,
  type LiveBalancesResponse,
  type PaperPrediction,
  type Transaction,
  type TransactionSummary,
} from "@/lib/api";
import { TRADING_UI_CONFIG } from "@/config/trading-config";
import {
  Badge,
  Callout,
  EmptyState,
  Field,
  Modal,
  Panel,
  Segmented,
  Stat,
  StatusDot,
  fmtNum,
  fmtUsd,
  shortHash,
  useTr,
  type Tone,
} from "@/components/ui/kit";
import { cleanLedgerNote, isTxHash } from "@/lib/ledger";
import { useAgentIdentity } from "@/hooks/use-nexa-contract";
import { cn } from "@/lib/utils";

const USDT_TESTNET_ADDRESS = "0x337610d27c682E347C9cD60BD4b3b107C9d34dDd" as Address;
const GUARD = TRADING_UI_CONFIG.AI_GUARDRAIL;

const ERC20_TRANSFER_ABI = [
  {
    type: "function",
    name: "transfer",
    stateMutability: "nonpayable",
    inputs: [
      { name: "recipient", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
] as const;

type Token = "BNB" | "USDT";
type Action = "BUY" | "SELL" | "HOLD";

type ActivityRow = {
  id: string;
  action: Action;
  confidence: number | null;
  summary: string;
  timestamp: string;
  kind: "pending" | "right" | "wrong" | "manual-right" | "manual-wrong" | "executed" | "skipped" | "swap";
  txHash?: string;
  explorerUrl?: string;
};

type Notice = { tone: Tone; text: string; txHash?: string } | null;

const actionTone = (action?: string): Tone => (action === "BUY" ? "up" : action === "SELL" ? "down" : "neutral");

export default function LivePancakeSwapCard({ userAddress }: { userAddress: string }) {
  const tr = useTr();
  const { isConnected } = useAccount();
  const publicClient = usePublicClient();
  const { sendTransactionAsync } = useSendTransaction();
  const { writeContractAsync } = useWriteContract();

  const [balances, setBalances] = useState<LiveBalancesResponse | null>(null);
  const [summary, setSummary] = useState<TransactionSummary | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [swapping, setSwapping] = useState<"BUY" | "SELL" | null>(null);
  const [isAutoExecuting, setIsAutoExecuting] = useState(false);
  const [isAutoRunning, setIsAutoRunning] = useState(false);
  const [isAutoPaused, setIsAutoPaused] = useState(false);
  const [cycle, setCycle] = useState<{ state: "idle" | "analyzing" | "error"; error?: string; startedAt?: string }>({
    state: "idle",
  });
  const [copied, setCopied] = useState(false);
  const [swapSide, setSwapSide] = useState<"BUY" | "SELL">("BUY");
  const [swapAmounts, setSwapAmounts] = useState({
    BUY: String(TRADING_UI_CONFIG.SWAP.DEFAULT_INPUT_USDT),
    SELL: "0.001",
  });
  const identity = useAgentIdentity();
  const [paperPredictions, setPaperPredictions] = useState<PaperPrediction[]>([]);
  const [tradeJournal, setTradeJournal] = useState<Transaction[]>([]);
  const [historyError, setHistoryError] = useState(false);
  const [autoDecisions, setAutoDecisions] = useState<LiveAutonomousDecision[]>([]);
  const [notice, setNotice] = useState<Notice>(null);
  const lastAutoTradeHashRef = useRef<string | null>(null);

  const [analysis, setAnalysis] = useState<{
    action: string;
    confidence: number;
    summary: string;
    reasoning: string;
    executed: boolean | null;
    source: "session" | "paper";
    timestamp?: string;
  } | null>(null);

  const [confirmStart, setConfirmStart] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [depositToken, setDepositToken] = useState<Token>("USDT");
  const [depositAmount, setDepositAmount] = useState(String(TRADING_UI_CONFIG.DEPOSIT.DEFAULT_USDT));
  const [withdrawToken, setWithdrawToken] = useState<Token>("USDT");
  const [withdrawAmount, setWithdrawAmount] = useState(String(TRADING_UI_CONFIG.WITHDRAW.DEFAULT_USDT));
  const [isSigning, setIsSigning] = useState(false);

  const tokenName = (t: Token) => (t === "BNB" ? "tBNB" : "tUSDT");
  const needWallet = () => setNotice({ tone: "down", text: tr("Connect your wallet first.", "Hubungkan wallet Anda terlebih dahulu.") });

  /* ───────── data loading ───────── */

  const fetchBalancesAndSummary = async () => {
    setIsLoading(true);
    try {
      const [liveBal, userSummary] = await Promise.all([
        getLiveBalances(),
        userAddress ? getTransactionSummary(userAddress).catch(() => null) : Promise.resolve(null),
      ]);
      setBalances(liveBal);
      if (userSummary) setSummary(userSummary);
      else if (!userAddress) setSummary(null);
    } catch (err) {
      console.error("Failed to load balances & summary:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const applyAutoStatus = (status?: LiveAutonomousStatus) => {
    if (!status || typeof status.active !== "boolean") {
      setNotice({
        tone: "down",
        text: tr(
          "The backend returned an invalid agent status. Restart the backend and try again.",
          "Status agen dari backend tidak valid. Restart backend lalu coba lagi.",
        ),
      });
      return;
    }
    setIsAutoRunning(status.active);
    setIsAutoPaused(status.paused ?? false);
    const cycleError = status.pause_reason || status.last_error;
    const analyzing =
      status.is_analyzing ??
      (status.active && Boolean(status.last_cycle_at) && !status.last_recommendation && !status.last_error);
    setCycle({ state: cycleError ? "error" : analyzing ? "analyzing" : "idle", error: cycleError, startedAt: status.last_cycle_at });
    if (status.recent_decisions?.length) setAutoDecisions(status.recent_decisions);
    if (status.last_recommendation) {
      setAnalysis({
        action: status.last_recommendation.action,
        confidence: status.last_recommendation.confidence,
        summary: status.last_recommendation.summary,
        reasoning: status.last_recommendation.reasoning,
        executed: status.recent_decisions?.[0]?.executed ?? null,
        source: "session",
        timestamp: status.last_cycle_at,
      });
    }
    const latest = status.recent_decisions?.[0];
    if (latest?.executed && status.last_trade?.success && status.last_trade.txHash !== lastAutoTradeHashRef.current) {
      lastAutoTradeHashRef.current = status.last_trade.txHash;
      setNotice({
        tone: "up",
        text: tr("The agent executed a swap on PancakeSwap.", "Agen mengeksekusi swap di PancakeSwap."),
        txHash: status.last_trade.txHash,
      });
      void fetchBalancesAndSummary();
    }
  };

  useEffect(() => {
    void fetchBalancesAndSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userAddress]);

  useEffect(() => {
    setIsAutoRunning(false);
    setIsAutoPaused(false);
    setCycle({ state: "idle" });
    setAutoDecisions([]);
    setPaperPredictions([]);
    setTradeJournal([]);
    lastAutoTradeHashRef.current = null;
    setAnalysis(null);
    if (!userAddress) return;

    let disposed = false;
    const refresh = async () => {
      try {
        const [statusResult, paperResult, txResult] = await Promise.all([
          getLiveAutoTradeStatus(userAddress).catch(() => null),
          getPaperPredictions(userAddress, 50).catch(() => null),
          getTransactions(userAddress, 100).catch(() => null),
        ]);
        if (disposed) return;
        setHistoryError(!(paperResult && txResult));
        if (statusResult) applyAutoStatus(statusResult.status);
        if (paperResult) {
          setPaperPredictions(paperResult.predictions);
          const latest = paperResult.predictions[0];
          if (!statusResult?.status.last_recommendation && latest) {
            setAnalysis(
              (current) =>
                current ?? {
                  action: latest.action,
                  confidence: latest.confidence,
                  summary: latest.summary,
                  reasoning: latest.reasoning,
                  executed: null,
                  source: "paper",
                  timestamp: latest.predicted_at,
                },
            );
          }
        }
        if (txResult) setTradeJournal(txResult.transactions.filter((t) => t.category === "Live Trade"));
      } catch (error) {
        console.error("Failed to load agent history:", error);
      }
    };

    void refresh();
    const interval = window.setInterval(() => void refresh(), 10_000);
    return () => {
      disposed = true;
      window.clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userAddress]);

  /* ───────── actions ───────── */

  const copyAgentAddress = () => {
    if (!balances?.wallet_address) return;
    void navigator.clipboard.writeText(balances.wallet_address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleConfirmDeposit = async () => {
    const amount = Number(depositAmount);
    if (!userAddress) return needWallet();
    if (!amount || amount <= 0) return;
    if (!balances?.wallet_address) {
      setNotice({ tone: "down", text: tr("The agent wallet address isn't configured on the backend.", "Alamat wallet agen belum di-set di backend.") });
      return;
    }
    if (!publicClient) {
      setNotice({ tone: "down", text: tr("Not connected to BSC yet.", "Belum terhubung ke BSC.") });
      return;
    }

    setIsSigning(true);
    setNotice(null);
    try {
      const hash =
        depositToken === "BNB"
          ? await sendTransactionAsync({ to: balances.wallet_address as Address, value: parseEther(String(amount)) })
          : await writeContractAsync({
              address: USDT_TESTNET_ADDRESS,
              abi: ERC20_TRANSFER_ABI,
              functionName: "transfer",
              args: [balances.wallet_address as Address, parseUnits(String(amount), 18)],
            });

      setNotice({ tone: "info", text: tr("Sent. Waiting for the block confirmation…", "Terkirim. Menunggu konfirmasi blok…"), txHash: hash });
      await publicClient.waitForTransactionReceipt({ hash: hash as Address });

      await createTransaction({
        user_address: userAddress,
        amount,
        category: "Deposit",
        note: `On-chain deposit ${amount} ${tokenName(depositToken)} to Nexa agent`,
        is_income: true,
        pair: tokenName(depositToken),
        tx_hash: hash,
      });

      setNotice({
        tone: "up",
        text: tr(`Deposited ${amount} ${tokenName(depositToken)}.`, `Setoran ${amount} ${tokenName(depositToken)} berhasil.`),
        txHash: hash,
      });
      setDepositOpen(false);
      void fetchBalancesAndSummary();
    } catch (err: unknown) {
      const e = err as { shortMessage?: string; message?: string };
      setNotice({ tone: "down", text: e?.shortMessage || e?.message || tr("Deposit cancelled or failed.", "Setoran dibatalkan atau gagal.") });
    } finally {
      setIsSigning(false);
    }
  };

  const handleConfirmWithdraw = async () => {
    const amount = Number(withdrawAmount);
    if (!userAddress) return needWallet();
    if (!amount || amount <= 0) return;
    setIsSigning(true);
    setNotice(null);
    try {
      const res = await executeLiveWithdrawal({ user_address: userAddress, amount, token: withdrawToken });
      setNotice({
        tone: "up",
        text: tr(
          `Withdrew ${amount} ${tokenName(withdrawToken)} to your wallet.`,
          `Penarikan ${amount} ${tokenName(withdrawToken)} ke wallet Anda berhasil.`,
        ),
        txHash: res.withdrawal.txHash,
      });
      setWithdrawOpen(false);
      void fetchBalancesAndSummary();
    } catch (err: unknown) {
      setNotice({ tone: "down", text: (err as Error)?.message || tr("Withdrawal failed.", "Penarikan gagal.") });
    } finally {
      setIsSigning(false);
    }
  };

  const handleManualSwap = async (action: "BUY" | "SELL") => {
    if (!userAddress) return needWallet();
    const amount = Number(swapAmounts[action]);
    if (!amount || amount <= 0) return;
    setSwapping(action);
    setNotice(null);
    try {
      const res = await executeLiveSwap({
        user_address: userAddress,
        action,
        amount_usdt: amount,
        is_source_amount: true,
        symbol: "BNBUSDT",
        reasoning: `Manual swap on PancakeSwap by ${userAddress.slice(0, 6)}...`,
      });
      const aiStopped = Boolean((res as { ai_stopped?: boolean }).ai_stopped);
      if (aiStopped) {
        setIsAutoRunning(false);
        setIsAutoPaused(false);
        setCycle({ state: "idle" });
      }
      setNotice({
        tone: "up",
        text:
          tr("Swap confirmed on PancakeSwap.", "Swap terkonfirmasi di PancakeSwap.") +
          (aiStopped ? tr(" The agent was stopped so it won't trade against you.", " Agen dihentikan agar tidak trading berlawanan.") : ""),
        txHash: res.trade.txHash,
      });
      void fetchBalancesAndSummary();
      getPaperPredictions(userAddress, 50)
        .then((r) => setPaperPredictions(r.predictions))
        .catch(() => {});
    } catch (err) {
      setNotice({ tone: "down", text: err instanceof Error ? err.message : tr("Swap failed.", "Swap gagal.") });
    } finally {
      setSwapping(null);
    }
  };

  const handleStart = async () => {
    setConfirmStart(false);
    setIsAutoExecuting(true);
    setNotice(null);
    setAnalysis(null);
    try {
      const response = await executeLiveAutoTrade({ user_address: userAddress, symbol: "BNBUSDT" });
      if (!response.status) throw new Error(tr("The backend didn't return an agent status.", "Backend tidak mengembalikan status agen."));
      applyAutoStatus(response.status);
      setNotice({
        tone: "info",
        text: tr(
          `Agent started. It analyses now, then every ${GUARD.COOLDOWN_MINUTES} minutes until you stop it.`,
          `Agen berjalan. Analisis dimulai sekarang, lalu tiap ${GUARD.COOLDOWN_MINUTES} menit sampai Anda hentikan.`,
        ),
      });
    } catch (err) {
      setNotice({ tone: "down", text: err instanceof Error ? err.message : tr("Couldn't start the agent.", "Gagal memulai agen.") });
    } finally {
      setIsAutoExecuting(false);
    }
  };

  const handleStop = async () => {
    if (!userAddress) return;
    setIsAutoExecuting(true);
    try {
      await stopLiveAutoTrade(userAddress);
      setIsAutoRunning(false);
      setNotice({ tone: "neutral", text: tr("Agent stopped. No new cycles will run.", "Agen dihentikan. Tidak ada siklus baru.") });
    } catch (err) {
      setNotice({ tone: "down", text: err instanceof Error ? err.message : tr("Couldn't stop the agent.", "Gagal menghentikan agen.") });
    } finally {
      setIsAutoExecuting(false);
    }
  };

  /* ───────── derived ───────── */

  const explorerBase = balances?.network.includes("Testnet") ? "https://testnet.bscscan.com" : "https://bscscan.com";
  const configured = Boolean(balances?.configured);

  const latestPaper = paperPredictions[0];
  const shown =
    analysis ??
    (latestPaper
      ? {
          action: latestPaper.action,
          confidence: latestPaper.confidence,
          summary: latestPaper.summary,
          reasoning: latestPaper.reasoning,
          executed: null,
          source: "paper" as const,
          timestamp: latestPaper.predicted_at,
        }
      : null);

  const status: { tone: Tone; label: string; live: boolean } = isAutoPaused
    ? { tone: "warn", label: tr("Paused", "Dijeda"), live: false }
    : cycle.state === "analyzing"
      ? { tone: "info", label: tr("Analysing", "Menganalisis"), live: true }
      : cycle.state === "error"
        ? { tone: "down", label: tr("Last cycle failed", "Siklus terakhir gagal"), live: false }
        : isAutoRunning
          ? { tone: "up", label: tr("Running", "Berjalan"), live: true }
          : { tone: "neutral", label: tr("Idle", "Diam"), live: false };

  const outcome =
    shown?.source === "paper"
      ? tr("Stored prediction", "Prediksi tersimpan")
      : shown?.executed === true
        ? tr("Executed on-chain", "Dieksekusi on-chain")
        : shown?.action === "HOLD"
          ? tr("Held — signal too weak", "Tahan — sinyal terlalu lemah")
          : shown?.action
            ? tr("Not executed", "Tidak dieksekusi")
            : null;

  const kindLabel: Record<ActivityRow["kind"], { text: string; tone: Tone }> = {
    pending: { text: tr("awaiting result", "menunggu hasil"), tone: "warn" },
    right: { text: tr("direction right", "arah tepat"), tone: "up" },
    wrong: { text: tr("direction wrong", "arah meleset"), tone: "down" },
    "manual-right": { text: tr("manual · right", "manual · tepat"), tone: "up" },
    "manual-wrong": { text: tr("manual · wrong", "manual · meleset"), tone: "down" },
    executed: { text: tr("executed", "dieksekusi"), tone: "up" },
    skipped: { text: tr("no swap", "tanpa swap"), tone: "neutral" },
    swap: { text: tr("swap confirmed", "swap terkonfirmasi"), tone: "neutral" },
  };

  const paperRows: ActivityRow[] = paperPredictions.map((p) => {
    const manual = p.model_version === "manual";
    return {
      id: p.id,
      action: p.action,
      confidence: manual ? null : p.confidence,
      summary: p.summary,
      timestamp: p.predicted_at,
      kind: !p.settled_at
        ? "pending"
        : manual
          ? p.direction_correct
            ? "manual-right"
            : "manual-wrong"
          : p.direction_correct
            ? "right"
            : "wrong",
    };
  });
  const autoRows: ActivityRow[] = autoDecisions.map((d) => ({
    id: `${d.timestamp}-${d.action}`,
    action: d.action,
    confidence: d.confidence,
    summary: d.summary,
    timestamp: d.timestamp,
    kind: d.executed ? "executed" : "skipped",
    txHash: d.trade?.txHash,
    explorerUrl: d.trade?.explorerUrl,
  }));

  const seen = new Set<string>();
  const decisions: ActivityRow[] = [];
  for (const row of [...paperRows, ...autoRows]) {
    const key = `${row.timestamp.slice(0, 19)}-${row.action}`;
    if (!seen.has(key)) {
      seen.add(key);
      decisions.push(row);
    }
  }
  const decisionHashes = new Set(decisions.map((r) => r.txHash).filter(Boolean));
  const swapRows: ActivityRow[] = tradeJournal
    .map((t): ActivityRow => {
      const note = cleanLedgerNote(t.note);
      const action = /^(BUY|SELL|HOLD)\b/.exec(note)?.[1] as Action | undefined;
      const hash = t.tx_hash || "";
      const base = t.pair?.startsWith("t") ? "https://testnet.bscscan.com" : "https://bscscan.com";
      return {
        id: `trade-${t.id}`,
        action: action ?? "HOLD",
        confidence: null,
        summary: action ? note.slice(action.length).trimStart() : note,
        timestamp: t.created_at,
        kind: "swap",
        txHash: isTxHash(hash) ? hash : undefined,
        explorerUrl: isTxHash(hash) ? `${base}/tx/${hash}` : undefined,
      };
    })
    .filter((r) => !r.txHash || !decisionHashes.has(r.txHash));
  const activity = [...decisions, ...swapRows]
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
    .slice(0, 50);

  const tokenOptions = [
    { value: "BNB" as Token, label: "tBNB" },
    { value: "USDT" as Token, label: "tUSDT" },
  ];

  /* ───────── render ───────── */

  return (
    <div className="space-y-6">
      {notice && (
        <Callout
          tone={notice.tone}
          action={
            <div className="flex items-center gap-1">
              {notice.txHash && (
                <a
                  href={`https://testnet.bscscan.com/tx/${notice.txHash}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-ghost btn-sm"
                >
                  BscScan <ExternalLink className="h-3 w-3" />
                </a>
              )}
              <button type="button" className="btn-ghost btn-sm" onClick={() => setNotice(null)}>
                {tr("Dismiss", "Tutup")}
              </button>
            </div>
          }
        >
          {notice.text}
        </Callout>
      )}

      {balances && !configured && (
        <Callout tone="warn">
          {tr(
            "The agent signer isn't configured on the backend, so trading is disabled. Set the agent private key in backend/.env.",
            "Signer agen belum dikonfigurasi di backend, jadi trading dinonaktifkan. Isi private key agen di backend/.env.",
          )}
        </Callout>
      )}

      {/* Balances */}
      <div className="panel grid divide-y divide-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x [&>*]:px-4 [&>*]:py-4">
        <Stat label={tr("Agent tBNB", "tBNB agen")} value={balances ? fmtNum(balances.bnb_balance, 4) : "—"} unit="tBNB" hint={tr("position + gas", "posisi + gas")} />
        <Stat label={tr("Agent tUSDT", "tUSDT agen")} value={balances ? fmtNum(balances.usdt_balance, 4) : "—"} unit="tUSDT" hint={tr("buying capital", "modal beli")} />
        <div className="min-w-0">
          <div className="label">{tr("Agent signer", "Signer agen")}</div>
          {balances?.wallet_address ? (
            <div className="mt-1.5 flex items-center gap-1">
              <a
                href={`${explorerBase}/address/${balances.wallet_address}`}
                target="_blank"
                rel="noreferrer"
                className="truncate font-mono text-sm text-ink hover:underline"
                title={balances.wallet_address}
              >
                {shortHash(balances.wallet_address, 8, 6)}
              </a>
              <button type="button" onClick={copyAgentAddress} className="icon-btn h-7 w-7" aria-label={tr("Copy address", "Salin alamat")}>
                {copied ? <Check className="h-3.5 w-3.5 text-up" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          ) : (
            <div className="mt-1.5 text-sm text-ink-3">{balances ? tr("Not configured", "Belum dikonfigurasi") : "—"}</div>
          )}
          <div className="mt-1 text-xs text-ink-3">{balances?.network ?? "BSC"}</div>
        </div>
        <div className="flex flex-col justify-between gap-3">
          <Stat
            label={tr("Your net deposits", "Setoran bersih Anda")}
            value={summary ? fmtUsd((summary.total_deposit ?? 0) - (summary.total_withdrawal ?? 0)) : "—"}
          />
          <div className="flex gap-2">
            <button type="button" className="btn-secondary btn-sm flex-1" onClick={() => (userAddress ? setDepositOpen(true) : needWallet())}>
              <ArrowDownToLine className="h-3.5 w-3.5" />
              {tr("Deposit", "Setor")}
            </button>
            <button type="button" className="btn-secondary btn-sm flex-1" onClick={() => (userAddress ? setWithdrawOpen(true) : needWallet())}>
              <ArrowUpFromLine className="h-3.5 w-3.5" />
              {tr("Withdraw", "Tarik")}
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        {/* Agent */}
        <Panel
          title={tr("Agent", "Agen")}
          meta={<StatusDot tone={status.tone} live={status.live}>{status.label}</StatusDot>}
          actions={
            <button type="button" onClick={() => void fetchBalancesAndSummary()} disabled={isLoading} className="icon-btn" aria-label={tr("Refresh balances", "Muat ulang saldo")}>
              <RefreshCw className={cn("h-3.5 w-3.5", isLoading && "animate-spin")} />
            </button>
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-md text-sm text-ink-2">
              {tr(
                `Trades only when the signal clears ${GUARD.ALPHA_ENTRY_THRESHOLD * 100} points, at most once every ${GUARD.COOLDOWN_MINUTES} minutes.`,
                `Hanya trading jika sinyal melewati ${GUARD.ALPHA_ENTRY_THRESHOLD * 100} poin, maksimal sekali tiap ${GUARD.COOLDOWN_MINUTES} menit.`,
              )}
            </p>
            {isAutoRunning ? (
              <button type="button" onClick={() => void handleStop()} disabled={isAutoExecuting} className="btn-secondary">
                {isAutoExecuting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Square className="h-3 w-3 fill-current" />}
                {tr("Stop agent", "Hentikan agen")}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => (userAddress ? setConfirmStart(true) : needWallet())}
                disabled={isAutoExecuting || !configured}
                className="btn-primary"
              >
                {isAutoExecuting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-3.5 w-3.5 fill-current" />}
                {isAutoExecuting
                  ? tr("Starting…", "Memulai…")
                  : isAutoPaused
                    ? tr("Resume agent", "Lanjutkan agen")
                    : tr("Start agent", "Mulai agen")}
              </button>
            )}
          </div>

          <div className="mt-5 border-t border-line pt-5">
            {cycle.state === "analyzing" && !shown ? (
              <div className="flex items-center gap-2 text-sm text-ink-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                {tr("Fetching market data and scoring the signal…", "Mengambil data pasar dan menghitung sinyal…")}
              </div>
            ) : shown ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <span className={cn("text-2xl font-semibold tracking-tight", actionTone(shown.action) === "up" ? "text-up" : actionTone(shown.action) === "down" ? "text-down" : "text-ink")}>
                    {shown.action}
                  </span>
                  <span className="num text-sm text-ink-2">
                    {shown.confidence.toFixed(1)}% {tr("confidence", "keyakinan")}
                  </span>
                  {outcome && <Badge tone={shown.executed ? "up" : "neutral"}>{outcome}</Badge>}
                  {shown.timestamp && (
                    <span className="text-xs text-ink-3 sm:ml-auto">{new Date(shown.timestamp).toLocaleString()}</span>
                  )}
                </div>
                {shown.summary && <p className="text-sm leading-relaxed text-ink">{shown.summary}</p>}
                {shown.reasoning && (
                  <details className="group rounded border border-line bg-canvas/50">
                    <summary className="cursor-pointer select-none px-3 py-2 text-xs text-ink-2 hover:text-ink">
                      {tr("Gemini's explanation", "Penjelasan Gemini")}
                    </summary>
                    <p className="whitespace-pre-line border-t border-line px-3 py-3 text-[13px] leading-relaxed text-ink-2">
                      {shown.reasoning}
                    </p>
                  </details>
                )}
                {cycle.state === "error" && cycle.error && <p className="text-xs text-down">{cycle.error}</p>}
              </div>
            ) : (
              <EmptyState
                className="py-2"
                title={cycle.state === "error" ? tr("Last cycle failed", "Siklus terakhir gagal") : tr("No analysis yet", "Belum ada analisis")}
                description={
                  cycle.state === "error"
                    ? cycle.error
                    : isConnected
                      ? tr("Start the agent to get its first call.", "Mulai agen untuk mendapat keputusan pertamanya.")
                      : tr("Connect a wallet to see this wallet's history.", "Hubungkan wallet untuk melihat riwayatnya.")
                }
              />
            )}
          </div>
        </Panel>

        <div className="space-y-6">
          {/* Manual trade */}
          <Panel title={tr("Manual swap", "Swap manual")} meta="PancakeSwap V2">
            <Segmented<"BUY" | "SELL">
              label={tr("Side", "Arah")}
              value={swapSide}
              onChange={setSwapSide}
              options={[
                { value: "BUY", label: tr("Buy BNB", "Beli BNB") },
                { value: "SELL", label: tr("Sell BNB", "Jual BNB") },
              ]}
            />
            <div className="mt-4">
              <Field
                label={swapSide === "BUY" ? tr("Spend", "Bayar") : tr("Sell", "Jual")}
                htmlFor="swap-size"
                hint={
                  <>
                    {balances && (
                      <button
                        type="button"
                        className="mr-1 underline decoration-line-strong underline-offset-2 hover:text-ink"
                        onClick={() =>
                          setSwapAmounts((prev) => ({
                            ...prev,
                            [swapSide]:
                              swapSide === "BUY"
                                ? String(Math.floor(balances.usdt_balance * 1e4) / 1e4)
                                : String(Math.max(0, Math.floor((balances.bnb_balance - Number(GUARD.GAS_RESERVE_BNB)) * 1e4) / 1e4)),
                          }))
                        }
                      >
                        {tr("Max", "Maks")}
                      </button>
                    )}
                    {swapSide === "BUY"
                      ? tr("tUSDT → tBNB.", "tUSDT → tBNB.")
                      : tr(`tBNB → tUSDT, keeping ${GUARD.GAS_RESERVE_BNB} tBNB for gas.`, `tBNB → tUSDT, menyisakan ${GUARD.GAS_RESERVE_BNB} tBNB untuk gas.`)}{" "}
                    {tr("Swapping by hand stops the agent.", "Swap manual akan menghentikan agen.")}
                  </>
                }
              >
                <div className="relative">
                  <input
                    id="swap-size"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={swapAmounts[swapSide]}
                    onChange={(e) => setSwapAmounts((prev) => ({ ...prev, [swapSide]: e.target.value }))}
                    className="field num pr-16"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-ink-3">
                    {swapSide === "BUY" ? "tUSDT" : "tBNB"}
                  </span>
                </div>
              </Field>
            </div>
            <button
              type="button"
              onClick={() => void handleManualSwap(swapSide)}
              disabled={swapping !== null || !configured || !Number(swapAmounts[swapSide])}
              className={cn("mt-4 w-full", swapSide === "BUY" ? "btn-buy" : "btn-sell")}
            >
              {swapping !== null && <Loader2 className="h-4 w-4 animate-spin" />}
              {swapSide === "BUY" ? tr("Buy BNB", "Beli BNB") : tr("Sell BNB", "Jual BNB")}
            </button>
          </Panel>

          {/* On-chain identity */}
          <Panel
            title={tr("On-chain identity", "Identitas on-chain")}
            meta="NexaAgentIdentity"
            actions={
              <a
                href={`https://testnet.bscscan.com/address/${identity.contractAddress}`}
                target="_blank"
                rel="noreferrer"
                className="icon-btn"
                aria-label={tr("Contract on BscScan", "Kontrak di BscScan")}
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            }
          >
            {!isConnected ? (
              <p className="text-sm text-ink-3">
                {tr("Connect a wallet to see or register its agent identity.", "Hubungkan wallet untuk melihat atau mendaftarkan identitas agennya.")}
              </p>
            ) : identity.isLoading ? (
              <div className="h-12 animate-pulse rounded bg-raised/60" />
            ) : identity.agentId !== null ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <BadgeCheck className="h-4 w-4 text-up" />
                  <span className="text-sm text-ink">
                    {tr("Registered as agent", "Terdaftar sebagai agen")} <span className="num font-medium">#{identity.agentId.toString()}</span>
                  </span>
                </div>
                {identity.agentWallet && (
                  <div className="text-xs text-ink-3">
                    {tr("Agent wallet", "Wallet agen")}{" "}
                    <span className="font-mono text-ink-2">{shortHash(identity.agentWallet, 8, 6)}</span>
                  </div>
                )}
                <a
                  href={`https://testnet.bscscan.com/token/${identity.contractAddress}?a=${identity.agentId.toString()}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-ink-2 hover:text-ink"
                >
                  {tr("View identity NFT", "Lihat NFT identitas")} <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-ink-2">
                  {tr(
                    "Mint a non-transferable identity that links your wallet to this agent's signer. One per wallet; you pay a little test gas.",
                    "Cetak identitas yang tidak bisa dipindahtangankan, menghubungkan wallet Anda dengan signer agen ini. Satu per wallet; Anda membayar sedikit gas testnet.",
                  )}
                </p>
                <button
                  type="button"
                  className="btn-secondary w-full"
                  disabled={!balances?.wallet_address || identity.isSigning || identity.isConfirming}
                  onClick={() => balances?.wallet_address && identity.register(balances.wallet_address as Address)}
                >
                  {(identity.isSigning || identity.isConfirming) && <Loader2 className="h-4 w-4 animate-spin" />}
                  {identity.isSigning
                    ? tr("Confirm in wallet…", "Konfirmasi di wallet…")
                    : identity.isConfirming
                      ? tr("Waiting for the block…", "Menunggu blok…")
                      : tr("Register agent identity", "Daftarkan identitas agen")}
                </button>
                {identity.error && (
                  <p className="text-xs text-down">
                    {(identity.error as { shortMessage?: string }).shortMessage ?? identity.error.message}
                  </p>
                )}
                {!balances?.wallet_address && balances && (
                  <p className="text-xs text-ink-3">
                    {tr("Needs the agent signer to be configured on the backend.", "Butuh signer agen yang sudah dikonfigurasi di backend.")}
                  </p>
                )}
              </div>
            )}
          </Panel>
        </div>
      </div>

      {/* Decision log */}
      <Panel title={tr("Decision log", "Log keputusan")} meta={activity.length ? `${activity.length}` : undefined} bodyClassName="p-0">
        {historyError && (
          <div className="px-4 pt-4">
            <Callout tone="warn">
              {tr(
                "History from Supabase isn't available. Check the backend connection and database migrations.",
                "Riwayat Supabase belum tersedia. Periksa koneksi backend dan migrasi database.",
              )}
            </Callout>
          </div>
        )}
        {activity.length === 0 ? (
          <EmptyState
            className="px-4"
            title={tr("Empty", "Kosong")}
            description={tr(
              "Every analysis and swap is written here and stays after the agent stops.",
              "Setiap analisis dan swap tercatat di sini dan tetap ada setelah agen berhenti.",
            )}
          />
        ) : (
          <ul className="max-h-[420px] overflow-y-auto">
            {activity.map((row) => (
              <li key={row.id} className="grid grid-cols-[3.5rem_1fr_auto] gap-x-3 border-b border-line/60 px-4 py-3 last:border-b-0">
                <span className="pt-0.5">
                  <Badge tone={actionTone(row.action)}>{row.action}</Badge>
                </span>
                <div className="min-w-0">
                  <p className="line-clamp-2 text-sm text-ink">{row.summary || "—"}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-ink-3">
                    {row.confidence !== null && <span className="num">{row.confidence.toFixed(1)}%</span>}
                    <span className={cn(kindLabel[row.kind].tone === "up" && "text-up", kindLabel[row.kind].tone === "down" && "text-down", kindLabel[row.kind].tone === "warn" && "text-warn")}>
                      {kindLabel[row.kind].text}
                    </span>
                    {row.explorerUrl && (
                      <a href={row.explorerUrl} target="_blank" rel="noreferrer" title={row.txHash} className="inline-flex items-center gap-1 font-mono hover:text-ink">
                        {shortHash(row.txHash ?? "")}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
                <span className="num whitespace-nowrap text-xs text-ink-3">
                  {new Date(row.timestamp).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {/* Deposit */}
      <Modal
        open={depositOpen}
        onClose={() => setDepositOpen(false)}
        dismissable={!isSigning}
        title={tr("Deposit to the agent", "Setor ke agen")}
        description={tr(
          "Sends test funds from your wallet to the agent's signer. The agent buys BNB with tUSDT and pays gas in tBNB, so it needs a little of both.",
          "Mengirim dana testnet dari wallet Anda ke signer agen. Agen membeli BNB dengan tUSDT dan membayar gas dengan tBNB, jadi butuh sedikit keduanya.",
        )}
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setDepositOpen(false)} disabled={isSigning}>
              {tr("Cancel", "Batal")}
            </button>
            <button type="button" className="btn-primary" onClick={() => void handleConfirmDeposit()} disabled={isSigning || !Number(depositAmount)}>
              {isSigning && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSigning ? tr("Confirm in wallet…", "Konfirmasi di wallet…") : tr(`Deposit ${tokenName(depositToken)}`, `Setor ${tokenName(depositToken)}`)}
            </button>
          </>
        }
      >
        <Field label={tr("Token", "Token")}>
          <Segmented<Token>
            value={depositToken}
            onChange={(t) => {
              setDepositToken(t);
              setDepositAmount(String(t === "BNB" ? TRADING_UI_CONFIG.DEPOSIT.DEFAULT_BNB : TRADING_UI_CONFIG.DEPOSIT.DEFAULT_USDT));
            }}
            options={tokenOptions}
          />
        </Field>
        <Field label={tr("Amount", "Jumlah")} htmlFor="deposit-amount">
          <div className="relative">
            <input
              id="deposit-amount"
              type="number"
              inputMode="decimal"
              step="any"
              min={TRADING_UI_CONFIG.DEPOSIT.MIN_AMOUNT}
              value={depositAmount}
              onChange={(e) => setDepositAmount(e.target.value)}
              className="field num pr-16"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-ink-3">{tokenName(depositToken)}</span>
          </div>
        </Field>
      </Modal>

      {/* Withdraw */}
      <Modal
        open={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        dismissable={!isSigning}
        title={tr("Withdraw from the agent", "Tarik dari agen")}
        description={
          <>
            {tr("The agent sends the tokens to ", "Agen mengirim token ke ")}
            <span className="font-mono text-ink">{userAddress ? shortHash(userAddress, 8, 6) : "—"}</span>.
          </>
        }
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setWithdrawOpen(false)} disabled={isSigning}>
              {tr("Cancel", "Batal")}
            </button>
            <button type="button" className="btn-primary" onClick={() => void handleConfirmWithdraw()} disabled={isSigning || !Number(withdrawAmount)}>
              {isSigning && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSigning ? tr("Processing…", "Memproses…") : tr(`Withdraw ${tokenName(withdrawToken)}`, `Tarik ${tokenName(withdrawToken)}`)}
            </button>
          </>
        }
      >
        <Field label={tr("Token", "Token")}>
          <Segmented<Token>
            value={withdrawToken}
            onChange={(t) => {
              setWithdrawToken(t);
              setWithdrawAmount(String(t === "BNB" ? TRADING_UI_CONFIG.WITHDRAW.DEFAULT_BNB : TRADING_UI_CONFIG.WITHDRAW.DEFAULT_USDT));
            }}
            options={tokenOptions}
          />
        </Field>
        <Field
          label={tr("Amount", "Jumlah")}
          htmlFor="withdraw-amount"
          hint={
            balances
              ? `${tr("Agent holds", "Agen memegang")} ${withdrawToken === "BNB" ? fmtNum(balances.bnb_balance, 4) : fmtNum(balances.usdt_balance, 4)} ${tokenName(withdrawToken)}`
              : undefined
          }
        >
          <div className="relative">
            <input
              id="withdraw-amount"
              type="number"
              inputMode="decimal"
              step="any"
              min={TRADING_UI_CONFIG.WITHDRAW.MIN_AMOUNT}
              value={withdrawAmount}
              onChange={(e) => setWithdrawAmount(e.target.value)}
              className="field num pr-16"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-ink-3">{tokenName(withdrawToken)}</span>
          </div>
        </Field>
      </Modal>

      {/* Start confirm */}
      <Modal
        open={confirmStart}
        onClose={() => setConfirmStart(false)}
        title={tr("Start the agent?", "Mulai agen?")}
        description={tr(
          "The agent scores BNB/USDT on seven factors (momentum, RSI, volume, Fear & Greed and a 24h Monte Carlo run) and Gemini explains the result. If the signal clears the guardrails, it swaps on PancakeSwap with the agent's funds. It repeats every 5 minutes until you press Stop or swap by hand.",
          "Agen memberi skor BNB/USDT dari tujuh faktor (momentum, RSI, volume, Fear & Greed, dan simulasi Monte Carlo 24 jam), lalu Gemini menjelaskan hasilnya. Jika sinyal lolos guardrail, agen swap di PancakeSwap memakai dana agen. Siklus diulang tiap 5 menit sampai Anda tekan Hentikan atau swap manual.",
        )}
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setConfirmStart(false)}>
              {tr("Cancel", "Batal")}
            </button>
            <button type="button" className="btn-primary" onClick={() => void handleStart()}>
              <Play className="h-3.5 w-3.5 fill-current" />
              {tr("Start agent", "Mulai agen")}
            </button>
          </>
        }
      >
        <dl className="rounded border border-line text-sm">
          {[
            [tr("Agent tBNB", "tBNB agen"), balances ? fmtNum(balances.bnb_balance, 4) : "—"],
            [tr("Agent tUSDT", "tUSDT agen"), balances ? fmtNum(balances.usdt_balance, 4) : "—"],
            [tr("Kept for gas", "Disisakan untuk gas"), `${GUARD.GAS_RESERVE_BNB} tBNB`],
            [tr("Entry threshold", "Ambang masuk"), `${GUARD.ALPHA_ENTRY_THRESHOLD * 100} pts`],
            [tr("Max size per trade", "Ukuran maks. per trade"), tr("25% of funds", "25% dana")],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between border-b border-line px-3 py-2 last:border-b-0">
              <dt className="text-ink-2">{k}</dt>
              <dd className="num text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      </Modal>
    </div>
  );
}
