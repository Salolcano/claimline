/** Diagrams. Hand-drawn SVG, no images, so they scale and cost nothing to load. */
const S = "#c8ff3d";
const LINE = "rgba(255,255,255,0.22)";
const DIM = "rgba(255,255,255,0.12)";
const TXT = "#8d948f";
const MONO = "var(--font-data), ui-monospace, monospace";

export function Mark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#f2f4f1" />
      <path d="M6 21h6l3-10 4 14 3-8h4" stroke="#080a09" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The hero: funded escrow on the left, a track of milestones, validators reading the open one, the builder at the end. */
export function HeroGraphic() {
  const validators = [0, 1, 2, 3, 4].map((i) => ({ x: 190 + i * 40, i }));
  return (
    <svg viewBox="0 0 540 420" role="img" aria-label="Funded escrow releases milestone by milestone as validators read the proof" style={{ width: "100%", height: "auto" }}>
      <defs>
        <pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30" fill="none" stroke={DIM} strokeWidth="1" /></pattern>
      </defs>
      <rect x="0.5" y="0.5" width="539" height="419" rx="12" fill="url(#grid)" stroke={LINE} />

      {/* escrow */}
      <rect x="28" y="170" width="86" height="80" rx="10" fill="#0e1210" stroke={LINE} />
      <text x="71" y="196" textAnchor="middle" fontSize="9.5" fill={TXT} fontFamily={MONO} letterSpacing="1.4">ESCROW</text>
      <text x="71" y="224" textAnchor="middle" fontSize="20" fill="#f2f4f1" fontFamily="var(--font-body), sans-serif" fontWeight="600">0.30</text>
      <text x="71" y="240" textAnchor="middle" fontSize="9" fill={TXT} fontFamily={MONO}>GEN</text>

      {/* the track */}
      <line x1="114" y1="210" x2="436" y2="210" stroke={LINE} strokeWidth="2" />
      <line x1="114" y1="210" x2="300" y2="210" stroke={S} strokeWidth="2" />
      <line x1="300" y1="210" x2="368" y2="210" stroke={S} strokeWidth="2" className="pulse-line" />
      {[{ x: 170, s: "paid", l: "M1" }, { x: 300, s: "paid", l: "M2" }, { x: 420, s: "open", l: "M3" }].map((n) => (
        <g key={n.l}>
          <circle cx={n.x} cy="210" r="15" fill={n.s === "paid" ? S : "#0e1210"} stroke={n.s === "paid" ? S : "#f2f4f1"} strokeWidth="2" />
          {n.s === "paid" ? (<path d={`M${n.x - 6} 210l4 4 8-9`} stroke="#080a09" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />)
            : (<circle cx={n.x} cy="210" r="5" fill={S} className="blink" />)}
          <text x={n.x} y="248" textAnchor="middle" fontSize="10" fill={n.s === "paid" ? S : "#f2f4f1"} fontFamily={MONO} letterSpacing="1.2">{n.l} · {n.s === "paid" ? "PAID" : "READING"}</text>
        </g>
      ))}

      {/* validators reading the open milestone */}
      {validators.map((v) => (
        <g key={v.i}>
          <line x1={v.x + 10} y1="118" x2="420" y2="195" stroke={LINE} className="pulse-line" style={{ animationDelay: `${v.i * 0.3}s` }} />
          <circle cx={v.x + 10} cy="110" r="11" fill="#0e1210" stroke={S} />
          <circle cx={v.x + 10} cy="110" r="3.5" fill={S} className="blink" style={{ animationDelay: `${v.i * 0.45}s` }} />
        </g>
      ))}
      <text x="200" y="76" fontSize="10" fill={TXT} fontFamily={MONO} letterSpacing="1.4">FIVE VALIDATORS READ THE PROOF</text>

      {/* builder */}
      <rect x="452" y="170" width="64" height="80" rx="10" fill="#0e1210" stroke={LINE} />
      <text x="484" y="206" textAnchor="middle" fontSize="9.5" fill={TXT} fontFamily={MONO} letterSpacing="1.4">BUILDER</text>
      <circle cx="484" cy="228" r="9" fill="none" stroke="#f2f4f1" />

      <g transform="translate(28 330)">
        <rect width="176" height="30" rx="15" fill="#0e1210" stroke={S} />
        <circle cx="18" cy="15" r="4.5" fill={S} />
        <text x="32" y="19" fontSize="10.5" fill={S} fontFamily={MONO} letterSpacing="1.2">PAID ON PROOF ONLY</text>
      </g>
      <text x="28" y="394" fontSize="10" fill={TXT} fontFamily={MONO} letterSpacing="1.2">UNREADABLE PAGE · NOTHING PAID · FIX AND RETRY</text>
    </svg>
  );
}

