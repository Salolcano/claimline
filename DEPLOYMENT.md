# Deployment

## 1. Test accounts
Use **throwaway** keys. Fund them with Studio Next GEN. Browser wallets may need test GEN added through Studio first.

## 2. Deploy the contract
Easiest: paste `contracts/claimline.py` into Studio and deploy with **no constructor arguments**. Or:
```bash
cd deploy && npm install
DEPLOYER_PRIVATE_KEY=0x… node deploy.mjs
```
The file must start with `# v0.4.0` and the pinned `py-genlayer:kzybg95x…` hash. Copy the address.

## 3. Check the clock (30 seconds)
Call `touch_clock` once. It should finish without error and return a number around 1,790,000,000.
```bash
CLAIMLINE_ADDRESS=0x… PROBE_PRIVATE_KEY=0x… node probe-clock.mjs
```

## 4. Put the site on Vercel
1. Upload this folder to a GitHub repository (the **contents** of the folder, so `frontend` is at the top level).
2. https://vercel.com/new → **Import** the repository.
3. **Root Directory: `frontend`.** Framework shows **Next.js**; leave the build settings.
4. **Environment Variables:** `NEXT_PUBLIC_CONTRACT_ADDRESS` = your address. (No contract yet? set `NEXT_PUBLIC_PREVIEW` = `1` for read-only sample data instead.)
5. **Deploy.** Changing the address later means **Deployments → ⋯ → Redeploy**, because `NEXT_PUBLIC_*` values are baked in at build time.

## 5. Try it
Connect a wallet (switch to Studio Next if asked) → **Fund a bounty** with one milestone → open it → the builder adds a public page → wait a minute → **Verify** → after five minutes **Settle**.

For the proof page use any public https page that clearly states the milestone, for example `demo/evidence/release-notes.md` from this repository as a raw GitHub address.

Troubleshooting: *"no contract to read yet"* means the env var is missing; *"BudgetTooLow"* means raise a number in `docs/FEES.md`; a build error naming `genlayer-js/chains` means the installed preset name differs (`lib/chain.ts`).
