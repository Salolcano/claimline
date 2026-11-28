/** The person's own wallet, discovered the way browsers agreed to do it
 *  (EIP-6963). No custom protocol and no key in this console. */
import { NETWORK } from "@/lib/config";

export type WalletInfo = { uuid: string; name: string; icon: string; rdns: string };
export type Eip1193Provider = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, handler: (payload: unknown) => void) => void;
  removeListener?: (event: string, handler: (payload: unknown) => void) => void;
};
export type Wallet = { info: WalletInfo; provider: Eip1193Provider };

const CHOSEN = "claimline.wallet.rdns";

export function discoverWallets(onFound: (wallets: Wallet[]) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const found = new Map<string, Wallet>();
  const handler = (event: Event) => {
    const detail = (event as CustomEvent).detail as Wallet | undefined;
    if (!detail?.info?.rdns || !detail.provider) return;
    found.set(detail.info.rdns, detail);
    onFound([...found.values()]);
  };
  window.addEventListener("eip6963:announceProvider", handler as EventListener);
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  return () => window.removeEventListener("eip6963:announceProvider", handler as EventListener);
}

const store = {
  get: () => { try { return window.localStorage.getItem(CHOSEN); } catch { return null; } },
  set: (v: string) => { try { window.localStorage.setItem(CHOSEN, v); } catch { /* storage may be refused */ } },
  clear: () => { try { window.localStorage.removeItem(CHOSEN); } catch { /* as above */ } },
};
export const rememberWallet = store.set;
export const forgetWallet = store.clear;
export const rememberedWallet = store.get;

export async function accountsOf(provider: Eip1193Provider, ask: boolean): Promise<string[]> {
  const accounts = (await provider.request({ method: ask ? "eth_requestAccounts" : "eth_accounts" })) as string[] | undefined;
  return Array.isArray(accounts) ? accounts : [];
}

export async function chainOf(provider: Eip1193Provider): Promise<number> {
  const chain = (await provider.request({ method: "eth_chainId" })) as string | number;
  return typeof chain === "string" ? Number.parseInt(chain, 16) : Number(chain);
}

/** Ask the wallet to move to Studio Next, offering the network's details once if it has never heard of it. */
export async function switchToStudioNext(provider: Eip1193Provider): Promise<void> {
  const hex = `0x${NETWORK.chainId.toString(16)}`;
  try {
    await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hex }] });
  } catch (err) {
    if ((err as { code?: number })?.code !== 4902) throw err;
    await provider.request({
      method: "wallet_addEthereumChain",
      params: [{
        chainId: hex,
        chainName: "GenLayer Studio Next",
        nativeCurrency: { name: "GEN", symbol: "GEN", decimals: 18 },
        rpcUrls: [NETWORK.rpc],
        blockExplorerUrls: [NETWORK.explorer],
      }],
    });
  }
}
