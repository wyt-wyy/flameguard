/** Inline SVG schematics for each FR score factor — illustrative, not data plots. */

type DiagramProps = { className?: string };

const ink = "#f2ebe3";
const mute = "#8a8278";
const ember = "#ff6b35";
const teal = "#3d9b8f";
const copper = "#e08a45";
const soft = "#222b37";

export function FactorDiagram({
  factorKey,
  className,
}: {
  factorKey: string;
  className?: string;
}) {
  switch (factorKey) {
    case "aromatic":
      return <AromaticDiagram className={className} />;
    case "nitrogen":
    case "gasDilution":
      return <NitrogenDiagram className={className} />;
    case "char":
      return <CharDiagram className={className} />;
    case "acidCatalyst":
      return <AcidCatalystDiagram className={className} />;
    case "charge":
      return <ChargeDiagram className={className} />;
    case "hydrophobic":
      return <HydrophobicDiagram className={className} />;
    case "crosslink":
      return <CrosslinkDiagram className={className} />;
    case "length":
      return <LengthDiagram className={className} />;
    default:
      return null;
  }
}

function AcidCatalystDiagram({ className }: DiagramProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 360 160"
      role="img"
      aria-label="Acid and dehydration catalyzed char formation"
    >
      <title>Condensed-phase acid / catalyst schematic</title>
      <rect width="360" height="160" fill={soft} />
      <text x="24" y="36" fill={ink} fontSize="12">
        D/E acids · poly-S/T · CK2
      </text>
      <circle cx="70" cy="88" r="22" fill="none" stroke={teal} strokeWidth="2" />
      <text x="58" y="92" fill={teal} fontSize="14">
        H+
      </text>
      <path
        d="M100 88 L150 88"
        stroke={ink}
        strokeWidth="2"
        markerEnd="url(#arr)"
      />
      <rect
        x="160"
        y="60"
        width="70"
        height="56"
        rx="4"
        fill="none"
        stroke={copper}
        strokeWidth="2"
      />
      <text x="170" y="92" fill={copper} fontSize="11">
        dehydrate
      </text>
      <path d="M240 88 L290 88" stroke={ink} strokeWidth="2" />
      <path
        d="M290 50 L340 50 L340 126 L290 126 Z"
        fill={ember}
        opacity="0.55"
      />
      <text x="298" y="92" fill={ink} fontSize="11">
        char
      </text>
      <text x="24" y="148" fill={mute} fontSize="10">
        PTM phosphate credited only when explicitly marked
      </text>
    </svg>
  );
}

function AromaticDiagram({ className }: DiagramProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 360 160"
      role="img"
      aria-label="Aromatic rings forming a char barrier under heat"
    >
      <title>Aromatic char-precursor schematic</title>
      <rect width="360" height="160" fill={soft} />
      {/* Heat source */}
      <path
        d="M28 120 C34 90, 22 70, 36 48 C42 70, 54 78, 48 120 Z"
        fill={ember}
        opacity="0.85"
      />
      <text x="22" y="138" fill={mute} fontSize="10">
        Heat
      </text>
      {/* Aromatic rings */}
      {[0, 1, 2].map((i) => {
        const x = 90 + i * 38;
        return (
          <g key={i}>
            <polygon
              points={`${x},48 ${x + 14},56 ${x + 14},72 ${x},80 ${x - 14},72 ${x - 14},56`}
              fill="none"
              stroke={copper}
              strokeWidth="2"
            />
            <circle cx={x} cy="64" r="3" fill={ember} />
          </g>
        );
      })}
      <text x="86" y="98" fill={ink} fontSize="10">
        Aromatic rings
      </text>
      {/* Arrow */}
      <path
        d="M210 64 L248 64"
        stroke={ink}
        strokeWidth="2"
        markerEnd="url(#arrow)"
      />
      <defs>
        <marker
          id="arrow"
          markerWidth="8"
          markerHeight="8"
          refX="6"
          refY="3"
          orient="auto"
        >
          <path d="M0,0 L6,3 L0,6 Z" fill={ink} />
        </marker>
      </defs>
      {/* Char barrier */}
      <rect
        x="260"
        y="40"
        width="72"
        height="56"
        rx="2"
        fill="#2a221c"
        stroke={ember}
        strokeWidth="2"
      />
      <path
        d="M268 52 H324 M268 64 H318 M268 76 H322"
        stroke={copper}
        strokeWidth="2"
        opacity="0.7"
      />
      <text x="268" y="112" fill={ink} fontSize="10">
        Char barrier
      </text>
      <text x="260" y="126" fill={mute} fontSize="9">
        slows heat / mass
      </text>
    </svg>
  );
}

