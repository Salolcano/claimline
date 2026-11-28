"use client";

import Link from "next/link";
import { useMemo } from "react";

import { BountyRow, ConfigNotice, ErrorNote, PreviewBanner } from "@/components/ui";
import { getStats, listBounties } from "@/lib/api";
import { CONFIGURED, PREVIEW } from "@/lib/config";
import { gen } from "@/lib/format";
import { useAsync, useNow } from "@/lib/hooks";

export default function Dashboard() {
  const live = CONFIGURED || PREVIEW;
  const stats = useAsync(() => getStats(false), "stats", 20_000, live);
  const list = useAsync(() => listBounties(0, 30, false), "bounties", 20_000, live);
  const now = useNow(15_000);
  const bounties = useMemo(() => list.data ?? [], [list.data]);

  const d = useMemo(() => {
    const held = bounties.filter((b) => b.state === "OPEN")
      .reduce((s, b) => s + BigInt(b.total) - BigInt(b.paid_amount) - BigInt(b.refunded_amount), 0n);
    const attention = bounties.filter((b) => b.state === "OPEN" && b.needs_attention > 0);
    const milestones = bounties.reduce((s, b) => s + b.milestones, 0);
    const done = bounties.reduce((s, b) => s + b.paid + b.refunded, 0);
    return { held, attention, milestones, done };
  }, [bounties]);

  const s = stats.data;
  return (
    <div className="wrap page">
      <PreviewBanner />
      <div className="page-head">
        <div><span className="label">Console</span><h1 className="h2">What the contract holds</h1></div>
        <Link className="btn primary" href="/bounties/new">Fund a bounty</Link>
      </div>
      <ConfigNotice />
      {live && (
        <div className="stack">
          {(stats.error || list.error) && <ErrorNote message={(stats.error ?? list.error) as string} retry={() => { stats.reload(); list.reload(); }} />}
          <section className="strip" aria-label="Totals">
            <div><div className="label">GEN in escrow</div><div className="val">{gen(d.held)}</div><div className="sub">across open bounties</div></div>
            <div><div className="label">GEN paid out</div><div className="val">{s ? gen(s.paid_total) : "—"}</div><div className="sub">to builders, lifetime</div></div>
            <div><div className="label">Bounties</div><div className="val">{s?.bounties ?? "—"}</div><div className="sub">{s ? `${s.paid} milestones paid` : ""}</div></div>
            <div><div className="label">Milestones finished</div><div className="val">{d.milestones ? `${d.done}/${d.milestones}` : "—"}</div><div className="sub">paid or returned</div></div>
          </section>

          <section className="card">
            <div className="label">Needs attention</div>
            <p className="muted" style={{ margin: "8px 0 14px", fontSize: 14 }}>Milestones waiting for a page to be fixed, a verification, or a payout.</p>
            {d.attention.length === 0 ? <div className="empty">Nothing is waiting on anyone right now.</div> : (
              <div className="rows">{d.attention.map((b) => <BountyRow key={b.id} b={b} now={now} />)}</div>
            )}
          </section>

          <section>
            <div className="label" style={{ marginBottom: 12 }}>Recent bounties</div>
            {list.loading && !list.data && <p className="muted">Reading the contract…</p>}
            <div className="rows">{bounties.slice(0, 5).map((b) => <BountyRow key={b.id} b={b} now={now} />)}</div>
          </section>
        </div>
      )}
    </div>
  );
}
