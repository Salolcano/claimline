"use client";

import Link from "next/link";

import { FundArt, HeroGraphic, PayArt, VerifyArt } from "@/components/graphics";
import { ContractLine, PreviewBanner } from "@/components/ui";
import { getStats } from "@/lib/api";
import { CONFIGURED, NETWORK, PREVIEW } from "@/lib/config";
import { gen } from "@/lib/format";
import { useAsync } from "@/lib/hooks";

const PRINCIPLES = [
  ["Exact funding", "A bounty is funded with exactly the sum of its milestone rewards. Anything else is sent straight back."],
  ["Frozen milestones", "Each milestone is a written requirement fixed before work starts. Nobody can move the goalposts later."],
  ["Independent reading", "Every validator fetches the proof pages and judges the requirement on its own. A round only counts if they agree."],
  ["Quoted proof", "A milestone is only met, or shown not met, when the validators can find the quoted sentence on the cited page."],
  ["A short challenge period", "A verdict waits five minutes before it pays. Each side can void it once by replacing a page, and not close to the end of the window."],
  ["A dead link cannot block payment", "Only the builder's own proof can stall a round. A page the funder registers that cannot be read is set aside, and the reward only returns after the deadline and the return window."],
];

const FAQ = [
  ["What is Claimline?", "Claimline is a bounty contract on GenLayer. A funder locks GEN against milestones, a builder proves each one with public web pages, and GenLayer validators read the proof before the contract pays."],
  ["Who decides whether a milestone is met?", "Nobody in particular. Validators each read the pages and the written requirement independently. The contract only records a round when they agree and can quote the page, then applies fixed payout rules in ordinary code."],
  ["What if a proof page is down?", "If none of the builder's pages can be read, that round decides nothing and no money moves, and the builder can fix or add a page and verify again. A dead page registered by the funder is set aside and never blocks the builder. A reward only returns to the funder, with no verdict against the builder, after the deadline and the return window."],
  ["Can the funder cancel after work starts?", "No. A bounty can only be cancelled while no proof has been registered and no round read. After that, each milestone ends in a payout or a return."],
  ["Does verification guarantee quality?", "No. It checks that public pages say what the milestone requires. It cannot judge anything the written requirement does not describe, so write requirements a web page can prove."],
];