function NitrogenDiagram({ className }: DiagramProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 360 160"
      role="img"
      aria-label="Nitrogen-rich dilution gases cooling the flame zone"
    >
      <title>Nitrogen dilution schematic</title>
      <rect width="360" height="160" fill={soft} />
      <rect x="24" y="88" width="120" height="36" fill="#1a212b" stroke={teal} />
      <text x="40" y="110" fill={ink} fontSize="11">
        N-rich peptide
      </text>
      {/* Rising gas bubbles */}
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <circle
            cx={70 + i * 22}
            cy={70 - i * 10}
            r={6 + (i % 2)}
            fill="none"
            stroke={teal}
            strokeWidth="1.5"
          />
          <text
            x={66 + i * 22}
            y={74 - i * 10}
            fill={teal}
            fontSize="8"
            fontWeight="700"
          >
            N
          </text>
        </g>
      ))}
      <text x="48" y="40" fill={mute} fontSize="10">
        Diluting / cooling gases (analog)
      </text>
      {/* Flame zone */}
      <ellipse cx="270" cy="70" rx="58" ry="36" fill="rgba(255,107,53,0.15)" />
      <path
        d="M250 90 C255 60, 270 40, 270 40 C270 40, 285 60, 290 90 Z"
        fill={ember}
        opacity="0.55"
      />
      <text x="236" y="122" fill={ink} fontSize="10">
        Flame zone diluted
      </text>
      <path
        d="M150 70 C190 50, 210 55, 230 60"
        fill="none"
        stroke={teal}
        strokeWidth="1.5"
        strokeDasharray="4 3"
      />
    </svg>
  );
}

function CharDiagram({ className }: DiagramProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 360 160"
      role="img"
      aria-label="Char-forming pathway from residues to protective layer"
    >
      <title>Char pathway schematic</title>
      <rect width="360" height="160" fill={soft} />
      {["W", "Y", "C", "H"].map((aa, i) => (
        <g key={aa}>
          <rect
            x={28 + i * 44}
            y="58"
            width="34"
            height="34"
            fill="#1a212b"
            stroke={copper}
          />
          <text
            x={39 + i * 44}
            y="80"
            fill={ink}
            fontSize="13"
            fontWeight="700"
          >
            {aa}
          </text>
        </g>
      ))}
      <text x="28" y="48" fill={mute} fontSize="10">
        Char index (table)
      </text>
      <path d="M200 75 L236 75" stroke={ink} strokeWidth="2" />
      <polygon points="236,70 248,75 236,80" fill={ink} />
      {/* Layered char */}
      <rect x="260" y="88" width="76" height="14" fill="#3a2a22" />
      <rect x="260" y="72" width="76" height="14" fill="#4a3428" />
      <rect x="260" y="56" width="76" height="14" fill="#5c4030" stroke={ember} />
      <text x="262" y="120" fill={ink} fontSize="10">
        Protective char
      </text>
      <text x="262" y="134" fill={mute} fontSize="9">
        mean index → score
      </text>
    </svg>
  );
}

function ChargeDiagram({ className }: DiagramProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 360 160"
      role="img"
      aria-label="Mild charge aids films; extreme charge disrupts packing"
    >
      <title>Charge balance schematic</title>
      <rect width="360" height="160" fill={soft} />
      {/* Mild */}
      <rect
        x="24"
        y="36"
        width="140"
        height="100"
        fill="#1a212b"
        stroke={teal}
      />
      <text x="48" y="58" fill={teal} fontSize="11" fontWeight="700">
        Mild balance
      </text>
      {["+", "−", "+", "−", "+"].map((s, i) => (
        <circle
          key={i}
          cx={48 + i * 22}
          cy="88"
          r="10"
          fill={s === "+" ? "rgba(61,155,143,0.35)" : "rgba(255,107,53,0.28)"}
          stroke={s === "+" ? teal : ember}
        />
      ))}
      <text x="44" y="122" fill={mute} fontSize="9">
        depositable film
      </text>
      {/* Extreme */}
      <rect
        x="196"
        y="36"
        width="140"
        height="100"
        fill="#1a212b"
        stroke={ember}
      />
      <text x="220" y="58" fill={ember} fontSize="11" fontWeight="700">
        Extreme density
      </text>
      {Array.from({ length: 8 }).map((_, i) => (
        <circle
          key={i}
          cx={216 + (i % 4) * 26}
          cy={78 + Math.floor(i / 4) * 28}
          r="11"
          fill="rgba(255,107,53,0.35)"
          stroke={ember}
        />
      ))}
      <text x="220" y="128" fill={mute} fontSize="9">
        packing conflict
      </text>
    </svg>
  );
}

