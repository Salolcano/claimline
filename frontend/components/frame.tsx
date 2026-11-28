"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { Mark } from "@/components/graphics";
import { WalletButton, WalletProvider } from "@/components/wallet";
import { addressLink, CONFIGURED, CONTRACT, NETWORK } from "@/lib/config";

const LINKS = [
  { href: "/dashboard", label: "Console" },
  { href: "/bounties", label: "Bounties" },
  { href: "/activity", label: "Activity" },
];

export function Frame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <WalletProvider>
      <div className="micro">
        <div className="wrap micro-in">
          <span className="label">00 Origin</span>
          <span className="label" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <span className={`dot${CONFIGURED ? "" : " amber"}`} aria-hidden="true" />
            {CONFIGURED ? `Registered / Live · ${NETWORK.name}` : "Waiting for a deployment"}
          </span>
        </div>
      </div>
      <header className="top">
        <div className="wrap top-in">
          <Link href="/" className="brand" aria-label="Claimline home"><Mark /> <b>CLAIMLINE</b><span className="sub">Verifiable milestone payouts</span></Link>
          <nav className="nav" data-open={open} aria-label="Main">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} aria-current={path === l.href || path.startsWith(l.href + "/") ? "page" : undefined} onClick={() => setOpen(false)}>{l.label}</Link>
            ))}
            <Link href="/bounties/new" className="btn small primary" onClick={() => setOpen(false)}>Fund a bounty</Link>
          </nav>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <WalletButton />
            <button className="btn small menu-btn" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>Menu</button>
          </div>
        </div>
      </header>
      <main>{children}</main>
      <footer className="footer">
        <div className="wrap">
          <div className="footer-grid">
            <div>
              <div className="brand" style={{ marginBottom: 12 }}><Mark size={22} /> <b>CLAIMLINE</b></div>
              <div className="label">Verifiable milestone payouts</div>
            </div>
            <div>
              <div className="label" style={{ marginBottom: 8 }}>Resources /</div>
              <Link href="/dashboard">Console</Link>
              <Link href="/bounties">Bounties</Link>
              <a href="https://docs.genlayer.com" target="_blank" rel="noreferrer">GenLayer docs</a>
            </div>
            <div>
              <div className="label" style={{ marginBottom: 8 }}>On-chain /</div>
              {CONFIGURED && <a href={addressLink(CONTRACT)} target="_blank" rel="noreferrer">Contract</a>}
              <a href={NETWORK.explorer} target="_blank" rel="noreferrer">Explorer</a>
              <span className="muted">Chain {NETWORK.chainId}</span>
            </div>
          </div>
          <div className="fine">Studio Next test network · This site holds no keys · Informational only</div>
        </div>
      </footer>
    </WalletProvider>
  );
}
