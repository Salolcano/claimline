# End to end

A record of one bounty walked through the deployed Claimline contract on GenLayer Studio Next (chain 61997). Every transaction below is a link to the explorer so each step can be reviewed.

## Deployment

| Item | Value |
|---|---|
| Network | GenLayer Studio Next, chain 61997 |
| Contract | [0x5f48001a868B62c691124170BfeEA4A5537791bC](https://explorer-studio-next.genlayer.com/address/0x5f48001a868B62c691124170BfeEA4A5537791bC) |

## Bounty

Ship the Orbit SDK. One milestone, rewarding 0.01 GEN.

## Evidence page

One public page was registered as proof by the builder:

1. [release-notes.md](https://raw.githubusercontent.com/YOUR-GITHUB-NAME/Claimline/main/demo/evidence/release-notes.md)

## Requirements

1. A page states that version 1.0 of the Orbit SDK has been released.

## Transactions

All three were sent to the contract, listed oldest first. The explorer does not decode method names, so the function column follows the lifecycle order in the README and ARCHITECTURE.md.

| # | Step | Function | Evidence page | Transaction |
|---|---|---|---|---|
| 1 | Fund the bounty | `create_bounty` | none | [0xcc7ac174fdb840323f94e26e568d0e833b971085595300d8fd90516c8e117279](https://explorer-studio-next.genlayer.com/tx/0xcc7ac174fdb840323f94e26e568d0e833b971085595300d8fd90516c8e117279) |
| 2 | Register proof | `add_evidence` | [release-notes.md](https://raw.githubusercontent.com/YOUR-GITHUB-NAME/Claimline/main/demo/evidence/release-notes.md) | [0xf33a4dac50f420b301b95de6c6200d959dac1551b4906eadf4c37984e5ec2ce1](https://explorer-studio-next.genlayer.com/tx/0xf33a4dac50f420b301b95de6c6200d959dac1551b4906eadf4c37984e5ec2ce1) |
| 3 | Request verification | `request_verification` | [release-notes.md](https://raw.githubusercontent.com/YOUR-GITHUB-NAME/Claimline/main/demo/evidence/release-notes.md) | [0xa77a28512d6bba1d44e2f3d256f964aef3cac7ca26de14abd727bc454c17acfe](https://explorer-studio-next.genlayer.com/tx/0xa77a28512d6bba1d44e2f3d256f964aef3cac7ca26de14abd727bc454c17acfe) |

## Reproduce

Deploy `contracts/claimline.py` as described in `DEPLOYMENT.md`, then fund a bounty with one milestone, register the evidence page above as the builder, and request verification.

Raw page address for the evidence, as the contract fetches it:

- https://raw.githubusercontent.com/YOUR-GITHUB-NAME/Claimline/main/demo/evidence/release-notes.md
