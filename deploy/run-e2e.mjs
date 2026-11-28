// The full lifecycle on Studio Next, recorded to docs/live-e2e.json:
//   fund a bounty -> builder registers a page -> validators read it -> verdict proposed
//   -> challenge period enforced -> milestone settled -> the builder's balance rises.
//
//   CLAIMLINE_ADDRESS=0x...  CLIENT_PRIVATE_KEY=0x...  BUILDER_PRIVATE_KEY=0x...
//   PROOF_URL=https://...   (a public page that satisfies MILESTONE)
//   [MILESTONE="..."]  node run-e2e.mjs
//
// Both accounts need a little GEN. Every line of the record is something this
// script observed; a failed check is recorded as failed.
import { writeFileSync } from "node:fs";
import { TransactionHashVariant, TransactionStatus } from "genlayer-js/types";

import { NETWORK, accountFrom, balanceOf, clientFor, quoteFees, sleep } from "./common.mjs";

const address = process.env.CLAIMLINE_ADDRESS;
const proofUrl = process.env.PROOF_URL;
if (!address || !proofUrl) throw new Error("Set CLAIMLINE_ADDRESS and PROOF_URL (an https page that satisfies the milestone).");
const milestone = process.env.MILESTONE ?? "A page states that version 1.0 of the project has been released";
const title = `Claimline end-to-end check ${new Date().toISOString().slice(0, 16)}`;

const client = accountFrom("CLIENT_PRIVATE_KEY");
const builder = accountFrom("BUILDER_PRIVATE_KEY");
const cc = clientFor(client);
const bc = clientFor(builder);
const REWARD = 10n ** 16n; // 0.01 GEN

const record = { network: { ...NETWORK }, contract: address, client: client.address, builder: builder.address, steps: [], checks: [], startedAt: new Date().toISOString() };
const check = (name, pass, detail) => { record.checks.push({ name, pass: !!pass, detail }); console.log(pass ? "PASS" : "FAIL", name, detail ?? ""); };
const save = () => writeFileSync(new URL("../docs/live-e2e.json", import.meta.url), JSON.stringify(record, (_, v) => (typeof v === "bigint" ? v.toString() : v), 2));

async function write(label, who, functionName, args = [], value = 0n) {
  const t0 = Date.now();
  const fees = await quoteFees(who, functionName);
  const hash = await who.writeContract({ address, functionName, args, value, fees });
  const tx = await who.waitForTransactionReceipt({ hash, status: TransactionStatus.ACCEPTED, retries: 200, interval: 5000 });
  const leader = tx?.consensus_data?.leader_receipt?.[0] ?? tx?.consensusData?.leaderReceipt?.[0];
  const step = { label, functionName, hash, explorer: `${NETWORK.explorer}/tx/${hash}`, status: tx?.statusName ?? tx?.status, execution: leader?.execution_result ?? leader?.executionResult, seconds: Math.round((Date.now() - t0) / 1000) };
  record.steps.push(step); save();
  console.log(`${label}: ${step.status} (${step.execution ?? "?"}) ${step.explorer}`);
  return { hash, step };
}
const readBounty = async (id, final = false) => {
  const raw = await cc.readContract({ address, functionName: "get_bounty", args: [id], transactionHashVariant: final ? TransactionHashVariant.LATEST_FINAL : TransactionHashVariant.LATEST_NONFINAL });
  return raw ? JSON.parse(raw) : null;
};
async function untilFinal(hash) {
  for (let i = 0; i < 180; i++) {
    const t = await cc.getTransaction({ hash });
    if (t?.statusName === "FINALIZED") return true;
    await sleep(10_000);
  }
  return false;
}

const clock = await write("probe the clock", cc, "touch_clock");
check("runtime supplies a transaction time", clock.step.execution === "SUCCESS", clock.step.execution);

const before = await balanceOf(builder.address);
const deadline = Math.floor(Date.now() / 1000) + 3 * 3600;
await write("fund bounty", cc, "create_bounty", [title, "end-to-end check", builder.address, JSON.stringify([{ text: milestone, reward: REWARD.toString() }]), deadline, 3600, 1], REWARD);
const list = JSON.parse(await cc.readContract({ address, functionName: "list_bounties", args: [0, 5], transactionHashVariant: TransactionHashVariant.LATEST_NONFINAL }));
const mine = list.find((b) => b.title === title && b.client.toLowerCase() === client.address.toLowerCase());
check("bounty is in contract state with the exact funding", mine && BigInt(mine.total) === REWARD, mine?.id);
if (!mine) { save(); process.exit(1); }
const id = mine.id;
record.bountyId = id;

await write("builder registers proof", bc, "add_evidence", [id, "M1", proofUrl, "proof page"]);

let early = false;
try { const r = await write("verify too early (must be refused)", cc, "request_verification", [id, "M1"]); early = r.step.execution !== "SUCCESS"; } catch { early = true; }
check("a page cannot be read before the settle delay", early);

console.log("waiting 70s for the settle delay…");
await sleep(70_000);
await write("request verification (validators fetch and judge)", cc, "request_verification", [id, "M1"]);
let b = await readBounty(id);
const m = b?.milestones?.[0];
record.round = m?.round_log?.at(-1);
check("validators agreed and a round was recorded", m?.rounds === 1, `result ${m?.result}`);
check("the proof page was read", m?.round_log?.at(-1)?.evidence?.every((e) => e.availability === "READ"));
check("a money-moving verdict was proposed", m?.state === "VERDICT_PROPOSED", m?.state);

let tooSoon = false;
try { const r = await write("settle too early (must be refused)", cc, "settle_milestone", [id, "M1"]); tooSoon = r.step.execution !== "SUCCESS"; } catch { tooSoon = true; }
check("settlement is refused during the challenge period", tooSoon);
console.log("waiting 310s for the challenge period…");
await sleep(310_000);

const set = await write("settle milestone", cc, "settle_milestone", [id, "M1"]);
check("settle transaction reached FINALIZED", await untilFinal(set.hash));
b = await readBounty(id, true);
record.settled = b;
check("finalized state shows the milestone settled", ["PAID", "REFUNDED"].includes(b?.milestones?.[0]?.state), b?.milestones?.[0]?.state);
const paid = b?.payouts?.reduce((s, p) => s + BigInt(p.amount), 0n) ?? 0n;
check("paid total equals the funded amount", paid === REWARD, `${paid}`);
const after = await balanceOf(builder.address);
record.balances = { builderBefore: before, builderAfter: after };
if (before !== undefined && after !== undefined && b?.milestones?.[0]?.state === "PAID") check("the builder's balance rose", after > before, `Δ ${after - before}`);
record.finishedAt = new Date().toISOString();
record.allPassed = record.checks.every((x) => x.pass);
save();
console.log(record.allPassed ? "\nEvery check passed. Record: docs/live-e2e.json" : "\nSome checks FAILED. Record: docs/live-e2e.json");
process.exit(record.allPassed ? 0 : 1);
