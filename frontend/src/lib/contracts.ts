/**
 * NexaAgentIdentity (contracts/src/NexaAgentIdentity.sol): a soulbound
 * ERC-721 that links one owner to one agent wallet and a metadata URI.
 */

import { env } from "./env";

export const NEXA_IDENTITY_ADDRESS = env.NEXA_IDENTITY_ADDRESS;

export const NEXA_IDENTITY_ABI = [
  {
    type: "function",
    name: "register",
    stateMutability: "nonpayable",
    inputs: [
      { name: "uri", type: "string" },
      { name: "wallet", type: "address" },
    ],
    outputs: [{ name: "agentId", type: "uint256" }],
  },
  {
    type: "function",
    name: "setAgentURI",
    stateMutability: "nonpayable",
    inputs: [
      { name: "agentId", type: "uint256" },
      { name: "uri", type: "string" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "setAgentWallet",
    stateMutability: "nonpayable",
    inputs: [
      { name: "agentId", type: "uint256" },
      { name: "wallet", type: "address" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "agentOf",
    stateMutability: "view",
    inputs: [{ name: "", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "agentInfo",
    stateMutability: "view",
    inputs: [{ name: "agentId", type: "uint256" }],
    outputs: [
      { name: "owner", type: "address" },
      { name: "wallet", type: "address" },
      { name: "uri", type: "string" },
    ],
  },
  {
    type: "function",
    name: "totalAgents",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "event",
    name: "AgentRegistered",
    inputs: [
      { name: "agentId", type: "uint256", indexed: true },
      { name: "owner", type: "address", indexed: true },
      { name: "agentWallet", type: "address", indexed: false },
      { name: "uri", type: "string", indexed: false },
    ],
  },
  { type: "error", name: "AlreadyRegistered", inputs: [] },
  { type: "error", name: "EmptyAgentURI", inputs: [] },
  { type: "error", name: "NotAgentOwner", inputs: [] },
  { type: "error", name: "NonTransferable", inputs: [] },
] as const;
