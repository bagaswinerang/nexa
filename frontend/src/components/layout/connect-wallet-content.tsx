"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";

export default function ConnectWalletContent() {
  return (
    <div className="flex shrink-0 items-center">
      <ConnectButton
        label="Connect wallet"
        showBalance={{ smallScreen: false, largeScreen: true }}
        chainStatus={{ smallScreen: "none", largeScreen: "icon" }}
        accountStatus={{ smallScreen: "avatar", largeScreen: "address" }}
      />
    </div>
  );
}
