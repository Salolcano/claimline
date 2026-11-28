const E18 = 10n ** 18n;

/** "1.25" -> 1250000000000000000n. Undefined for anything that is not a plain positive decimal. */
export function parseGen(text: string): bigint | undefined {
  const t = text.trim();
  if (!/^\d+(\.\d{1,18})?$/.test(t)) return undefined;
  const [whole, frac = ""] = t.split(".");
  return BigInt(whole) * E18 + BigInt(frac.padEnd(18, "0"));
}

export function gen(atto: string | bigint | number | undefined, digits = 4): string {
  if (atto === undefined) return "0";
  const v = BigInt(atto);
  const whole = v / E18;
  const frac = (v % E18).toString().padStart(18, "0").slice(0, digits).replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : `${whole}`;
}

export const short = (addr?: string) => (addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : "");

export function when(seconds: number): string {
  if (!seconds) return "—";
  return new Date(seconds * 1000).toISOString().replace("T", " ").replace(/:\d\d\.\d+Z$/, " UTC");
}

export function span(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 90) return `${s}s`;
  if (s < 5400) return `${Math.round(s / 60)} min`;
  if (s < 172800) return `${Math.round(s / 3600)} h`;
  return `${Math.round(s / 86400)} d`;
}

export const nowSeconds = () => Math.floor(Date.now() / 1000);

export const STATE_LABEL: Record<string, string> = {
  OPEN: "Open", NEEDS_EVIDENCE: "Needs proof", VERDICT_PROPOSED: "Verdict proposed",
  PAID: "Paid", REFUNDED: "Returned", COMPLETED: "Completed", CANCELLED: "Cancelled",
};
export const RESULT_LABEL: Record<string, string> = {
  NONE: "No verdict yet", MET: "Met", NOT_MET: "Not met", INCONCLUSIVE: "Inconclusive", INCOMPLETE: "Incomplete",
};
