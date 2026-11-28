// Deploys contracts/claimline.py to Studio Next and prints the address.
//   DEPLOYER_PRIVATE_KEY=0x... node deploy.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { TransactionStatus } from "genlayer-js/types";

import { NETWORK, accountFrom, clientFor, quoteFees } from "./common.mjs";

const code = readFileSync(fileURLToPath(new URL("../contracts/claimline.py", import.meta.url)), "utf8");
if (!code.startsWith("# v0.4.0\n# { \"Depends\": \"py-genlayer:")) {
  throw new Error("contracts/claimline.py must begin with the v0.4.0 and Depends header lines.");
}

const account = accountFrom("DEPLOYER_PRIVATE_KEY");
const client = clientFor(account);
console.log(`Deploying from ${account.address} to Studio Next (chain ${NETWORK.chainId})…`);

const fees = await quoteFees(client, "deploy");
console.log("fee deposit quoted:", fees.feeValue);
const hash = await client.deployContract({ code, args: [], leaderOnly: false, fees });
console.log("deploy transaction:", hash, `\n  ${NETWORK.explorer}/tx/${hash}`);

const receipt = await client.waitForTransactionReceipt({ hash, status: TransactionStatus.ACCEPTED, retries: 120, interval: 5000 });
const address = receipt?.data?.contract_address ?? receipt?.txDataDecoded?.contractAddress ?? receipt?.recipient;
if (!address) throw new Error("Accepted, but no contract address in the receipt:\n" + JSON.stringify(receipt, null, 2).slice(0, 1500));

console.log("\nClaimline deployed at:", address);
console.log(`  ${NETWORK.explorer}/address/${address}`);
console.log("\nNext:\n  1. put it in frontend/.env as NEXT_PUBLIC_CONTRACT_ADDRESS\n  2. node probe-clock.mjs   (proves the runtime supplies time)\n  3. node run-e2e.mjs       (the full lifecycle record)");
writeFileSync(new URL("../docs/deployment.json", import.meta.url), JSON.stringify({ address, deployer: account.address, transaction: hash, chainId: NETWORK.chainId, at: new Date().toISOString() }, null, 2));