export default function Home() {
  const live = CONFIGURED || PREVIEW;
  const stats = useAsync(() => getStats(false), "stats", 30_000, live);
  const s = stats.data;
  const cell = (v?: string) => (live && v !== undefined ? v : "—");

  return (
    <div className="wrap">
      <PreviewBanner />
      <section className="hero">
        <div>
          <div className="eyebrow">
            <span className="tag">Claimline / Verifiable milestone payouts</span>
          </div>
          <div className="label" style={{ marginBottom: 14 }}>Fund publicly. Pay on proof.</div>
          <h1 className="h1">Fund the work. <span className="signal">Prove the milestone.</span></h1>
          <p className="lead">The verifiable payout layer for bounties and grants. Lock GEN against milestones, let builders prove each one with public pages, and let GenLayer validators read the proof.</p>
          <div className="hero-cta">
            <Link className="btn primary" href="/bounties/new">Fund a bounty</Link>
            <Link className="btn" href="/bounties">Browse bounties</Link>
          </div>
        </div>
        <HeroGraphic />
      </section>

      <div className="ecosystem">
        <span className="label">Built on /</span>
        <span className="name">GenLayer</span><span className="name">Studio Next</span>
        <span className="name">Intelligent Contracts</span><span className="name">Validator consensus</span>
      </div>

      <section className="section">
        <div className="sec-head"><span className="label">Funded · Verified · Paid</span><span className="label">01 / 03</span></div>
        <h2 className="h2">Built to be verified.</h2>
        <div style={{ height: 28 }} />
        <div className="grid3">
          <article className="cell"><span className="big">001. Funded</span><h3 className="h3">Escrow per milestone</h3>
            <p>Rewards are locked on-chain, one per milestone, and the exact total must be sent. Nothing is promised that is not held.</p>
            <div className="art"><FundArt /></div></article>
          <article className="cell"><span className="big">002. Verified</span><h3 className="h3">Read by validators</h3>
            <p>The builder registers public pages. Every validator fetches them, judges the requirement, and must agree and quote the page.</p>
            <div className="art"><VerifyArt /></div></article>
          <article className="cell"><span className="big">003. Paid</span><h3 className="h3">Paid by fixed rules</h3>
            <p>After a short challenge period the contract pays the builder, or returns the reward to the funder if the milestone is not met.</p>
            <div className="art"><PayArt /></div></article>
        </div>
      </section>

      <section className="section">
        <div className="sec-head"><span className="label">The problem</span><span className="label">01 / 06</span></div>
        <div className="problem">
          <div>
            <span className="tag">Disputes</span>
            <ul><li>DISPUTES</li><li>MOVING GOALPOSTS</li><li>NO PROOF</li></ul>
          </div>
          <h2 className="h2">Milestones get disputed. Payment gets delayed. Nobody can show what was delivered.</h2>
        </div>
      </section>

      <section className="section">
        <div className="sec-head"><span className="label">Claimline / The verifiable payout layer</span><span className="label">On-chain status</span></div>
        <h2 className="h2">Payouts you can prove.</h2>
        <div style={{ height: 32 }} />
        <div className="strip" aria-label="On-chain status">
          <div><div className="label">Bounties funded</div><div className="val">{cell(s?.bounties)}</div><div className="sub">in the Claimline contract</div></div>
          <div><div className="label">Milestones paid</div><div className="val">{cell(s?.paid)}</div><div className="sub">to builders</div></div>
          <div><div className="label">Returned</div><div className="val">{cell(s?.refunded)}</div><div className="sub">to funders</div></div>
          <div><div className="label">GEN paid out</div><div className="val">{live && s ? gen(s.paid_total) : "—"}</div><div className="sub">after challenge periods</div></div>
        </div>
        {stats.error && <p className="errtext" style={{ marginTop: 10 }}>{stats.error}</p>}
      </section>

      <section className="section">
        <div className="sec-head"><span className="label">The evidence standard / Six principles</span><span className="label">Registered / Live</span></div>
        <div className="principles">
          {PRINCIPLES.map(([t, d], i) => (<div key={t}><span className="n">{String(i + 1).padStart(2, "0")}</span><h3>{t}</h3><p>{d}</p></div>))}
        </div>
      </section>

      <section className="section" id="contract">
        <div className="sec-head"><span className="label">On-chain /</span><span className="label">Contract</span></div>
        <div className="card">
          <dl className="kv" style={{ gridTemplateColumns: "140px 1fr" }}>
            <dt>Network</dt><dd>GenLayer {NETWORK.name}</dd>
            <dt>Chain ID</dt><dd className="mono">{NETWORK.chainId}</dd>
            <dt>Explorer</dt><dd><a className="mono" style={{ color: "var(--info)" }} href={NETWORK.explorer} target="_blank" rel="noreferrer">{NETWORK.explorer}</a></dd>
            <dt>Claimline</dt><dd><ContractLine /></dd>
          </dl>
        </div>
      </section>

      <section className="section">
        <div className="sec-head"><span className="label">Answers / Scope of trust</span><span className="label">02 / 02</span></div>
        <h2 className="h2">The questions that decide trust.</h2>
        <div style={{ height: 28 }} />
        <div className="faq">
          {FAQ.map(([q, a], i) => (
            <details key={q}><summary><span className="n">{String(i + 1).padStart(2, "0")}</span>{q}</summary><p>{a}</p></details>
          ))}
        </div>
      </section>

      <section className="cta">
        <h2 className="h2">Pay on proof.</h2>
        <p className="muted" style={{ fontSize: 19, margin: "16px 0 28px" }}>Fund the work.<br />Verify the milestone.</p>
        <div className="hero-cta">
          <Link className="btn primary" href="/bounties/new">Fund a bounty</Link>
          <Link className="btn" href="/dashboard">Open the console</Link>
        </div>
      </section>
    </div>
  );
}
