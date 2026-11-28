"use client";

import Link from "next/link";

import { Addr, ConfigNotice, ErrorNote, PreviewBanner } from "@/components/ui";
import { getBounty, listBounties } from "@/lib/api";
import { CONFIGURED, PREVIEW } from "@/lib/config";
import { when } from "@/lib/format";
import { useAsync } from "@/lib/hooks";

const KIND: Record<string, string> = {
  FUNDED: "Bounty funded", EVIDENCE_ADDED: "Proof registered", EVIDENCE_REPLACED: "Page replaced", EVIDENCE_REMOVED: "Page withdrawn",
  PROPOSAL_VOIDED: "Verdict voided", ROUND_RECORDED: "Round recorded", SETTLED: "Milestone settled", RECLAIMED: "Reward returned", CANCELLED: "Cancelled",
};

export default function Activity() {
  const live = CONFIGURED || PREVIEW;
  const feed = useAsync(async () => {
    const recent = await listBounties(0, 12, false);
    const full = await Promise.all(recent.map((b) => getBounty(b.id, false)));
    return full.flatMap((b) => (b ? b.log.map((l) => ({ ...l, id: b.id, title: b.title })) : []))
      .sort((a, b) => b.at - a.at).slice(0, 80);
  }, "activity", 30_000, live);

  return (
    <div className="wrap page">
      <PreviewBanner />
      <div className="page-head"><div><span className="label">Activity</span><h1 className="h2">Every move, in order</h1></div></div>
      <ConfigNotice />
      {live && (
        <>
          {feed.error && <ErrorNote message={feed.error} retry={feed.reload} />}
          {feed.loading && !feed.data && <p className="muted">Reading the contract…</p>}
          {feed.data && feed.data.length === 0 && <div className="empty">Nothing has happened yet.</div>}
          <div className="card"><div className="feed">
            {feed.data?.map((e, i) => (
              <Link key={`${e.id}-${e.at}-${i}`} href={`/bounties/${e.id}`}>
                <span className="mono muted" style={{ fontSize: 12 }}>{when(e.at)}</span>
                <span className="what"><b>{KIND[e.kind] ?? e.kind}</b> · <span className="muted">{e.title}</span><br /><span className="muted" style={{ fontSize: 13 }}>{e.note}</span></span>
                <span><Addr value={e.by} /></span>
              </Link>
            ))}
          </div></div>
        </>
      )}
    </div>
  );
}
