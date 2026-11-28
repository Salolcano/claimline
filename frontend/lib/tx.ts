/**
 * Following one write through GenLayer, and claiming only what has been seen.
 *
 * "The network accepted a transaction" is not "the payment happened". A
 * payable call can succeed by refusing and sending the money back; a call can
 * be accepted while the contract's state has not caught up; and an accepted
 * transaction is not final until GenLayer finalizes it. So a write passes
 * through five separate gates before the interface says it is done:
 *
 *   1. the wallet signed and a hash came back
 *   2. validators accepted it            (statusName ACCEPTED or FINALIZED)
 *   3. the leader's execution succeeded  (not a refusal, not a refund)
 *   4. the contract's own state shows the effect   (call.check, latest state)
 *   5. the same is true of FINALIZED state         (call.check, final state)
 *
 * Money language is only used after gate 5.
 */
import { CONTRACT, txLink } from "@/lib/config";
import type { Call } from "@/lib/api";
import type { Client } from "@/lib/client";
import { quoteFees } from "@/lib/fees";
import { gen } from "@/lib/format";

export type Phase = "IDLE" | "WALLET" | "SUBMITTED" | "VALIDATING" | "ACCEPTED" | "CHECKING" | "RECORDED" | "FINAL" | "FAILED";
export type FailureKind =
  | "WALLET_REJECTED" | "INSUFFICIENT_FUNDS" | "WRONG_NETWORK" | "CONTRACT_REFUSED" | "NO_CONSENSUS"
  | "TRANSACTION_FAILED" | "STATE_NOT_CAUGHT_UP" | "TIMEOUT" | "FEE_QUOTE_FAILED";

export type TxState = {
  phase: Phase;
  title?: string;
  hash?: string;
  link?: string;
  statuses: string[];
  message?: string;
  /** the fee deposit quoted for this write; unused budget is refunded at finalization */
  fee?: string;
  failure?: FailureKind;
  /** the effect is visible in the newest state, which may still be reverted */
  recorded: boolean;
  /** the effect is visible in FINALIZED state */
  final: boolean;
};

export const idle: TxState = { phase: "IDLE", statuses: [], recorded: false, final: false };

export const RUNGS: { phase: Phase; label: string }[] = [
  { phase: "WALLET", label: "Signed" },
  { phase: "SUBMITTED", label: "Submitted" },
  { phase: "VALIDATING", label: "Validators" },
  { phase: "ACCEPTED", label: "Accepted" },
  { phase: "RECORDED", label: "In contract state" },
  { phase: "FINAL", label: "Final" },
];
const ORDER: Phase[] = ["IDLE", "WALLET", "SUBMITTED", "VALIDATING", "ACCEPTED", "CHECKING", "RECORDED", "FINAL"];
export const reached = (state: TxState, phase: Phase) => ORDER.indexOf(state.phase) >= ORDER.indexOf(phase) && state.phase !== "FAILED";

const ACCEPTED = new Set(["ACCEPTED", "FINALIZED"]);
const UNDECIDED = new Set(["UNDETERMINED", "LEADER_TIMEOUT", "VALIDATORS_TIMEOUT", "CANCELED"]);
const TAGS = ["[EXPECTED]", "[EXTERNAL]", "[TRANSIENT]", "[LLM_ERROR]", "[REFUNDED]"];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function sentence(text: string): string {
  let out = (text ?? "").trim();
  for (const tag of TAGS) if (out.startsWith(tag)) out = out.slice(tag.length).trim();
  out = out.replace(/\b\d{10}\b/g, (d) => {
    const v = Number(d);
    return v > 1_600_000_000 && v < 4_000_000_000
      ? new Date(v * 1000).toISOString().replace("T", " ").replace(/:\d\d\.\d+Z$/, " UTC") : d;
  });
  return out.charAt(0).toUpperCase() + out.slice(1);
}

export function walletFailure(err: unknown): { message: string; kind: FailureKind } {
  const code = (err as { code?: number })?.code;
  const raw = String((err as { message?: string })?.message ?? err ?? "");
  if (code === 4001 || /user rejected|denied/i.test(raw)) return { message: "You rejected the transaction in your wallet.", kind: "WALLET_REJECTED" };
  if (/FeeValueMustBeNonZero/i.test(raw)) return { message: "The network requires a fee deposit and none was attached.", kind: "TRANSACTION_FAILED" };
  if (/insufficient/i.test(raw)) return { message: "That account does not have enough GEN for this transaction.", kind: "INSUFFICIENT_FUNDS" };
  if (/chain|network/i.test(raw)) return { message: "Your wallet is on a different network. Switch it to GenLayer Studio Next.", kind: "WRONG_NETWORK" };
  return { message: raw ? sentence(raw.slice(0, 280)) : "The wallet could not send this transaction.", kind: "TRANSACTION_FAILED" };
}

type Leader = { execution_result?: string; executionResult?: string; result?: { payload?: unknown } };
type Receipt = {
  statusName?: string;
  txExecutionResultName?: string;
  resultName?: string;
  consensusData?: { leaderReceipt?: Leader[] };
  consensus_data?: { leader_receipt?: Leader[] };
};

