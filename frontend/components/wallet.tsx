"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { writeClient } from "@/lib/client";
import { NETWORK } from "@/lib/config";
import { short } from "@/lib/format";
import {
  accountsOf, chainOf, discoverWallets, forgetWallet, rememberWallet, rememberedWallet, switchToStudioNext,
  type Wallet,
} from "@/lib/wallet";

type WalletState = {
  wallets: Wallet[]; wallet?: Wallet; account?: string; chainId?: number; wrongNetwork: boolean;
  connecting: boolean; problem?: string;
  connect: (w: Wallet) => Promise<void>; disconnect: () => void; fixNetwork: () => Promise<void>;
  clientFor: () => ReturnType<typeof writeClient> | undefined;
};

const Ctx = createContext<WalletState | undefined>(undefined);
export const useWallet = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWallet outside WalletProvider");
  return v;
};

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [wallet, setWallet] = useState<Wallet>();
  const [account, setAccount] = useState<string>();
  const [chainId, setChainId] = useState<number>();
  const [connecting, setConnecting] = useState(false);
  const [problem, setProblem] = useState<string>();

  useEffect(() => discoverWallets(setWallets), []);

  const attach = useCallback(async (found: Wallet, ask: boolean) => {
    const accounts = await accountsOf(found.provider, ask);
    if (accounts.length === 0) return false;
    setWallet(found);
    setAccount(accounts[0]);
    setChainId(await chainOf(found.provider));
    rememberWallet(found.info.rdns);
    return true;
  }, []);

  // reconnect silently to the wallet this browser used last
  useEffect(() => {
    const chosen = rememberedWallet();
    if (!chosen || wallet) return;
    const found = wallets.find((w) => w.info.rdns === chosen);
    if (found) void attach(found, false).catch(() => undefined);
  }, [wallets, wallet, attach]);

  // follow the wallet when the person switches account or network
  useEffect(() => {
    const provider = wallet?.provider;
    if (!provider?.on) return;
    const onAccounts = (a: unknown) => {
      const list = Array.isArray(a) ? (a as string[]) : [];
      if (list.length === 0) { setAccount(undefined); setWallet(undefined); forgetWallet(); } else setAccount(list[0]);
    };
    const onChain = (c: unknown) => setChainId(typeof c === "string" ? Number.parseInt(c, 16) : Number(c));
    provider.on("accountsChanged", onAccounts);
    provider.on("chainChanged", onChain);
    return () => {
      provider.removeListener?.("accountsChanged", onAccounts);
      provider.removeListener?.("chainChanged", onChain);
    };
  }, [wallet]);

  const connect = useCallback(async (w: Wallet) => {
    setConnecting(true); setProblem(undefined);
    try {
      if (!(await attach(w, true))) setProblem("The wallet did not share an account.");
    } catch (err) {
      const code = (err as { code?: number })?.code;
      setProblem(code === 4001 ? "You closed the connection request." : "The wallet could not connect.");
    } finally { setConnecting(false); }
  }, [attach]);

  const disconnect = useCallback(() => { setWallet(undefined); setAccount(undefined); setChainId(undefined); forgetWallet(); }, []);

  const fixNetwork = useCallback(async () => {
    if (!wallet) return;
    setProblem(undefined);
    try { await switchToStudioNext(wallet.provider); setChainId(await chainOf(wallet.provider)); }
    catch { setProblem(`Your wallet would not switch to ${NETWORK.name} (chain ${NETWORK.chainId}). Add it manually with RPC ${NETWORK.rpc}.`); }
  }, [wallet]);

  const value = useMemo<WalletState>(() => ({
    wallets, wallet, account: account?.toLowerCase(), chainId,
    wrongNetwork: !!wallet && chainId !== undefined && chainId !== NETWORK.chainId,
    connecting, problem, connect, disconnect, fixNetwork,
    clientFor: () => (wallet && account ? writeClient(wallet.provider, account) : undefined),
  }), [wallets, wallet, account, chainId, connecting, problem, connect, disconnect, fixNetwork]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function WalletButton() {
  const w = useWallet();
  const [open, setOpen] = useState(false);

  if (w.account && w.wrongNetwork) {
    return (<button className="btn small" onClick={() => void w.fixNetwork()}>Switch to {NETWORK.name}</button>);
  }
  if (w.account) {
    return (
      <div style={{ position: "relative" }}>
        <button className="btn small" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <span className="dot" aria-hidden="true" /> <span className="mono">{short(w.account)}</span>
        </button>
        {open && (
          <div className="wallet-pop" role="menu">
            <button onClick={() => { w.disconnect(); setOpen(false); }}>Disconnect {w.wallet?.info.name}</button>
          </div>
        )}
      </div>
    );
  }
  return (
    <div style={{ position: "relative" }}>
      <button className="btn small primary" onClick={() => setOpen((o) => !o)} aria-expanded={open} disabled={w.connecting}>
        {w.connecting ? "Connecting…" : "Connect wallet"}
      </button>
      {open && (
        <div className="wallet-pop" role="menu">
          {w.wallets.length === 0 && (
            <p className="muted" style={{ margin: 10, fontSize: 14 }}>
              No browser wallet found. Install MetaMask or Rabby, then reload this page.
            </p>
          )}
          {w.wallets.map((x) => (
            <button key={x.info.rdns} onClick={() => { void w.connect(x); setOpen(false); }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={x.info.icon} alt="" /> {x.info.name}
            </button>
          ))}
          {w.problem && <p className="errtext" style={{ margin: 10 }}>{w.problem}</p>}
        </div>
      )}
    </div>
  );
}
