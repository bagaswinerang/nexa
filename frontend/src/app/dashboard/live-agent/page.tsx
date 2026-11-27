"use client";

import { useAccount } from "wagmi";
import LivePancakeSwapCard from "@/components/dashboard/live-pancakeswap-card";
import { PageHeader, useTr } from "@/components/ui/kit";

export default function LiveAgentPage() {
  const tr = useTr();
  const { address } = useAccount();

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Live agent", "Agen live")}
        description={tr(
          "The agent trades tBNB/tUSDT on PancakeSwap from its own signer wallet, so it doesn't need a wallet popup per trade. Every swap has a BscScan hash.",
          "Agen trading tBNB/tUSDT di PancakeSwap dari wallet signer miliknya sendiri, jadi tidak perlu popup wallet tiap trade. Setiap swap punya hash BscScan.",
        )}
      />
      <LivePancakeSwapCard userAddress={address ? address.toLowerCase() : ""} />
    </div>
  );
}