function HydrophobicDiagram({ className }: DiagramProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 360 160"
      role="img"
      aria-label="Moderate hydrophobicity for amphipathic packing"
    >
      <title>Hydrophobic packing schematic</title>
      <rect width="360" height="160" fill={soft} />
      {/* Water */}
      <rect x="0" y="0" width="360" height="70" fill="rgba(61,155,143,0.12)" />
      <text x="16" y="24" fill={teal} fontSize="10">
        Aqueous / polar face
      </text>
      {/* Amphipathic chain */}
      <path
        d="M40 70 C80 40, 120 100, 160 70 S240 40, 280 78 S330 60, 340 70"
        fill="none"
        stroke={ink}
        strokeWidth="3"
        strokeLinecap="round"
      />
      {[60, 100, 140, 180, 220, 260, 300].map((x, i) => (
        <circle
          key={x}
          cx={x}
          cy={i % 2 === 0 ? 58 : 82}
          r="7"
          fill={i % 2 === 0 ? teal : copper}
        />
      ))}
      <text x="16" y="120" fill={copper} fontSize="10">
        Hydrophobic face → cohesive packing
      </text>
      <text x="16" y="138" fill={mute} fontSize="9">
        Target: moderate Kyte–Doolittle mean (≈ 0.2)
      </text>
    </svg>
  );
}

function CrosslinkDiagram({ className }: DiagramProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 360 160"
      role="img"
      aria-label="Crosslink and dehydration cues toward networked solids"
    >
      <title>Crosslink dehydrate schematic</title>
      <rect width="360" height="160" fill={soft} />
      {/* Chains */}
      <path
        d="M30 50 H150 M30 90 H150 M30 130 H110"
        stroke={ink}
        strokeWidth="2.5"
        opacity="0.7"
      />
      {/* Disulfide */}
      <line x1="70" y1="50" x2="70" y2="90" stroke={ember} strokeWidth="3" />
      <text x="76" y="74" fill={ember} fontSize="10">
        Cys–Cys
      </text>
      {/* Dehydration */}
      <circle cx="120" cy="50" r="8" fill="rgba(61,155,143,0.4)" stroke={teal} />
      <text x="114" y="54" fill={ink} fontSize="9">
        OH
      </text>
      <path d="M120 42 C128 28, 140 28, 148 36" stroke={teal} strokeWidth="1.5" fill="none" />
      <text x="150" y="34" fill={teal} fontSize="9">
        −H₂O
      </text>
      {/* Pro */}
      <rect x="40" y="118" width="28" height="18" fill="#1a212b" stroke={copper} />
      <text x="46" y="131" fill={copper} fontSize="10" fontWeight="700">
        P
      </text>
      <text x="74" y="131" fill={mute} fontSize="9">
        rigidity
      </text>
      {/* Network */}
      <g transform="translate(210,40)">
        <circle cx="40" cy="20" r="8" fill={ember} />
        <circle cx="80" cy="20" r="8" fill={teal} />
        <circle cx="40" cy="60" r="8" fill={teal} />
        <circle cx="80" cy="60" r="8" fill={copper} />
        <circle cx="60" cy="40" r="8" fill={ink} />
        <line x1="40" y1="20" x2="60" y2="40" stroke={ink} />
        <line x1="80" y1="20" x2="60" y2="40" stroke={ink} />
        <line x1="40" y1="60" x2="60" y2="40" stroke={ink} />
        <line x1="80" y1="60" x2="60" y2="40" stroke={ink} />
        <text x="20" y="96" fill={ink} fontSize="10">
          Networked solid
        </text>
      </g>
    </svg>
  );
}

function LengthDiagram({ className }: DiagramProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 360 160"
      role="img"
      aria-label="Preferred chain length window for the heuristic"
    >
      <title>Chain length fitness schematic</title>
      <rect width="360" height="160" fill={soft} />
      {/* Axis */}
      <line x1="40" y1="110" x2="330" y2="110" stroke={mute} strokeWidth="1.5" />
      <text x="36" y="128" fill={mute} fontSize="9">
        5
      </text>
      <text x="110" y="128" fill={mute} fontSize="9">
        20
      </text>
      <text x="200" y="128" fill={mute} fontSize="9">
        80
      </text>
      <text x="300" y="128" fill={mute} fontSize="9">
        200
      </text>
      {/* Preferred band */}
      <rect
        x="110"
        y="48"
        width="100"
        height="62"
        fill="rgba(61,155,143,0.2)"
        stroke={teal}
      />
      <text x="118" y="78" fill={teal} fontSize="11" fontWeight="700">
        Preferred
      </text>
      <text x="122" y="94" fill={mute} fontSize="9">
        20–80 aa
      </text>
      {/* Exploratory */}
      <rect
        x="210"
        y="60"
        width="100"
        height="50"
        fill="rgba(224,138,69,0.15)"
        stroke={copper}
        strokeDasharray="4 3"
      />
      <text x="222" y="90" fill={copper} fontSize="10">
        Exploratory
      </text>
      <text x="40" y="78" fill={mute} fontSize="9">
        Short
      </text>
      <text x="40" y="148" fill={mute} fontSize="9">
        Length is a soft prior (6% weight) — regime flags carry most of the trust signal.
      </text>
    </svg>
  );
}
