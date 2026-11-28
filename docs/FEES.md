# Fees on Studio Next

Studio Next (and Studio after the v0.123 upgrade) charges a **fee deposit on every deploy and write**. The SDK quotes it from live network prices (`estimateTransactionFees`) and the app submits the returned `distribution` and `feeValue` unchanged. Unused budget is refunded when the transaction finalizes. A wallet therefore needs **the reward plus the fee deposit**. Without a fee the network reverts with `FeeValueMustBeNonZero`.

## Units

`executionBudgetPerRound` and `totalMessageFees` are amounts in **wei** (1 GEN = 10^18), not gas counts. A budget given as `786434` is 786,434 wei and fails with `BudgetTooLow`.

## Current ceilings (all refunded if unused)

Ordinary writes: 0.01 GEN execution. `request_verification` and deploy: 0.05 GEN. Calls that send GEN (`create_bounty` refusals, `settle_milestone`, `reclaim_milestone`, `cancel_bounty`) add 0.002 to 0.005 GEN of message budget. Keep roughly 0.1 GEN spare beyond your rewards.

These live in `frontend/lib/fees.ts` and `deploy/common.mjs`. They are generous starting values, **not measured** for this contract. If a transaction fails for lack of budget, raise that method's number, or measure properly with `gltest --fee-profile` (https://docs.genlayer.com/developers/decentralized-applications/fee-profiling-and-estimation).

## Chain id

Studio Next uses chain `61997`. The v0.123 notes say the upgraded Studio will require chain `61999`; change `NETWORK.chainId` in `frontend/lib/config.ts` and `deploy/common.mjs` when that happens.
