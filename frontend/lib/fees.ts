/**
 * Fee quotes for Studio Next (consensus v0.6).
 *
 * Every write carries a fee deposit. The SDK quotes it from the network's
 * current prices and caps (`estimateTransactionFees`); the app only chooses how
 * much work to fund. Whatever is not used is refunded when the transaction
 * finalizes, so these are ceilings, not charges. The wallet must hold the stake
 * PLUS the deposit.
 *
 * UNITS MATTER. `executionBudgetPerRound` and `totalMessageFees` are amounts in
 * WEI (1 GEN = 10^18 wei), not gas-like counts: the Studio Next explorer shows a
 * simple storage write funded with an execution budget of 500,000,000,000,000
 * wei (0.0005 GEN). A budget given as 786,434 is 786,434 wei and the network
 * refuses it with BudgetTooLow. Time units are plain counts.
 *
 * These ceilings are generous starting values, NOT measured for this contract.
 * To measure them, run the contract tests with `gltest --fee-profile` and
 * replace the table with the generated fee-profile.json values (docs/FEES.md).
 */
import type { Client } from "@/lib/client";

const GEN = 10n ** 18n;
const milli = (n: bigint) => (GEN * n) / 1000n;

type Allocation = { leader: bigint; validator: bigint; exec: bigint; messages: bigint };

/** Writes that store a claim record: a few kilobytes of JSON. */
const BASE: Allocation = { leader: 200n, validator: 400n, exec: milli(10n), messages: 0n };

const PER_METHOD: Record<string, Partial<Allocation>> = {
  // refusals send GEN back, so these need a message budget
  create_bounty: { messages: milli(2n) },
  // payouts and refunds are child transfers
  settle_milestone: { messages: milli(5n) },
  reclaim_milestone: { messages: milli(5n) },
  cancel_bounty: { messages: milli(5n) },
  // fetches every page and calls a model, then stores a round
  request_verification: { leader: 2_000n, validator: 4_000n, exec: milli(50n) },
};

export type Fees = { distribution: unknown; feeValue: bigint };

export async function quoteFees(client: Client, functionName: string): Promise<Fees> {
  const a = { ...BASE, ...PER_METHOD[functionName] };
  const estimate = await client.estimateTransactionFees({
    leaderTimeunitsAllocation: a.leader,
    validatorTimeunitsAllocation: a.validator,
    executionBudgetPerRound: a.exec,
    totalMessageFees: a.messages,
    appealRounds: 0n,
    rotations: [1n],
  });
  return { distribution: estimate.distribution, feeValue: BigInt(estimate.feeValue) };
}
