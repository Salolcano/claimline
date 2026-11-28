// Proves, against the deployed contract, that the runtime supplies the transaction
// time every deadline and window depends on. Writes docs/clock-probe.json.
//   CLAIMLINE_ADDRESS=0x... PROBE_PRIVATE_KEY=0x... node probe-clock.mjs
import { writeFileSync } from "node:fs";
import { TransactionStatus } from "genlayer-js/types";

import { NETWORK, accountFrom, clientFor, quoteFees } from "./common.mjs";

const address = process.env.CLAIMLINE_ADDRESS;
if (!address) throw new Error("Set CLAIMLINE_ADDRESS to the deployed contract.");
const account = accountFrom("PROBE_PRIVATE_KEY");
const client = clientFor(account);

const sent = Math.floor(Date.now() / 1000);
const fees = await quoteFees(client, "touch_clock");
const hash = await client.writeContract({ address, functionName: "touch_clock", args: [], value: 0n, fees });
const tx = await client.waitForTransactionReceipt({ hash, status: TransactionStatus.ACCEPTED, retries: 120, interval: 5000 });
const received = Math.floor(Date.now() / 1000);

const leader = tx?.consensus_data?.leader_receipt?.[0] ?? tx?.consensusData?.leaderReceipt?.[0];
const payload = leader?.result?.payload ?? leader?.result;
let text = typeof payload === "string" ? payload : JSON.stringify(payload ?? "");
try { if (/^[A-Za-z0-9+/=]+$/.test(text)) text = Buffer.from(text, "base64").toString("latin1"); } catch {}
const digits = /\b(\d{10})\b/.exec(text.replace(/[^\x20-\x7e]+/g, " "));
const contractTime = digits ? Number(digits[1]) : undefined;

const result = {
  transaction: hash,
  explorer: `${NETWORK.explorer}/tx/${hash}`,
  executionResult: leader?.execution_result ?? leader?.executionResult,
  sentAt: sent, receivedAt: received, contractTime,
  suppliesTime: contractTime !== undefined,
  withinSkew: contractTime !== undefined ? contractTime >= sent - 300 && contractTime <= received + 300 : false,
  at: new Date().toISOString(),
};
writeFileSync(new URL("../docs/clock-probe.json", import.meta.url), JSON.stringify(result, null, 2));
console.log(result);
if (!result.suppliesTime) {
  console.error("\nThe runtime did not return a time. Deadlines and windows cannot be trusted until it does.");
  process.exit(1);
}
