"use client";

import Link from "next/link";

import { addressLink, CONFIGURED, CONTRACT, NETWORK, PREVIEW } from "@/lib/config";
import { gen, RESULT_LABEL, short, span, STATE_LABEL, when } from "@/lib/format";
import type { BountySummary } from "@/lib/types";

export function StateChip({ state }: { state: string }) {
  const tone = state === "PAID" || state === "COMPLETED" ? "ok" : state === "NEEDS_EVIDENCE" ? "warn"
    : state === "VERDICT_PROPOSED" ? "info" : state === "CANCELLED" || state === "REFUNDED" ? "" : "ok";
  return <span className={`chip ${tone}`}>{STATE_LABEL[state] ?? state}</span>;
}

export function ResultChip({ result }: { result: string }) {
  if (result === "NONE") return null;
  const tone = result === "MET" ? "ok" : result === "NOT_MET" ? "bad" : "warn";
  return <span className={`chip ${tone}`}>{RESULT_LABEL[result] ?? result}</span>;
}

export function Addr({ value }: { value: string }) {
  return <span className="addr"><a href={addressLink(value)} target="_blank" rel="noreferrer" title={value}>{short(value)}</a></span>;
}

export function PreviewBanner() {
  if (!(PREVIEW && !CONFIGURED)) return null;
  return <div className="banner" role="note">Preview mode: this is sample data, not the chain. Deploy the contract and set <code className="inline">NEXT_PUBLIC_CONTRACT_ADDRESS</code> to go live.</div>;
}

export function ConfigNotice() {
  if (CONFIGURED || PREVIEW) return null;
  return (
    <div className="notice" role="alert">
      <div className="label">Not configured</div>
      <h3 className="h3" style={{ margin: "8px 0" }}>This console has no contract to read yet</h3>
      <p className="muted" style={{ marginTop: 0 }}>
        Deploy <code className="inline">contracts/claimline.py</code> to {NETWORK.name}, then set <code className="inline">NEXT_PUBLIC_CONTRACT_ADDRESS</code> in
        your Vercel project settings and redeploy. To look around first, set <code className="inline">NEXT_PUBLIC_PREVIEW=1</code>.
      </p>
    </div>
  );
}

export function ErrorNote({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="notice" role="alert" style={{ borderColor: "rgba(255,107,94,.5)" }}>
      <div className="label" style={{ color: "var(--bad)" }}>Could not read the contract</div>
      <p style={{ margin: "8px 0 12px" }}>{message}</p>
      {retry && <button className="btn small" onClick={retry}>Try again</button>}
    </div>
  );
}

export function Progress({ paid, refunded, total, live }: { paid: number; refunded: number; total: number; live: number }) {
  return (
    <div className="progress" aria-label={`${paid} of ${total} milestones paid`}>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < paid ? "paid" : i < paid + refunded ? "back" : i < paid + refunded + live ? "live" : ""} />
      ))}
    </div>
  );
}

export function BountyRow({ b, now }: { b: BountySummary; now: number }) {
  const open = b.state === "OPEN";
  const left = b.deadline - now;
  return (
    <Link href={`/bounties/${b.id}`} className="row">
      <div>
        <div className="stmt">{b.title}</div>
        <div className="meta">
          <span>client <Addr value={b.client} /></span>
          <span>builder <Addr value={b.builder} /></span>
          <span>{b.paid} of {b.milestones} milestone{b.milestones === 1 ? "" : "s"} paid</span>
          {open && <span>{left > 0 ? `closes in ${span(left)}` : `closed ${when(b.deadline)}`}</span>}
        </div>
        <Progress paid={b.paid} refunded={b.refunded} total={b.milestones} live={b.needs_attention} />
      </div>
      <div className="right">
        <div className="amount">{gen(b.total)} <span className="label">GEN</span></div>
        <StateChip state={b.state} />
        {b.needs_attention > 0 && open && <span className="chip warn">{b.needs_attention} need attention</span>}
      </div>
    </Link>
  );
}

export function ContractLine() {
  if (!CONFIGURED) return <span className="muted">not deployed yet</span>;
  return <a className="mono" style={{ color: "var(--info)", wordBreak: "break-all" }} href={addressLink(CONTRACT)} target="_blank" rel="noreferrer">{CONTRACT}</a>;
}
