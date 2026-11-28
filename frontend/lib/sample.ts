/** Sample data, used ONLY when NEXT_PUBLIC_PREVIEW=1 so the interface can be
 *  browsed before a contract is deployed. Every screen that shows it says so.
 *  Nothing here is on chain. */
import type { Bounty, BountySummary, Milestone, Stats } from "@/lib/types";

const E = 10n ** 18n;
const gen = (n: number) => ((BigInt(Math.round(n * 1000)) * E) / 1000n).toString();
const a = (n: number) => `0x${n.toString(16).padStart(40, "0")}`;
const t0 = 1_798_000_000;
const CLIENT = a(0xc11e47), BUILDER = a(0xb17d3a);

const ms = (id: string, text: string, reward: number, state: Milestone["state"], extra: Partial<Milestone> = {}): Milestone => ({
  id, text, reward: gen(reward), state, result: "NONE", proposed_result: "NONE", proposed_at: 0, rounds: 0, last_round_at: 0, last_sig: "", voids: {},
  last_evidence_at: t0, evidence: [], round_log: [], settled_at: 0, ...extra,
});

export const SAMPLE_BOUNTIES: Bounty[] = [
  {
    id: "B0002", client: CLIENT, builder: BUILDER, title: "Ship the Orbit SDK", brief: "Public release with documentation.",
    min_publishers: 1, created_at: t0, deadline: t0 + 14 * 86400, recovery_window: 7 * 86400, state: "OPEN", total: gen(0.15),
    milestones: [
      ms("M1", "Version 1.0 of the SDK is released on the project's public repository", 0.1, "VERDICT_PROPOSED", {
        result: "MET", proposed_result: "MET", proposed_at: t0 + 3600, rounds: 1,
        evidence: [{ id: "E1", side: "SUPPORT", owner: BUILDER, url: "https://github.com/orbit/sdk/releases/tag/v1.0.0", note: "Release page", added_at: t0 + 60, replaced: 0, removed: false, previous: [] }],
        round_log: [{ round: 1, result: "MET", observed_at: t0 + 3600,
          conditions: [{ id: "K1", status: "SATISFIED", evidence_id: "E1", quote: "Release v1.0.0 published on 4 September 2026", reason: "dated release" }],
          evidence: [{ id: "E1", side: "SUPPORT", url: "https://github.com/orbit/sdk/releases/tag/v1.0.0", publisher: "github.com/orbit", availability: "READ", excerpt: "Release v1.0.0 published on 4 September 2026" }] }],
      }),
      ms("M2", "A documentation site covers every public function of the SDK", 0.05, "NEEDS_EVIDENCE", {
        result: "INCOMPLETE", rounds: 1,
        evidence: [{ id: "E1", side: "SUPPORT", owner: BUILDER, url: "https://docs.orbit.example/sdk", note: "", added_at: t0 + 90, replaced: 0, removed: false, previous: [] }],
        round_log: [{ round: 1, result: "INCOMPLETE", observed_at: t0 + 4000,
          conditions: [{ id: "K1", status: "UNCERTAIN", evidence_id: "", quote: "", reason: "no readable source" }],
          evidence: [{ id: "E1", side: "SUPPORT", url: "https://docs.orbit.example/sdk", publisher: "orbit.example", availability: "UNREADABLE", excerpt: "" }] }],
      }),
    ],
    payouts: [], log: [
      { at: t0, kind: "FUNDED", by: CLIENT, note: "150000000000000000 funded across 2 milestone(s)" },
      { at: t0 + 3600, kind: "ROUND_RECORDED", by: a(0xc0de), note: "M1: MET proposed; it stands for 300 seconds" }],
  },
  {
    id: "B0001", client: CLIENT, builder: a(0xfeed), title: "Redesign the onboarding flow", brief: "",
    min_publishers: 1, created_at: t0 - 86400, deadline: t0 + 5 * 86400, recovery_window: 86400, state: "COMPLETED", total: gen(0.3),
    milestones: [
      ms("M1", "A public prototype link shows the new three-step onboarding", 0.2, "PAID", { result: "MET", rounds: 1, settled_at: t0 - 3000 }),
      ms("M2", "A published write-up reports usability results with at least five participants", 0.1, "REFUNDED", { result: "NOT_MET", rounds: 1, settled_at: t0 - 1000 }),
    ],
    payouts: [{ milestone: "M1", to: a(0xfeed), amount: gen(0.2), at: t0 - 3000 }, { milestone: "M2", to: CLIENT, amount: gen(0.1), at: t0 - 1000 }],
    log: [{ at: t0 - 3000, kind: "SETTLED", by: a(0xc0de), note: "M1: MET, 200000000000000000 sent" }],
  },
];

export const SAMPLE_SUMMARIES: BountySummary[] = SAMPLE_BOUNTIES.map((b) => ({
  id: b.id, title: b.title, client: b.client, builder: b.builder, state: b.state, total: b.total, deadline: b.deadline,
  created_at: b.created_at, milestones: b.milestones.length,
  paid: b.milestones.filter((m) => m.state === "PAID").length,
  refunded: b.milestones.filter((m) => m.state === "REFUNDED").length,
  paid_amount: b.milestones.filter((m) => m.state === "PAID").reduce((s, m) => s + BigInt(m.reward), 0n).toString(),
  refunded_amount: b.milestones.filter((m) => m.state === "REFUNDED").reduce((s, m) => s + BigInt(m.reward), 0n).toString(),
  needs_attention: b.milestones.filter((m) => m.state === "NEEDS_EVIDENCE" || m.state === "VERDICT_PROPOSED").length,
}));

export const SAMPLE_STATS: Stats = { bounties: "2", paid: "1", refunded: "1", paid_total: gen(0.2), refunded_total: gen(0.1) };