function decode(payload: unknown): string {
  let text = typeof payload === "string" ? payload : "";
  try { if (text && /^[A-Za-z0-9+/=]+$/.test(text)) text = atob(text); } catch { /* not base64 */ }
  return text.replace(/[^\x20-\x7e]+/g, " ").trim();
}

/** Did the contract run, or did it refuse? A refused payable call still
 *  "succeeds" on chain, because it returns the money: that is a refusal. */
export function refusalOf(tx: Receipt): string | null {
  // Studio Next: accepted/finalized is not success unless execution also finished with a return value
  const named = tx.txExecutionResultName ?? tx.resultName;
  if (named && named !== "FINISHED_WITH_RETURN") {
    return `The contract did not finish successfully (${named.toLowerCase().replaceAll("_", " ")}).`;
  }
  const list = tx.consensus_data?.leader_receipt ?? tx.consensusData?.leaderReceipt ?? [];
  const leader = Array.isArray(list) ? list[0] : undefined;
  if (!leader) return null;
  const execution = leader.execution_result ?? leader.executionResult;
  const text = decode(leader.result?.payload);
  if (execution && execution !== "SUCCESS") return sentence(text) || "The contract refused this transaction.";
  const refunded = /\[REFUNDED\]\s*(.*)/.exec(text);
  return refunded ? `${sentence(refunded[1]) || "The deposit was not accepted."} The GEN was sent back.` : null;
}

export async function runWrite(opts: {
  client: Client; poller: Client; call: Call; onUpdate: (s: TxState) => void; pollMs?: number;
}): Promise<TxState> {
  const { client, poller, call } = opts;
  const pollMs = opts.pollMs ?? 4000;
  let state: TxState = { ...idle, phase: "WALLET", title: call.title };
  const set = (patch: Partial<TxState>) => { state = { ...state, ...patch }; opts.onUpdate(state); return state; };
  const fail = (message: string, failure: FailureKind) => set({ phase: "FAILED", message, failure });
  const see = (status?: string) => {
    if (status && state.statuses[state.statuses.length - 1] !== status) set({ statuses: [...state.statuses, status] });
  };

  set({});
  // Studio Next charges a fee deposit on every write. Quote it from live prices.
  let fees: Awaited<ReturnType<typeof quoteFees>>;
  try {
    fees = await quoteFees(client, call.functionName);
  } catch (err) {
    const raw = String((err as { message?: string })?.message ?? err ?? "").slice(0, 240);
    return fail(`Could not get a fee quote from the network${raw ? `: ${raw}` : ""}.`, "FEE_QUOTE_FAILED");
  }
  set({ fee: fees.feeValue > 0n && fees.feeValue < 10n ** 12n ? "less than 0.000001" : gen(fees.feeValue, 6) });

  let hash: string;
  try {
    hash = (await client.writeContract({
      address: CONTRACT, functionName: call.functionName, args: call.args, value: call.value,
      fees: { distribution: fees.distribution, feeValue: fees.feeValue },
    } as never)) as unknown as string;
  } catch (err) {
    const f = walletFailure(err);
    return fail(f.message, f.kind);
  }
  set({ phase: "SUBMITTED", hash, link: txLink(hash) });

  let tx: Receipt;
  try {
    tx = (await poller.getTransaction({ hash } as never)) as Receipt;
  } catch {
    return fail("The wallet returned a hash, but GenLayer has no record of the transaction yet. Check the explorer.", "TRANSACTION_FAILED");
  }
  see(tx.statusName);
  set({ phase: "VALIDATING" });

  const started = Date.now();
  while (!tx.statusName || !ACCEPTED.has(tx.statusName)) {
    if (tx.statusName && UNDECIDED.has(tx.statusName)) {
      return fail("The validators did not reach a decision, so nothing changed. It is safe to send again.", "NO_CONSENSUS");
    }
    if (Date.now() - started > 20 * 60_000) {
      return fail("This is taking longer than twenty minutes. It may still complete; check the explorer before sending again.", "TIMEOUT");
    }
    await sleep(pollMs);
    try { tx = (await poller.getTransaction({ hash } as never)) as Receipt; see(tx.statusName); } catch { /* keep polling */ }
  }
  set({ phase: "ACCEPTED" });

  // gate 3: accepted is not the same as executed
  const refusal = refusalOf(tx);
  if (refusal) return fail(refusal, "CONTRACT_REFUSED");

  // gate 4: the contract's own state must show the effect
  set({ phase: "CHECKING" });
  let seen = false;
  for (let i = 0; i < 45 && !seen; i++) {
    try { seen = await call.check(false); } catch { seen = false; }
    if (!seen) await sleep(pollMs);
  }
  if (!seen) {
    return fail("The network accepted the transaction, but the contract's state does not show the result. Do not treat it as done; reload and check the bounty.", "STATE_NOT_CAUGHT_UP");
  }
  set({ recorded: true, phase: "RECORDED" });

  // gate 5: finality, confirmed against finalized state
  for (let i = 0; i < 120 && !state.final; i++) {
    await sleep(8000);
    try {
      tx = (await poller.getTransaction({ hash } as never)) as Receipt;
      see(tx.statusName);
      if (tx.statusName === "FINALIZED" && (await call.check(true))) set({ final: true, phase: "FINAL" });
    } catch { /* keep the last state seen */ }
  }
  return state;
}
