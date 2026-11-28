# Claimline

**Fund the work. Prove the milestone.** A client locks GEN against milestones, a builder proves each one with public web pages, GenLayer validators read the proof, and the contract pays out by rules fixed in advance.

| | |
| --- | --- |
| Network | GenLayer **Studio Next** · chain `61997` · RPC `https://studio-next.genlayer.com/api` |
| Contract | `contracts/claimline.py` (GenVM `v0.4.0`, pinned `py-genlayer` hash) |
| Console | `frontend/` (Next.js, genlayer-js `2.0.0-rc.1`, wallet-signed, no backend) |

## What GenLayer does here

A contract can hold money but cannot read the web. In Claimline the nondeterministic step is the point: `request_verification` has the leader and every validator **fetch each registered page and judge the milestone's requirement**, and the round is only recorded if they agree on (a) which pages were readable and who published them, (b) the requirement's status, and (c) a quotation that stands on their own copy of the cited page. Everything after that is deterministic code: `_derive` names the result and `settle_milestone` moves the money.

## Lifecycle of one milestone

`OPEN → VERDICT_PROPOSED → PAID` (builder paid) or `REFUNDED` (reward returns to the funder). A cure loop `NEEDS_EVIDENCE` sits between: if none of the builder's pages can be read, nothing is decided, the builder fixes a page, and the round is read again.

- **Met:** after a 5 minute challenge period, `settle_milestone` pays the builder.
- **Not met** (needs a quoted contradiction): the reward returns to the funder.
- **Incomplete or inconclusive:** nothing moves. Only after the deadline **and** the return window can anyone return the reward to the funder, with no verdict recorded against the builder. Using up verification attempts never opens that early.

## Safeguards worth reading first

1. **Exact funding.** The sent value must equal the sum of the milestone rewards; anything else is refunded in the same transaction.
2. Only the builder (supporting pages) and the funder (contradicting pages) can register pages for a milestone.
3. **Only the builder's own proof can block a verdict.** A page the funder registers that cannot be read is set aside: it never makes a round incomplete and never counts toward the publisher floor.
4. **A reward only returns without a verdict after the deadline and the return window.** Unreadable pages, repeated rounds and challenge-period replacements never open it early.
5. Unchanged pages cannot be read again for an hour, so attempts cannot be burned. Only a changed page, or the wait, allows another round.
6. Validators compare which side registered each page, whether it was read, its publisher, the requirement's status and the derived result, never prose.
7. A "not met" needs a quotation validators can find on the cited page; otherwise it is downgraded to uncertain and pays nobody.
8. A verdict waits out a 300 s challenge period. Each side may void it once by replacing a page, and not within 12 minutes of the end of the return window.
9. The funder can only cancel while no proof exists and nothing has been read.

## GenVM v0.4 notes

Header `# v0.4.0` with `py-genlayer:kzybg95x1gn21dw72m7hyg0maaap04n4nx55j9yt6fkdqxtz6bz0`. Changes from the migration guide that this contract follows: time is read from `gl.message.raw` (renamed from `gl.message_raw`), non-deterministic blocks use `gl.vm.run_nondet` (renamed from `run_nondet_unsafe`), and transfers pass a plain int through the EVM contract interface (`u256(...)` is no longer callable).

## Run it

```bash
python -m unittest discover -s tests -t . -v         # 37 rules executed against an in-memory runtime
cd deploy && npm install
DEPLOYER_PRIVATE_KEY=0x… node deploy.mjs             # prints the contract address
cd ../frontend && cp .env.example .env               # set NEXT_PUBLIC_CONTRACT_ADDRESS
npm install && npm run dev                           # http://localhost:3271
```

No contract yet? `NEXT_PUBLIC_PREVIEW=1 npm run dev` browses the UI with clearly labelled sample data (read-only). Deploying the site: `DEPLOYMENT.md`.

## What is proven and what is not

| Claim | Evidence |
| --- | --- |
| Contract rules (funding, ownership, refunds, quotes, challenge period, payout conservation, time sources) | 37 offline tests that execute the real contract code against a stub runtime shaped like GenVM v0.4; every safeguard above, and both v0.4 compatibility changes, was undone in turn to confirm a test fails without it |
| The stub matches GenVM's behaviour | **Not proven.** It implements the documented API surface only |
| Runs on Studio Next, validators reach consensus, GEN moves | **Not yet demonstrated.** Run `deploy/probe-clock.mjs` and `deploy/run-e2e.mjs`; they write `docs/clock-probe.json` and `docs/live-e2e.json` |
| Frontend builds against `genlayer-js 2.0.0-rc.1` | **Not built in the authoring environment** (no network). CI runs typecheck and build |

## Layout

```
contracts/claimline.py     the Intelligent Contract
tests/direct/              in-memory runtime + 37 rule tests
deploy/                    deploy, clock probe, full lifecycle recorder (Node, genlayer-js)
frontend/                  console: landing, console, bounties, fund, bounty detail, activity
demo/evidence/             a page to host on GitHub for a demo run
docs/                      generated records (empty until the scripts run)
ARCHITECTURE.md  DEPLOYMENT.md  FEES.md  END-TO-END.md  SECURITY.md
```
