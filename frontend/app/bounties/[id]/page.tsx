"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";

import { Addr, ConfigNotice, ErrorNote, PreviewBanner, ResultChip, StateChip } from "@/components/ui";
import { TxPanel, useTx } from "@/components/tx";
import { useWallet } from "@/components/wallet";
import { calls, getBounty, type Call } from "@/lib/api";
import { CONFIGURED, PREVIEW, WINDOWS } from "@/lib/config";
import { gen, span, when } from "@/lib/format";
import { useAsync, useNow } from "@/lib/hooks";
import type { Availability, Bounty, CondStatus, Evidence, Milestone } from "@/lib/types";

const AVAIL: Record<Availability, { label: string; tone: string }> = {
  READ: { label: "Read", tone: "ok" }, MISSING: { label: "Not found", tone: "bad" }, UNREADABLE: { label: "Unreadable", tone: "warn" },
};
const COND: Record<CondStatus, { label: string; tone: string }> = {
  SATISFIED: { label: "Requirement met", tone: "ok" }, UNSATISFIED: { label: "Contradicted", tone: "bad" }, UNCERTAIN: { label: "Uncertain", tone: "warn" },
};
const SKEW = 3;

function httpsOk(url: string): string | undefined {
  const u = url.trim();
  if (!/^https:\/\/[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:443)?([/?#]|$)/i.test(u)) return "Use a full https:// address on a public host.";
  if (u.length > 400) return "That address is longer than 400 characters.";
  return undefined;
}

export default function BountyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const live = CONFIGURED || PREVIEW;
  const wallet = useWallet();
  const tx = useTx();
  const now = useNow(1000);
  const latest = useAsync(() => getBounty(id, false), `bounty:${id}:latest`, 15_000, live);
  const final = useAsync(() => getBounty(id, true), `bounty:${id}:final`, 30_000, live);
  const b = latest.data ?? undefined;

  // once a transaction is final, re-read finalized state so payment language can be confirmed
  useEffect(() => { if (tx.state.final) final.reload(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [tx.state.final]);

  const send = (call: Call) => tx.run(call, () => { latest.reload(); });

  if (!live) return <div className="wrap page"><ConfigNotice /></div>;
  if (latest.loading && !latest.data) return <div className="wrap page"><p className="muted">Reading the contract…</p></div>;
  if (latest.error) return <div className="wrap page"><ErrorNote message={latest.error} retry={latest.reload} /></div>;
  if (!b) return <div className="wrap page"><div className="empty">There is no bounty {id}. <Link href="/bounties" style={{ color: "var(--info)" }}>See all bounties</Link></div></div>;

  const me = wallet.account;
  const isClient = !!me && me === b.client;
  const isBuilder = !!me && me === b.builder;
  const expired = now > b.deadline + b.recovery_window;
  const sum = (state: Milestone["state"][]) => b.milestones.filter((m) => state.includes(m.state)).reduce((s, m) => s + BigInt(m.reward), 0n);
  const paid = sum(["PAID"]);
  const returned = sum(["REFUNDED"]);
  const held = BigInt(b.total) - paid - returned;
  const finalState = (mid: string) => final.data?.milestones.find((m) => m.id === mid)?.state;

  const why = (m: Milestone) => {
    const live = m.evidence.filter((e) => !e.removed);
    const support = live.filter((e) => e.side === "SUPPORT").length;
    const waitRead = m.last_evidence_at + WINDOWS.evidenceSettleDelay + SKEW - now;
    const left = m.proposed_at + WINDOWS.challengePeriod + SKEW - now;
    const active = b.state === "OPEN" && (m.state === "OPEN" || m.state === "NEEDS_EVIDENCE");
    const sig = JSON.stringify(live.map((e) => [e.id, e.url]).sort());
    const lastSig = m.last_sig ? m.last_sig : "";
    const unchanged = m.rounds > 0 && lastSig !== "" && sig === lastSig;
    const retryIn = m.last_round_at + WINDOWS.retryDelay + SKEW - now;
    const verify = !active ? `This milestone is ${m.state.toLowerCase().replace("_", " ")}.`
      : expired ? "The return window has passed. The reward can now be returned."
      : support === 0 ? "The builder has not registered a proof page yet."
      : waitRead > 0 ? `The builder's pages must sit for ${WINDOWS.evidenceSettleDelay}s before they are read. ${waitRead}s left, so mistakes can still be fixed.`
      : unchanged && retryIn > 0 ? `No page has changed since the last round. Unchanged pages can be read again in ${span(retryIn)}, or sooner once a page changes.` : "";
    const settle = m.state !== "VERDICT_PROPOSED" ? "" : left > 0 ? `The challenge period ends in ${span(left)}.` : "";
    // a reward only returns without a verdict once the deadline and the return window are over
    const reclaimOk = active && expired;
    const reclaimWhy = reclaimOk ? "" : !active ? "" : `The reward can only be returned after the return window, which ends ${when(b.deadline + b.recovery_window)}.`;
    return { support, waitRead, left, active, verify, settle, reclaimOk, reclaimWhy };
  };

  // one plain sentence about what to do now, for whoever is looking
  const open = b.milestones.find((m) => m.state !== "PAID" && m.state !== "REFUNDED");
  const next: { title: string; body: string } = !me
    ? { title: "Connect your wallet", body: "You can read everything without one. To act, click Connect wallet at the top right." }
    : b.state === "COMPLETED" ? { title: "All done", body: "Every milestone has been paid or returned. See the Money section for the totals." }
    : b.state === "CANCELLED" ? { title: "Cancelled", body: "The bounty was withdrawn and the funds returned." }
    : !open ? { title: "Nothing left to do", body: "" }
    : (() => {
        const w = why(open);
        const label = `milestone ${open.id.slice(1)}`;
        if (open.state === "VERDICT_PROPOSED") {
          return w.left > 0
            ? { title: "Wait a few minutes", body: `The validators decided ${label} is ${open.proposed_result === "MET" ? "met" : "not met"}. There is a short safety wait before payment, about ${span(w.left)} left. Then press Settle on that milestone.` }
            : { title: `Settle ${label}`, body: "The safety wait is over. Press Settle on the milestone below to move the money." };
        }
        if (open.state === "NEEDS_EVIDENCE") return { title: "The builder's proof needs a fix", body: `None of the builder's pages for ${label} could be read, so nothing was decided and nobody lost anything. The builder can replace a page or add a new one, then anyone can press Verify again. The funder's pages can never block this.` };
        if (w.support === 0) {
          return isBuilder ? { title: `Add proof for ${label}`, body: "Paste the address of a public web page that shows this milestone is done, in the milestone below." }
            : { title: "Waiting for the builder", body: `No proof has been registered for ${label} yet.` };
        }
        return w.waitRead > 0 ? { title: "Almost ready to verify", body: `Proof is added for ${label}. Wait about ${span(w.waitRead)} so there is time to fix mistakes, then press Verify.` }
          : { title: `Press Verify on ${label}`, body: "The validators will read the proof and decide. This takes a minute or two." };
      })();

  const cancelOk = isClient && b.state === "OPEN" && b.milestones.every((m) => m.state === "OPEN" && m.evidence.length === 0 && m.rounds === 0);

  return (
    <div className="wrap page">
      <PreviewBanner />
      <div className="label" style={{ marginBottom: 10 }}><Link href="/bounties">Bounties</Link> / <span className="mono">{b.id}</span></div>
      <div className="page-head" style={{ marginBottom: 20 }}>
        <div style={{ maxWidth: 800 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}><StateChip state={b.state} />{isClient && <span className="chip info">You funded this</span>}{isBuilder && <span className="chip info">You are the builder</span>}</div>
          <h1 className="h2">{b.title}</h1>
          {b.brief && <p className="muted" style={{ margin: "12px 0 0", maxWidth: 680 }}>{b.brief}</p>}
        </div>
      </div>

      <div className="notice" style={{ marginBottom: 18, borderColor: "rgba(200,255,61,.45)" }}>
        <div className="label signal">Your next step</div>
        <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-.02em", margin: "6px 0 4px" }}>{next.title}</div>
        <div className="muted">{next.body}</div>
      </div>

      <div className="detail">
        <div className="stack">
          {b.milestones.map((m) => (
            <MilestoneCard key={m.id} b={b} m={m} me={me} isClient={isClient} isBuilder={isBuilder} busy={tx.busy}
              w={why(m)} confirmed={finalState(m.id) === m.state} send={send} />
          ))}
        </div>

        <aside className="stack" style={{ position: "sticky", top: 84 }}>
          <TxPanel state={tx.state} onClose={tx.reset} />
          <section className="card">
            <div className="label">Money</div>
            <div className="amount" style={{ margin: "6px 0 14px" }}>{gen(b.total)} <span className="label">GEN funded</span></div>
            <dl className="kv" style={{ gridTemplateColumns: "120px 1fr" }}>
              <dt>Held</dt><dd className="mono">{gen(held)}</dd>
              <dt>Paid to builder</dt><dd className="mono">{gen(paid)}</dd>
              <dt>Returned</dt><dd className="mono">{gen(returned)}</dd>
            </dl>
            <div className="bar" style={{ marginTop: 14 }}><span style={{ width: `${Number((paid * 100n) / (BigInt(b.total) || 1n))}%` }} /></div>
          </section>
          <section className="card">
            <div className="label">People</div>
            <dl className="kv" style={{ marginTop: 10 }}>
              <dt>Funder</dt><dd><Addr value={b.client} /></dd>
              <dt>Builder</dt><dd><Addr value={b.builder} /></dd>
              <dt>Proof closes</dt><dd>{when(b.deadline)}</dd>
              <dt>Publishers</dt><dd>{b.min_publishers} independent per milestone</dd>
            </dl>
            {isClient && (
              <div style={{ marginTop: 16 }}>
                <button className="btn danger small" disabled={!cancelOk || tx.busy} onClick={() => void send(calls.cancel(b))}>Cancel bounty</button>
                {!cancelOk && <div className="why" style={{ marginTop: 6 }}>Only while no proof is registered and nothing has been read.</div>}
              </div>
            )}
          </section>
          <section className="card">
            <div className="label">Timeline</div>
            <ul className="timeline" style={{ marginTop: 14 }}>
              {[...b.log].reverse().map((l, i) => (
                <li key={i}><b>{l.kind.replaceAll("_", " ").toLowerCase()}</b> <span className="muted">· {when(l.at)}</span><br /><span className="muted">{l.note}</span></li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

type Why = { support: number; waitRead: number; left: number; active: boolean; verify: string; settle: string; reclaimOk: boolean; reclaimWhy: string };

function MilestoneCard({ b, m, me, isClient, isBuilder, busy, w, confirmed, send }: {
  b: Bounty; m: Milestone; me?: string; isClient: boolean; isBuilder: boolean; busy: boolean; w: Why; confirmed: boolean; send: (c: Call) => void;
}) {
  const [adding, setAdding] = useState(false);
  const last = m.round_log[m.round_log.length - 1];
  const cond = last?.conditions[0];
  const live = m.evidence.filter((e) => !e.removed);
  const terminal = m.state === "PAID" || m.state === "REFUNDED";
  const canAdd = w.active && Date.now() / 1000 <= b.deadline && (isClient || isBuilder);
  const canFix = w.active || (m.state === "VERDICT_PROPOSED" && w.left > 0);

  return (
    <section className="ms">
      <div className="ms-head">
        <div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <span className="label">Milestone {m.id.slice(1)}</span><StateChip state={m.state} />{m.state !== "PAID" && m.state !== "REFUNDED" && <ResultChip result={m.result} />}
          </div>
          <div className="t">{m.text}</div>
        </div>
        <div className="reward">{gen(m.reward)} <span className="label">GEN</span></div>
      </div>

      {terminal && (
        <div>
          {confirmed ? <span className="chip ok">{m.state === "PAID" ? "Paid to the builder" : "Returned to the funder"} · confirmed in finalized state</span>
            : <span className="chip warn">{m.state === "PAID" ? "Payout" : "Return"} recorded, not final yet. Treat it as pending until GenLayer finalizes.</span>}
        </div>
      )}

      {cond && !terminal && (
        <div>
          <span className={`chip ${COND[cond.status].tone}`}>{COND[cond.status].label}</span>
          {cond.quote && <q style={{ marginTop: 10 }}>“{cond.quote}” <span className="muted">· from {cond.evidence_id}</span></q>}
          {last.result === "INCOMPLETE" && <p className="why" style={{ margin: "8px 0 0" }}>None of the builder's pages could be read, so nothing was decided and nothing is paid.</p>}
          {last.result === "INCONCLUSIVE" && <p className="why" style={{ margin: "8px 0 0" }}>The pages did not settle the requirement with a quotation, so nothing is paid.</p>}
        </div>
      )}

      <div>
        <div className="label">Proof pages</div>
        {live.length === 0 && <p className="muted" style={{ margin: "8px 0 0", fontSize: 14 }}>None yet. The builder registers pages that show this is done.</p>}
        {live.map((e) => (
          <PageRow key={e.id} e={e} m={m} me={me} busy={busy} canFix={canFix}
            onReplace={(url) => send(calls.replaceEvidence(b, m.id, e.id, url))} onRemove={() => send(calls.removeEvidence(b, m.id, e.id))} />
        ))}
      </div>

      {!terminal && (
        <>
          {canAdd && !adding && <div><button className="btn small" disabled={busy} onClick={() => setAdding(true)}>{isBuilder ? "Add proof page" : "Add a contradicting page"}</button></div>}
          {canAdd && adding && <AddForm busy={busy} side={isBuilder ? "proof" : "contradicting"} onCancel={() => setAdding(false)} onSubmit={(url, note) => { send(calls.addEvidence(b, m.id, url, note)); setAdding(false); }} />}

          <div className="ms-actions">
            <button className="btn small signal" disabled={!!w.verify || busy} onClick={() => void send(calls.requestVerification(b, m.id))}>Verify</button>
            <button className="btn small" disabled={m.state !== "VERDICT_PROPOSED" || !!w.settle || busy} onClick={() => void send(calls.settle(b, m.id))}>Settle</button>
            <button className="btn small" disabled={!w.reclaimOk || busy} onClick={() => void send(calls.reclaim(b, m.id))}>Return reward</button>
          </div>
          {(w.verify || w.settle) && <div className="why">{m.state === "VERDICT_PROPOSED" ? w.settle : w.verify}</div>}
          {!w.reclaimOk && w.reclaimWhy && <div className="why">{w.reclaimWhy}</div>}
        </>
      )}
    </section>
  );
}

function PageRow({ e, m, me, busy, canFix, onReplace, onRemove }: {
  e: Evidence; m: Milestone; me?: string; busy: boolean; canFix: boolean; onReplace: (url: string) => void; onRemove: () => void;
}) {
  const voiding = m.state === "VERDICT_PROPOSED";
  const voidsUsed = me ? (m.voids?.[me] ?? 0) : 0;
  const [editing, setEditing] = useState(false);
  const [url, setUrl] = useState("");
  const round = m.round_log[m.round_log.length - 1];
  const seen = round?.evidence.find((x) => x.id === e.id);
  const stale = !!seen && seen.url !== e.url;
  const mine = !!me && me === e.owner;
  const err = url ? httpsOk(url) : undefined;
  const left = WINDOWS.maxReplacements - e.replaced;
  return (
    <div className="ev">
      <a className="url" href={e.url} target="_blank" rel="noreferrer">{e.url}</a>
      <div className="tools">
        <span className={`chip ${e.side === "SUPPORT" ? "ok" : "bad"}`}>{e.side === "SUPPORT" ? "Builder's proof" : "Funder's counter-evidence"}</span>
        <Addr value={e.owner} />
        {seen && !stale && <span className={`chip ${AVAIL[seen.availability].tone}`}>{AVAIL[seen.availability].label}</span>}
        {stale && <span className="chip warn">Replaced since last round</span>}
        {!seen && <span className="chip">Not read yet</span>}
        {e.note && <span className="muted" style={{ fontSize: 13 }}>{e.note}</span>}
      </div>
      {mine && canFix && !editing && (
        <div className="tools">
          <button className="btn small" disabled={busy || left <= 0 || (voiding && voidsUsed >= WINDOWS.maxVoidsPerSide)} onClick={() => setEditing(true)}>
            {voiding ? "Replace and void the verdict" : `Replace (${Math.max(0, left)} left)`}
          </button>
          {m.state !== "VERDICT_PROPOSED" && <button className="btn small danger" disabled={busy} onClick={onRemove}>Withdraw</button>}
        </div>
      )}
      {mine && voiding && canFix && voidsUsed >= WINDOWS.maxVoidsPerSide && <span className="why">You have already voided a verdict on this milestone once. It can now only be settled.</span>}
      {editing && (
        <div className="stack" style={{ gap: 8 }}>
          {voiding && <span className="why">Replacing now cancels the proposed verdict and the milestone is read again. Each side can do this once per milestone, and not near the end of the return window.</span>}
          <div className="inline-form">
            <input className={`input${err ? " err" : ""}`} aria-label="New address" value={url} onChange={(x) => setUrl(x.target.value)} placeholder="https://…" />
            <button className="btn small primary" disabled={busy || !url || !!err} onClick={() => { onReplace(url.trim()); setEditing(false); setUrl(""); }}>Replace</button>
          </div>
          {err && <span className="errtext">{err}</span>}
          <div><button className="btn small" onClick={() => setEditing(false)}>Cancel</button></div>
        </div>
      )}
    </div>
  );
}

function AddForm({ busy, side, onSubmit, onCancel }: { busy: boolean; side: string; onSubmit: (url: string, note: string) => void; onCancel: () => void }) {
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const err = url ? httpsOk(url) : undefined;
  return (
    <div className="form" style={{ gap: 12 }}>
      <div className="field"><label>Address of the {side} page</label>
        <input className={`input${err ? " err" : ""}`} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com/page" />
        {err && <span className="errtext">{err}</span>}</div>
      <div className="field"><label>Note (optional)</label>
        <input className="input" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What this page shows" /></div>
      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn small primary" disabled={busy || !url || !!err} onClick={() => onSubmit(url.trim(), note)}>Register page</button>
        <button className="btn small" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
