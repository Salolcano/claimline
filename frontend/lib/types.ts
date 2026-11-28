export type BountyState = "OPEN" | "COMPLETED" | "CANCELLED";
export type MilestoneState = "OPEN" | "NEEDS_EVIDENCE" | "VERDICT_PROPOSED" | "PAID" | "REFUNDED";
export type Result = "NONE" | "MET" | "NOT_MET" | "INCONCLUSIVE" | "INCOMPLETE";
export type CondStatus = "SATISFIED" | "UNSATISFIED" | "UNCERTAIN";
export type Availability = "READ" | "MISSING" | "UNREADABLE";

export type Evidence = {
  id: string; side: "SUPPORT" | "CONTRADICT"; owner: string; url: string; note: string;
  added_at: number; replaced: number; removed: boolean; previous: string[];
};
export type RoundCondition = { id: string; status: CondStatus; evidence_id: string; quote: string; reason: string };
export type RoundEvidence = { id: string; side: string; url: string; publisher: string; availability: Availability; excerpt: string };
export type Round = { round: number; result: Result; observed_at: number; conditions: RoundCondition[]; evidence: RoundEvidence[] };
export type LogEntry = { at: number; kind: string; by: string; note: string };

export type Milestone = {
  id: string; text: string; reward: string; state: MilestoneState; result: Result; proposed_result: Result;
  proposed_at: number; rounds: number; last_round_at: number; last_sig: string; voids: Record<string, number>; last_evidence_at: number; evidence: Evidence[]; round_log: Round[]; settled_at: number;
};

export type Bounty = {
  id: string; client: string; builder: string; title: string; brief: string; min_publishers: number;
  created_at: number; deadline: number; recovery_window: number; state: BountyState; total: string;
  milestones: Milestone[]; payouts: { milestone: string; to: string; amount: string; at: number }[]; log: LogEntry[];
};

export type BountySummary = {
  id: string; title: string; client: string; builder: string; state: BountyState; total: string; deadline: number;
  created_at: number; milestones: number; paid: number; refunded: number; paid_amount: string; refunded_amount: string; needs_attention: number;
};

export type Stats = { bounties: string; paid: string; refunded: string; paid_total: string; refunded_total: string };
