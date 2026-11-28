"use client";

import Link from "next/link";
import { useState } from "react";

import { ConfigNotice, PreviewBanner } from "@/components/ui";
import { TxPanel, useTx } from "@/components/tx";
import { useWallet } from "@/components/wallet";
import { calls, getStats, listBounties } from "@/lib/api";
import { CONFIGURED, PREVIEW } from "@/lib/config";
import { gen, parseGen } from "@/lib/format";

const RECOVERY = [{ label: "1 hour", s: 3600 }, { label: "1 day", s: 86400 }, { label: "7 days", s: 7 * 86400 }, { label: "30 days", s: 30 * 86400 }];
const MIN_REWARD = 10n ** 15n;
const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

type Row = { text: string; reward: string };

export default function NewBounty() {
  const wallet = useWallet();
  const tx = useTx();
  const [title, setTitle] = useState("");
  const [brief, setBrief] = useState("");
  const [builder, setBuilder] = useState("");
  const [rows, setRows] = useState<Row[]>([{ text: "", reward: "0.01" }]);
  const [deadline, setDeadline] = useState(() => localInput(new Date(Date.now() + 3 * 86400_000)));
  const [recovery, setRecovery] = useState(86400);
  const [minPub, setMinPub] = useState(1);
  const [touched, setTouched] = useState(false);
  const [newId, setNewId] = useState<string>();

  const clean = rows.map((r) => ({ text: r.text.trim(), reward: parseGen(r.reward) }));
  const total = clean.reduce((s, r) => s + (r.reward ?? 0n), 0n);
  const deadlineSec = Math.floor(new Date(deadline).getTime() / 1000);
  const builderAddr = builder.trim().toLowerCase();

  const problems: Record<string, string> = {};
  if (title.trim().length < 6 || title.trim().length > 120) problems.title = "Give it a title of 6 to 120 characters.";
  if (brief.length > 600) problems.brief = "Keep the brief under 600 characters.";
  if (!/^0x[0-9a-f]{40}$/.test(builderAddr)) problems.builder = "Paste the builder's wallet address (0x followed by 40 characters).";
  else if (wallet.account && builderAddr === wallet.account) problems.builder = "The builder must be a different wallet from yours.";
  if (clean.some((r) => r.text.length < 8 || r.text.length > 300)) problems.rows = "Describe each milestone in 8 to 300 characters.";
  else if (clean.some((r) => r.reward === undefined || r.reward < MIN_REWARD)) problems.rows = "Each milestone must pay at least 0.001 GEN.";
  if ([title, brief, ...clean.map((r) => r.text)].some((t) => t.includes("<<<") || t.includes(">>>"))) problems.title = "Remove runs of three angle brackets; the contract uses them to fence proof pages.";
  if (!Number.isFinite(deadlineSec) || deadlineSec < Math.floor(Date.now() / 1000) + 15 * 60) problems.deadline = "The deadline must be at least 15 minutes from now.";
  const ok = Object.keys(problems).length === 0;

  const setRow = (i: number, patch: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const submit = async () => {
    setTouched(true);
    if (!ok) return;
    const before = CONFIGURED ? Number((await getStats(false)).bounties) : 0;
    const milestones = clean.map((r) => ({ text: r.text, reward: r.reward as bigint }));
    await tx.run(calls.create(title.trim(), brief.trim(), builderAddr, milestones, deadlineSec, recovery, minPub, before), async () => {
      try {
        const recent = await listBounties(0, 6, false);
        setNewId(recent.find((b) => b.client.toLowerCase() === wallet.account && b.title === title.trim())?.id);
      } catch { /* the link is a convenience */ }
    });
  };

  const done = tx.state.recorded;
  return (
    <div className="wrap page" style={{ maxWidth: 820 }}>
      <PreviewBanner />
      <div className="page-head"><div><span className="label">New bounty</span><h1 className="h2">Fund a bounty</h1></div></div>
      <ConfigNotice />
      {(CONFIGURED || PREVIEW) && (
        <div className="stack">
          <div className="card">
            <div className="form">
              <div className="field">
                <label htmlFor="title">Title</label>
                <input id="title" className={`input${touched && problems.title ? " err" : ""}`} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="Ship the Orbit SDK" />
                {touched && problems.title && <span className="errtext">{problems.title}</span>}
              </div>
              <div className="field">
                <label htmlFor="brief">Brief (optional)</label>
                <textarea id="brief" className="textarea" value={brief} maxLength={600} onChange={(e) => setBrief(e.target.value)} placeholder="What the work is, in a few sentences." />
              </div>
              <div className="field">
                <label htmlFor="builder">Builder&apos;s wallet address</label>
                <input id="builder" className={`input mono${touched && problems.builder ? " err" : ""}`} value={builder} onChange={(e) => setBuilder(e.target.value)} placeholder="0x…" spellCheck={false} />
                <span className="hint">Only this wallet can be paid. Only this wallet and yours can register proof pages.</span>
                {touched && problems.builder && <span className="errtext">{problems.builder}</span>}
              </div>

              <div className="field">
                <label>Milestones</label>
                {rows.map((r, i) => (
                  <div key={i} className="mrow">
                    <input className="input" aria-label={`Milestone ${i + 1} requirement`} value={r.text} maxLength={300} onChange={(e) => setRow(i, { text: e.target.value })}
                      placeholder={i === 0 ? "Version 1.0 is released on the public repository" : "Another thing a public page must show"} />
                    <input className="input" aria-label={`Milestone ${i + 1} reward in GEN`} inputMode="decimal" value={r.reward} onChange={(e) => setRow(i, { reward: e.target.value })} placeholder="GEN" />
                    <button type="button" className="btn small" disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</button>
                  </div>
                ))}
                <div><button type="button" className="btn small" disabled={rows.length >= 6} onClick={() => setRows([...rows, { text: "", reward: "0.01" }])}>Add milestone</button></div>
                <span className="hint">Up to six. Write each as something a public web page could prove. Each pays its own reward when its proof is verified.</span>
                {touched && problems.rows && <span className="errtext">{problems.rows}</span>}
              </div>

              <div className="grid2">
                <div className="field">
                  <label htmlFor="deadline">Proof deadline (your local time)</label>
                  <input id="deadline" type="datetime-local" className={`input${touched && problems.deadline ? " err" : ""}`} value={deadline} onChange={(e) => setDeadline(e.target.value)} />
                  <span className="hint">New proof pages close here.</span>
                  {touched && problems.deadline && <span className="errtext">{problems.deadline}</span>}
                </div>
                <div className="field">
                  <label htmlFor="recovery">Return window after the deadline</label>
                  <select id="recovery" className="select" value={recovery} onChange={(e) => setRecovery(Number(e.target.value))}>
                    {RECOVERY.map((r) => <option key={r.s} value={r.s}>{r.label}</option>)}
                  </select>
                  <span className="hint">After this, anyone can return unpaid rewards to you.</span>
                </div>
              </div>
              <div className="field" style={{ maxWidth: 380 }}>
                <label htmlFor="minpub">Independent publishers required per milestone</label>
                <select id="minpub" className="select" value={minPub} onChange={(e) => setMinPub(Number(e.target.value))}>
                  <option value={1}>1: one publisher is enough</option>
                  <option value={2}>2: two unrelated publishers</option>
                  <option value={3}>3: three unrelated publishers</option>
                </select>
              </div>

              <div style={{ borderTop: "1px solid var(--line)", paddingTop: 18, display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap" }}>
                <div><div className="label">You will lock</div><div className="amount">{gen(total)} <span className="label">GEN</span></div></div>
                <button className="btn primary" disabled={tx.busy || done} onClick={() => void submit()}>{tx.busy ? "Funding…" : done ? "Funded" : "Fund bounty"}</button>
                {!wallet.account && <span className="muted" style={{ fontSize: 14 }}>You will be asked to connect a wallet.</span>}
              </div>
            </div>
          </div>
          <TxPanel state={tx.state} onClose={tx.reset} />
          {done && (
            <div className="notice">
              <div className="label">Your bounty is funded</div>
              <p style={{ margin: "8px 0 4px", fontSize: 19, fontWeight: 600 }}>{title.trim()}</p>
              <p className="muted" style={{ margin: "0 0 14px", fontSize: 14 }}>Next, the builder registers a public page as proof for each milestone. Send them the link to the bounty.</p>
              <Link className="btn primary" href={newId ? `/bounties/${newId}` : "/bounties"}>{newId ? "View your bounty" : "See all bounties"}</Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
