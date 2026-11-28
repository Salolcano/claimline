import { createAccount, createClient } from "genlayer-js";
import { TransactionHashVariant } from "genlayer-js/types";

import { studioNext } from "@/lib/chain";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Client = any;

let reader: Client | undefined;

/** Reads need no wallet and can sign nothing. */
export function readClient(): Client {
  if (!reader) reader = createClient({ chain: studioNext, account: createAccount() });
  return reader;
}

/** Writes are signed by the person's wallet; this console never holds a key.
 *  The library must still be told WHICH account the wallet is signing for, so
 *  the connected address is passed as the account. Without it every write fails
 *  with "No account set". */
export function writeClient(provider: unknown, account: string): Client {
  return createClient({ chain: studioNext, account: account as `0x${string}`, provider: provider as never });
}

/** Durable answers (who was paid) come from finalized state. The newest
 *  non-final state only follows a write the person just sent, and is always
 *  labelled as such. */
export const FINAL = TransactionHashVariant.LATEST_FINAL;
export const LATEST = TransactionHashVariant.LATEST_NONFINAL;
