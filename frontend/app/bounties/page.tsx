"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { BountyRow, ConfigNotice, ErrorNote, PreviewBanner } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { listBounties } from "@/lib/api";
import { CONFIGURED, PREVIEW } from "@/lib/config";
import { useAsync, useNow } from "@/lib/hooks";

const FILTERS = [{ id: "ALL", label: "All" }, { id: "OPEN", label: "Open" }, { id: "COMPLETED", label: "Completed" }, { id: "CANCELLED", label: "Cancelled" }, { id: "MINE", label: "Mine" }];

export default function Bounties() {
  const live = CONFIGURED || PREVIEW;
  const wallet = useWallet();
  const list = useAsync(() => listBounties(0, 30, false), "bounties", 20_000, live);
  const now = useNow(30_000);
  const [filter, setFilter] = useState("ALL");
  const [q, setQ] = useState("");

  const shown = useMemo(() => (list.data ?? []).filter((b) => {
    const mine = !!wallet.account && (b.client.toLowerCase() === wallet.account || b.builder.toLowerCase() === wallet.account);
    const okFilter = filter === "ALL" || (filter === "MINE" ? mine : b.state === filter);
    return okFilter && (!q.trim() || (b.title + b.id + b.client + b.builder).toLowerCase().includes(q.trim().toLowerCase()));
  }), [list.data, filter, q, wallet.account]);

  return (
    <div className="wrap page">
      <PreviewBanner />
      <div className="page-head">
        <div><span className="label">Registry</span><h1 className="h2">Bounties</h1></div>
        <Link className="btn primary" href="/bounties/new">Fund a bounty</Link>
      </div>
      <ConfigNotice />
      {live && (
        <>
          <div className="tabs" role="group" aria-label="Filter">
            {FILTERS.map((f) => (<button key={f.id} className="tab" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</button>))}
          </div>
          <div className="field" style={{ marginBottom: 18, maxWidth: 420 }}>
            <label htmlFor="q" className="label">Search</label>
            <input id="q" className="input" placeholder="A title, or an address" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {list.error && <ErrorNote message={list.error} retry={list.reload} />}
          {list.loading && !list.data && <p className="muted">Reading the contract…</p>}
          {filter === "MINE" && !wallet.account && <p className="muted">Connect a wallet to see your bounties.</p>}
          {list.data && shown.length === 0 && !(filter === "MINE" && !wallet.account) && (
            <div className="empty">{list.data.length === 0 ? "No bounties yet. Fund the first one." : "No bounties match this filter."}</div>
          )}
          <div className="rows">{shown.map((b) => <BountyRow key={b.id} b={b} now={now} />)}</div>
        </>
      )}
    </div>
  );
}
