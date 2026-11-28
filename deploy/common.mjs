// Shared by every script here. Studio Next, exactly as the hackathon publishes it.
import * as chains from "genlayer-js/chains";
import { createAccount, createClient } from "genlayer-js";

export const NETWORK = {
  chainId: 61997,
  rpc: "https://studio-next.genlayer.com/api",
  explorer: "https://explorer-studio-next.genlayer.com",
};

const base = chains.studioDevnet ?? chains.studioDev ?? chains.studionext ?? chains.studioNext ?? chains.studionet ?? {};
export const chain = {
  ...base,
  id: NETWORK.chainId,
  name: "GenLayer Studio Next",
  rpcUrls: { default: { http: [NETWORK.rpc] } },
  blockExplorers: { default: { name: "GenLayer Explorer", url: NETWORK.explorer } },
};

export function accountFrom(envName) {
  const key = process.env[envName];
  if (!key || !/^0x[0-9a-fA-F]{64}$/.test(key)) {
    throw new Error(`Set ${envName} to a 0x-prefixed 32-byte private key. Use a throwaway test key, never a real one.`);
  }
  return createAccount(key);
}

export const clientFor = (account) => createClient({ chain, account });
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Raw JSON-RPC, for the few things (balances) the client library may not wrap. */
export async function rpc(method, params = []) {
  const res = await fetch(NETWORK.rpc, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const body = await res.json();
  if (body.error) throw new Error(`${method}: ${body.error.message ?? JSON.stringify(body.error)}`);
  return body.result;
}

export async function balanceOf(address) {
  try {
    return BigInt(await rpc("eth_getBalance", [address, "latest"]));
  } catch {
    return undefined;
  }
}

/**
 * Studio Next charges a fee deposit on every deploy and write. Same allocations as
 * frontend/lib/fees.ts. executionBudgetPerRound and totalMessageFees are WEI amounts
 * (1 GEN = 1e18), not gas counts; unused budget is refunded at finalization.
 */
const GEN = 10n ** 18n;
const milli = (n) => (GEN * n) / 1000n;
const BASE = { leader: 200n, validator: 400n, exec: milli(10n), messages: 0n };
const PER_METHOD = {
  deploy: { exec: milli(50n) },          // stores the contract code
  create_bounty: { messages: milli(2n) },
  settle_milestone: { messages: milli(5n) },
  reclaim_milestone: { messages: milli(5n) },
  cancel_bounty: { messages: milli(5n) },
  request_verification: { leader: 2000n, validator: 4000n, exec: milli(50n) },
};
export async function quoteFees(client, name) {
  const a = { ...BASE, ...(PER_METHOD[name] ?? {}) };
  const estimate = await client.estimateTransactionFees({
    leaderTimeunitsAllocation: a.leader,
    validatorTimeunitsAllocation: a.validator,
    executionBudgetPerRound: a.exec,
    totalMessageFees: a.messages,
    appealRounds: 0n,
    rotations: [1n],
  });
  return { distribution: estimate.distribution, feeValue: estimate.feeValue };
}
