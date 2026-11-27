"use client";

import dynamic from "next/dynamic";

// RainbowKit ConnectButton (+ semua UI wallet list) baru di-download
// begitu komponen ini nge-render, bukan ikut bundle awal tiap halaman.
const ConnectWalletContent = dynamic(() => import("./connect-wallet-content"), {
  ssr: false,
  loading: () => (
    <div className="h-9 w-36 shrink-0 rounded border border-line bg-panel" />
  ),
});

export default function ConnectWallet() {
  return <ConnectWalletContent />;
}
