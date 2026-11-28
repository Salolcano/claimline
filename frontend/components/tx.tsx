"use client";

import { useCallback, useRef, useState } from "react";

import type { Call } from "@/lib/api";
import { CONFIGURED, PREVIEW } from "@/lib/config";
import { readClient } from "@/lib/client";
import { idle, RUNGS, reached, runWrite, type TxState } from "@/lib/tx";
import { useWallet } from "@/components/wallet";

/** One write at a time. `onRecorded` fires once the contract's own state shows
 *  the effect (not merely when the network accepts the transaction). */
export function useTx() {
  const wallet = useWallet();
  const [state, setState] = useState<TxState>(idle);
  const generation = useRef(0);

  const busy = ["WALLET", "SUBMITTED", "VALIDATING", "ACCEPTED", "CHECKING"].includes(state.phase);

  const run = useCallback(async (call: Call, onRecorded?: () => void) => {
    const fail = (message: string) => setState({ ...idle, phase: "FAILED", title: call.title, message, failure: "TRANSACTION_FAILED" });
    if (PREVIEW && !CONFIGURED) return fail("Preview mode is read-only. Deploy the contract and set NEXT_PUBLIC_CONTRACT_ADDRESS to send transactions.");
    if (!CONFIGURED) return fail("No contract address is configured.");
    if (!wallet.account) return fail("Connect a wallet first.");
    if (wallet.wrongNetwork) return fail("Switch your wallet to Studio Next first.");
    const client = wallet.clientFor();
    if (!client) return fail("Connect a wallet first.");

    const mine = ++generation.current;
    let fired = false;
    await runWrite({
      client, poller: readClient(), call,
      onUpdate: (s) => {
        if (mine !== generation.current) return;
        setState(s);
        if (s.recorded && !fired) { fired = true; onRecorded?.(); }
      },
    });
  }, [wallet]);

  const reset = useCallback(() => { generation.current++; setState(idle); }, []);
  return { state, busy, run, reset };
}

export function TxPanel({ state, onClose }: { state: TxState; onClose: () => void }) {
  if (state.phase === "IDLE") return null;
  const failed = state.phase === "FAILED";
  const index = RUNGS.findIndex((r) => !reached(state, r.phase));
  const current = index === -1 ? RUNGS.length : index;
  const headline = failed ? "Not completed"
    : state.final ? "Done and confirmed"
    : state.recorded ? "Done. Final confirmation is still running"
    : state.phase === "CHECKING" ? "Checking the contract's state"
    : state.phase === "WALLET" ? "Confirm in your wallet"
    : "In progress";
  return (
    <div className={`tx${failed ? " fail" : ""}`} role="status" aria-live="polite">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
        <div>
          <div className="label">{state.title}</div>
          <div style={{ fontWeight: 600, fontSize: 17, marginTop: 2 }}>{headline}</div>
        </div>
        {(failed || state.recorded) && <button className="btn small" onClick={onClose}>Dismiss</button>}
      </div>
      {!failed && (
        <>
          <div className="rungs" aria-hidden="true">
            {RUNGS.map((r, i) => (<div key={r.phase} className={`rung${i < current ? " on" : i === current ? " now" : ""}`} />))}
          </div>
          <div className="rung-labels">
            {RUNGS.map((r, i) => (<span key={r.phase} className={i < current ? "on" : ""}>{r.label}</span>))}
          </div>
        </>
      )}
      {state.fee && !failed && (
        <p className="muted" style={{ margin: "10px 0 0", fontSize: 13 }}>
          Network fee held: <span className="mono">{state.fee} GEN</span>. The part not used is refunded.
        </p>
      )}
      {state.message && <p style={{ margin: "12px 0 0", color: failed ? "var(--red)" : "var(--muted)", fontSize: 14 }}>{state.message}</p>}
      {state.recorded && !state.final && (
        <p className="muted" style={{ margin: "12px 0 0", fontSize: 13 }}>
          This already worked and you can keep going. Final confirmation takes a few minutes; money is only called paid once it is confirmed.
        </p>
      )}
      {state.link && <p style={{ margin: "10px 0 0", fontSize: 13 }}><a className="mono" style={{ color: "var(--blue)" }} href={state.link} target="_blank" rel="noreferrer">View transaction ↗</a></p>}
    </div>
  );
}
