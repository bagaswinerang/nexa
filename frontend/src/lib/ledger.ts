import type { Tone } from "@/components/ui/kit";

/** Shared presentation rules for journal entries. */
export type LedgerKind = "gain" | "loss" | "deposit" | "withdrawal" | "swap" | "other";

export function ledgerKind(category: string): LedgerKind {
  switch (category) {
    case "Trade Profit":
    case "Staking Yield":
      return "gain";
    case "Trade Loss":
    case "Trading Fee":
      return "loss";
    case "Deposit":
      return "deposit";
    case "Withdrawal":
      return "withdrawal";
    case "Live Trade":
      return "swap";
    default:
      return "other";
  }
}

export const ledgerTone: Record<LedgerKind, Tone> = {
  gain: "up",
  loss: "down",
  deposit: "info",
  withdrawal: "warn",
  swap: "neutral",
  other: "neutral",
};

const LABELS: Record<string, { en: string; id: string }> = {
  "Trade Profit": { en: "Trade profit", id: "Profit trade" },
  "Trade Loss": { en: "Trade loss", id: "Rugi trade" },
  Deposit: { en: "Deposit", id: "Setoran" },
  Withdrawal: { en: "Withdrawal", id: "Penarikan" },
  "Trading Fee": { en: "Trading fee", id: "Biaya trading" },
  "Staking Yield": { en: "Staking yield", id: "Hasil staking" },
  "Live Trade": { en: "Swap", id: "Swap" },
};

export function ledgerLabel(category: string, language: "en" | "id") {
  return LABELS[category]?.[language] ?? category;
}

/** Sign shown in front of an amount. Swaps move value between assets, so no sign. */
export function ledgerSign(kind: LedgerKind) {
  if (kind === "swap" || kind === "other") return "";
  return kind === "gain" || kind === "deposit" ? "+" : "−";
}

/** Notes written by the backend carry machine prefixes; trim them for display. */
export function cleanLedgerNote(note: string | null | undefined) {
  return String(note || "")
    .replace(/^\[PancakeSwap On-Chain\]\s*/, "")
    .replace(/\s*[—-]\s*Ditukar\s*/, " · ")
    .replace(/\s*\.\s*Reasoning:[\s\S]*$/, "")
    .replace(/\s+menjadi\s+/, " → ")
    .replace(/\bBNBUSDT\b/g, "BNB/USDT");
}

export function isTxHash(hash: string | null | undefined): hash is string {
  return /^0x[a-fA-F0-9]{64}$/.test(hash || "");
}

export function explorerTxUrl(hash: string, pair?: string | null) {
  const base = String(pair || "").startsWith("t") ? "https://testnet.bscscan.com" : "https://bscscan.com";
  return `${base}/tx/${hash}`;
}
