# Architecture

## Actors

- **Client** funds the bounty with the exact sum of its rewards. Registers *contradicting* pages.
- **Builder** is the only wallet that can be paid. Registers *supporting* pages.
- **Anyone** may request verification, settle a verdict that has stood, or return a reward when nothing could be decided.

## Milestone state machine

```
OPEN ──request_verification──▶ VERDICT_PROPOSED ──settle_milestone (after 300 s)──▶ PAID | REFUNDED
  │            │ INCOMPLETE / INCONCLUSIVE            ▲
  │            ▼                                      │ replace_evidence (within 300 s) voids it
  └──────▶ NEEDS_EVIDENCE ◀───────────────────────────┘
               │ only after the deadline AND the return window
               ▼
           REFUNDED (reward back to the client, no verdict recorded)
```
A bounty is `COMPLETED` when every milestone is `PAID` or `REFUNDED`. `cancel_bounty` is allowed only while no page is registered and no round was read.

## One verification round

1. Preconditions, all from the transaction's own time: milestone open, before the end of the return window, at least one builder page, the builder's pages have sat 60 s (the funder's changes do not restart that clock), and either a page changed since the last round or an hour has passed.
2. **Leader:** fetch every page (`gl.nondet.web.get`, falling back to `render`), classify each `READ / MISSING / UNREADABLE` from the response, then ask the model once for `{status, evidence_id, quote, reason}` about the requirement.
3. **Grounding:** `SATISFIED` and `UNSATISFIED` stand only if the quote is found (normalised) on the cited page, else the status becomes `UNCERTAIN`.
4. **Validators** repeat 2-3 independently and accept only if every leader quote stands on their own copy and the **fingerprint** matches: per page `(id, side, was it read, publisher)`, the requirement's status, and the derived result.
5. **The contract** re-derives the result from the agreed findings and refuses the round if it differs.

`_derive`: no builder page READ → `INCOMPLETE` (the funder's unreadable pages are set aside and never count); a grounded contradiction → `NOT_MET`; satisfied and ≥ `min_publishers` distinct publishers among the builder's pages that were read → `MET`; otherwise `INCONCLUSIVE`.

## Money

Rewards are held by the contract. A milestone is marked `PAID` or `REFUNDED` and saved *before* its transfer is emitted. Funding is exact; a refused payable call returns the value and the string `[REFUNDED] <reason>` rather than raising, because GenLayer credits a payable call before running it. Payout conservation (everything funded leaves exactly once) is property-tested.

## Frontend

Reads `get_bounty`, `list_bounties`, `get_stats` through genlayer-js. Writes are signed by the visitor's wallet (EIP-6963, with the connected address passed to the client) after a fee quote from `estimateTransactionFees`. `lib/tx.ts` reports completion only after: signed → accepted → execution finished (not a refusal or refund) → contract state shows the effect → the same in FINALIZED state. Writes are sent one at a time, each awaiting its hash before the next is signed, as the v0.123 nonce rules require.
