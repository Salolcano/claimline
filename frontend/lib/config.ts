/** Everything this console needs to know before it can do anything.
 *  NEXT_PUBLIC_* values must be read as literal property accesses so the
 *  bundler can inline them. */
export const NETWORK = {
  name: "Studio Next",
  chainId: 61997,
  rpc: "https://studio-next.genlayer.com/api",
  explorer: "https://explorer-studio-next.genlayer.com",
} as const;

export const CONTRACT = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS ?? "").trim();
export const PREVIEW = (process.env.NEXT_PUBLIC_PREVIEW ?? "") === "1";
export const CONFIGURED = /^0x[0-9a-fA-F]{40}$/.test(CONTRACT) && !/^0x0{40}$/.test(CONTRACT);

export const txLink = (hash?: string) => (hash ? `${NETWORK.explorer}/tx/${hash}` : "");
export const addressLink = (address?: string) => (address ? `${NETWORK.explorer}/address/${address}` : "");

/** The contract's own windows, mirrored for countdowns. The contract is the
 *  authority; these only decide when a button is worth pressing. */
export const WINDOWS = { challengePeriod: 300, evidenceSettleDelay: 60, retryDelay: 3600, maxVoidsPerSide: 1, voidMargin: 720, maxReplacements: 2 } as const;
