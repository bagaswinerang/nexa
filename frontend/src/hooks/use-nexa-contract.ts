"use client";

import { useEffect } from "react";
import { bscTestnet } from "wagmi/chains";
import { useAccount, useReadContract, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import type { Address } from "viem";
import { NEXA_IDENTITY_ABI, NEXA_IDENTITY_ADDRESS } from "@/lib/contracts";

/** Metadata stored on-chain as a data: URI, so no IPFS pinning is needed. */
export function buildAgentMetadataUri(params: { owner: Address; agentWallet: Address }) {
  const metadata = {
    name: "Nexa Quant Agent",
    description:
      "BNB/USDT agent on BSC testnet. A deterministic 7-factor signal decides BUY/SELL/HOLD; Gemini explains it. Swaps on PancakeSwap V2.",
    strategy: "quant-v3",
    pair: "BNB/USDT",
    venue: "PancakeSwap V2",
    owner: params.owner,
    agent_wallet: params.agentWallet,
  };
  const json = JSON.stringify(metadata);
  const base64 = btoa(unescape(encodeURIComponent(json)));
  return `data:application/json;base64,${base64}`;
}

/**
 * Reads and registers the connected wallet's NexaAgentIdentity.
 * One identity per owner; it can't be transferred.
 */
export function useAgentIdentity() {
  const { address } = useAccount();
  const contract = { address: NEXA_IDENTITY_ADDRESS, abi: NEXA_IDENTITY_ABI, chainId: bscTestnet.id } as const;

  const agentOf = useReadContract({
    ...contract,
    functionName: "agentOf",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(address) },
  });
  const agentId = agentOf.data && agentOf.data > BigInt(0) ? agentOf.data : null;

  const info = useReadContract({
    ...contract,
    functionName: "agentInfo",
    args: agentId ? [agentId] : undefined,
    query: { enabled: agentId !== null },
  });

  const write = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: write.data, chainId: bscTestnet.id });

  useEffect(() => {
    if (receipt.isSuccess) {
      void agentOf.refetch();
      void info.refetch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receipt.isSuccess]);

  const register = (agentWallet: Address) => {
    if (!address) return;
    write.writeContract({
      ...contract,
      functionName: "register",
      args: [buildAgentMetadataUri({ owner: address, agentWallet }), agentWallet],
    });
  };

  return {
    contractAddress: NEXA_IDENTITY_ADDRESS,
    isLoading: agentOf.isLoading,
    readError: agentOf.error,
    agentId,
    agentWallet: info.data?.[1] ?? null,
    register,
    txHash: write.data,
    isSigning: write.isPending,
    isConfirming: receipt.isLoading,
    error: write.error ?? receipt.error,
    reset: write.reset,
  };
}
