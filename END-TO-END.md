# End to end

**Status: not yet recorded.** This project has not been deployed or run on Studio Next from the authoring environment, so no transaction hash, address or balance appears here. Run the scripts in `deploy/` and replace this file with the real record.

```bash
cd deploy && npm install
CLAIMLINE_ADDRESS=0x… PROBE_PRIVATE_KEY=0x… node probe-clock.mjs
CLAIMLINE_ADDRESS=0x… CLIENT_PRIVATE_KEY=0x… BUILDER_PRIVATE_KEY=0x… \
  PROOF_URL=https://raw.githubusercontent.com/<you>/Claimline/main/demo/evidence/release-notes.md \
  node run-e2e.mjs
```

`run-e2e.mjs` funds a bounty, registers a page, shows that verification and settlement are refused too early, lets the validators read the page, settles, and checks the builder was paid. It writes `docs/live-e2e.json` with an explorer link for every transaction and exits non-zero if a check fails.
