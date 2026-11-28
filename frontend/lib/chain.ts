import * as chains from "genlayer-js/chains";

import { NETWORK } from "@/lib/config";

/**
 * Studio Next as genlayer-js should see it.
 *
 * genlayer-js 2.0 RC ships a `studioDevnet` preset for this network (chain id
 * 61997); it is the base, so its system-contract addresses stay correct; the
 * id, RPC and explorer are then pinned to the values the hackathon publishes.
 * If there is no such preset, the StudioNet preset is the base and the same
 * overrides apply.
 */
const presets = chains as unknown as Record<string, Record<string, unknown> | undefined>;
const base = presets.studioDevnet ?? presets.studioDev ?? presets.studionext ?? presets.studioNext ?? presets.studionet ?? {};

export const studioNext = {
  ...base,
  id: NETWORK.chainId,
  name: "GenLayer Studio Next",
  rpcUrls: { default: { http: [NETWORK.rpc] } },
  blockExplorers: { default: { name: "GenLayer Explorer", url: NETWORK.explorer } },
} as never;
