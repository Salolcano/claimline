/** Every read and every write this console can make, in one place. */
import { CONFIGURED, CONTRACT, PREVIEW } from "@/lib/config";
import { FINAL, LATEST, readClient } from "@/lib/client";
import { SAMPLE_BOUNTIES, SAMPLE_STATS, SAMPLE_SUMMARIES } from "@/lib/sample";
import type { Bounty, BountySummary, Milestone, Stats } from "@/lib/types";

async function read(functionName: string, args: (string | number)[], final: boolean): Promise<string> {
  const raw = await readClient().readContract({
    address: CONTRACT,
    functionName,
    args,
    transactionHashVariant: final ? FINAL : LATEST,
  } as never);
  return typeof raw === "string" ? raw : raw == null ? "" : JSON.stringify(raw);
}

function json<T>(text: string, what: string): T {
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`The contract's answer for ${what} was not readable. Is the address a Claimline contract?`);
  }
}

const sample = PREVIEW && !CONFIGURED;

export async function getStats(final = false): Promise<Stats> {
  if (sample) return SAMPLE_STATS;
  return json<Stats>(await read("get_stats", [], final), "the totals");
}

export async function listBounties(offset = 0, limit = 30, final = false): Promise<BountySummary[]> {
  if (sample) return SAMPLE_SUMMARIES.slice(offset, offset + limit);
  return json<BountySummary[]>(await read("list_bounties", [offset, limit], final), "the bounty list");
}

export async function getBounty(id: string, final = false): Promise<Bounty | null> {
  if (sample) return SAMPLE_BOUNTIES.find((b) => b.id === id) ?? null;
  const text = await read("get_bounty", [id], final);
  return text ? json<Bounty>(text, `bounty ${id}`) : null;
}

// -- writes ------------------------------------------------------------------

/** A write, plus how to tell afterwards that the contract really did it. `check`
 *  reads the contract; it separates "the network accepted a transaction" from
 *  "the thing the person asked for is now true". */
export type Call = {
  title: string;
  functionName: string;
  args: (string | number)[];
  value: bigint;
  check: (final: boolean) => Promise<boolean>;
};

const milestoneIs = (b: Bounty, mid: string, test: (m: Milestone, n: Bounty) => boolean) => async (final: boolean) => {
  const n = await getBounty(b.id, final);
  const m = n?.milestones.find((x) => x.id === mid);
  return !!n && !!m && test(m, n);
};

export const calls = {
  create: (title: string, brief: string, builder: string, milestones: { text: string; reward: bigint }[],
           deadline: number, recovery: number, minPublishers: number, countBefore: number): Call => ({
    title: "Fund bounty",
    functionName: "create_bounty",
    args: [title, brief, builder, JSON.stringify(milestones.map((m) => ({ text: m.text, reward: m.reward.toString() }))),
           deadline, recovery, minPublishers],
    value: milestones.reduce((s, m) => s + m.reward, 0n),
    check: async (final) => Number((await getStats(final)).bounties) > countBefore,
  }),
  addEvidence: (b: Bounty, mid: string, url: string, note: string): Call => {
    const before = b.milestones.find((m) => m.id === mid)?.evidence.length ?? 0;
    return {
      title: "Register proof", functionName: "add_evidence", args: [b.id, mid, url, note], value: 0n,
      check: milestoneIs(b, mid, (m) => m.evidence.length === before + 1),
    };
  },
  replaceEvidence: (b: Bounty, mid: string, eid: string, url: string): Call => {
    const was = b.milestones.find((m) => m.id === mid)?.evidence.find((e) => e.id === eid)?.replaced ?? 0;
    return {
      title: "Replace page", functionName: "replace_evidence", args: [b.id, mid, eid, url], value: 0n,
      check: milestoneIs(b, mid, (m) => (m.evidence.find((e) => e.id === eid)?.replaced ?? 0) === was + 1),
    };
  },
  removeEvidence: (b: Bounty, mid: string, eid: string): Call => ({
    title: "Withdraw page", functionName: "remove_evidence", args: [b.id, mid, eid], value: 0n,
    check: milestoneIs(b, mid, (m) => !!m.evidence.find((e) => e.id === eid)?.removed),
  }),
  requestVerification: (b: Bounty, mid: string): Call => {
    const before = b.milestones.find((m) => m.id === mid)?.rounds ?? 0;
    return {
      title: "Verify milestone", functionName: "request_verification", args: [b.id, mid], value: 0n,
      check: milestoneIs(b, mid, (m) => m.rounds === before + 1),
    };
  },
  settle: (b: Bounty, mid: string): Call => ({
    title: "Settle milestone", functionName: "settle_milestone", args: [b.id, mid], value: 0n,
    check: milestoneIs(b, mid, (m) => m.state === "PAID" || m.state === "REFUNDED"),
  }),
  reclaim: (b: Bounty, mid: string): Call => ({
    title: "Reclaim reward", functionName: "reclaim_milestone", args: [b.id, mid], value: 0n,
    check: milestoneIs(b, mid, (m) => m.state === "REFUNDED"),
  }),
  cancel: (b: Bounty): Call => ({
    title: "Cancel bounty", functionName: "cancel_bounty", args: [b.id], value: 0n,
    check: async (final) => (await getBounty(b.id, final))?.state === "CANCELLED",
  }),
};