const frame = { width: "100%", height: "auto", display: "block" } as const;

export function FundArt() {
  return (
    <svg viewBox="0 0 360 120" style={frame} role="img" aria-label="Rewards held in escrow, one per milestone">
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x={20 + i * 112} y="20" width="96" height="60" rx="8" fill="#0e1210" stroke={LINE} />
          <text x={32 + i * 112} y="42" fontSize="9" fill={TXT} fontFamily={MONO} letterSpacing="1.2">{`M${i + 1}`}</text>
          <rect x={32 + i * 112} y="52" width="60" height="5" rx="2.5" fill={DIM} />
          <rect x={32 + i * 112} y="52" width={[60, 38, 20][i]} height="5" rx="2.5" fill={S} />
          <text x={32 + i * 112} y="72" fontSize="10" fill="#f2f4f1" fontFamily={MONO}>{["0.10", "0.15", "0.05"][i]} GEN</text>
        </g>
      ))}
      <text x="20" y="108" fontSize="9" fill={TXT} fontFamily={MONO} letterSpacing="1.2">EXACT TOTAL HELD · NOTHING MORE, NOTHING LESS</text>
    </svg>
  );
}

export function VerifyArt() {
  return (
    <svg viewBox="0 0 360 120" style={frame} role="img" aria-label="Validators each fetch the page and must agree">
      <rect x="20" y="14" width="72" height="26" rx="6" fill="#0e1210" stroke={LINE} />
      <text x="56" y="31" textAnchor="middle" fontSize="9.5" fill={TXT} fontFamily={MONO}>https page</text>
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <line x1="56" y1="40" x2={60 + i * 62} y2="72" stroke={LINE} className="pulse-line" />
          <circle cx={60 + i * 62} cy="82" r="11" fill="#0e1210" stroke={S} />
          <circle cx={60 + i * 62} cy="82" r="3.5" fill={S} className="blink" style={{ animationDelay: `${i * 0.4}s` }} />
        </g>
      ))}
      <text x="20" y="112" fontSize="9" fill={TXT} fontFamily={MONO} letterSpacing="1.2">SAME PAGES · SAME QUOTE · OR NO ROUND</text>
    </svg>
  );
}

export function PayArt() {
  return (
    <svg viewBox="0 0 360 120" style={frame} role="img" aria-label="After a short challenge period the reward moves to the builder">
      <rect x="20" y="30" width="80" height="44" rx="8" fill="#0e1210" stroke={LINE} />
      <text x="60" y="56" textAnchor="middle" fontSize="10" fill="#f2f4f1" fontFamily={MONO}>ESCROW</text>
      <line x1="104" y1="52" x2="176" y2="52" stroke={LINE} strokeWidth="2" />
      <line x1="104" y1="52" x2="150" y2="52" stroke={S} strokeWidth="2" className="pulse-line" />
      <rect x="150" y="38" width="56" height="28" rx="14" fill="#0e1210" stroke={LINE} />
      <text x="178" y="56" textAnchor="middle" fontSize="9" fill={TXT} fontFamily={MONO}>5 MIN</text>
      <line x1="208" y1="52" x2="262" y2="52" stroke={S} strokeWidth="2" />
      <rect x="262" y="30" width="78" height="44" rx="8" fill="#0e1210" stroke={S} />
      <text x="301" y="56" textAnchor="middle" fontSize="10" fill={S} fontFamily={MONO}>BUILDER</text>
      <text x="20" y="108" fontSize="9" fill={TXT} fontFamily={MONO} letterSpacing="1.2">EITHER SIDE CAN FIX A PAGE BEFORE IT PAYS</text>
    </svg>
  );
}
