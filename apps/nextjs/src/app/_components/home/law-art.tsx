/**
 * What happens at each step from idea to law. These are the phone app's
 * drawings (`apps/expo/src/components/onboarding/art/LawScene.tsx`) redrawn as
 * web SVG; theme colours come from CSS so they follow the colour picker.
 */

const BOX = "0 0 200 200";
const MAIN = "var(--accent)";
const BRIGHT = "var(--accent-bright)";
const MID = "var(--accent-mid)";
const DEEP = "var(--accent-deep)";
const PARTNER = "var(--accent-partner)";
const PARTNER_DEEP = "var(--accent-partner-deep)";

function Paper({ x, y, tilt }: { x: number; y: number; tilt: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <path
        d="M-34-44h50l18 18v70q0 4-4 4h-64q-4 0-4-4v-84q0-4 4-4z"
        fill="#FBF6E9"
      />
      <path d="M16-44v14q0 4 4 4h14z" fill="#D8CDAF" />
      <rect x={-26} y={-30} width={32} height={6} rx={3} fill="#3A3325" />
      <g fill="#BDB295">
        {[-14, -4, 6, 16].map((line, index) => (
          <rect
            key={line}
            x={-26}
            y={line}
            width={index === 3 ? 30 : 50}
            height={4}
            rx={2}
          />
        ))}
      </g>
    </g>
  );
}

/** A thought, written down. */
function Idea() {
  return (
    <>
      <circle cx={100} cy={100} r={100} fill="#3B2B14" />
      <circle cx={128} cy={62} r={40} fill={MAIN} opacity={0.16} />
      <circle cx={128} cy={62} r={29} fill={MAIN} opacity={0.2} />
      <Paper x={82} y={126} tilt={-8} />
      <path
        d="M128 40c-12 0-20 9-20 19 0 8 5 11 8 17h24c3-6 8-9 8-17 0-10-8-19-20-19z"
        fill={BRIGHT}
      />
      <path
        d="M128 40c12 0 20 9 20 19 0 8-5 11-8 17h-8c8-12 9-27-4-36z"
        fill={MAIN}
      />
      <g fill="#D3D0CA">
        <rect x={117} y={78} width={22} height={5} rx={2} />
        <rect x={120} y={85} width={16} height={5} rx={2.5} />
      </g>
      <path
        d="M122 62q6 10 6 14 0-4 6-14"
        fill="none"
        stroke={DEEP}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <path
        d="M128 24v8M96 38l7 6M160 38l-7 6M90 62h9M166 62h-9"
        stroke={MAIN}
        strokeWidth={3.5}
        strokeLinecap="round"
      />
      <g transform="translate(136 140) rotate(38)">
        <rect x={-6} y={-38} width={12} height={56} fill={PARTNER} />
        <rect x={0} y={-38} width={6} height={56} fill={PARTNER_DEEP} />
        <rect x={-6} y={-46} width={12} height={9} rx={3} fill="#FF7A8A" />
        <path d="M-6 18h12L0 32z" fill="#F0C9A0" />
        <path d="M-2 27h4l-2 5z" fill="#3A3325" />
      </g>
    </>
  );
}

const CHAIRS = 9;
const round = (value: number) => Math.round(value * 100) / 100;

/** A few people round one table. */
function Committee() {
  return (
    <>
      <circle cx={100} cy={100} r={100} fill="#43241A" />
      <circle cx={100} cy={102} r={60} fill="#7A5232" />
      <circle cx={100} cy={100} r={56} fill="#A97245" />
      <circle
        cx={100}
        cy={100}
        r={43}
        fill="none"
        stroke="#BF8856"
        strokeWidth={3}
      />
      <Paper x={101} y={102} tilt={7} />
      {Array.from({ length: CHAIRS }, (_, index) => {
        const turn = (index / CHAIRS) * Math.PI * 2 - Math.PI / 2;
        const x = round(100 + 77 * Math.cos(turn));
        const y = round(100 + 77 * Math.sin(turn));
        const shirt = ["#FF7A72", "#30D158", PARTNER][index % 3];
        return (
          <g
            key={index}
            transform={`translate(${x} ${y}) rotate(${round((turn * 180) / Math.PI + 90)})`}
          >
            <rect x={-15} y={-9} width={30} height={20} rx={10} fill={shirt} />
            <circle cx={0} cy={3} r={8.5} fill="#F0D2B0" />
            <path
              d="M-8.500 3a8.500 8.500 0 0 1 17 0q-8-5-17 0z"
              fill="#4A3328"
            />
          </g>
        );
      })}
    </>
  );
}

/** Seats in a half circle, one dot per member. */
function seatDots(seats: number, rows: number, inner: number, dot: number) {
  const outer = 86;
  const radii = Array.from(
    { length: rows },
    (_, row) => inner + ((outer - inner) * row) / Math.max(rows - 1, 1),
  );
  const total = radii.reduce((sum, radius) => sum + radius, 0);
  const counts = radii.map((radius) => Math.round((seats * radius) / total));
  counts[rows - 1] =
    seats - counts.slice(0, -1).reduce((sum, count) => sum + count, 0);

  return radii
    .flatMap((radius, row) => {
      const count = counts[row] ?? 0;
      return Array.from({ length: count }, (_, index) => {
        const angle = Math.PI * (1 - index / Math.max(count - 1, 1));
        const x = 100 + radius * Math.cos(angle);
        const y = 124 - radius * Math.sin(angle);
        return `M${(x - dot).toFixed(2)} ${y.toFixed(2)}a${dot} ${dot} 0 1 0 ${dot * 2} 0a${dot} ${dot} 0 1 0 ${-dot * 2} 0z`;
      });
    })
    .join("");
}

/** One chamber with every seat in it. */
function Chamber({
  seats,
  rows,
  dot,
  back,
}: {
  seats: number;
  rows: number;
  dot: number;
  back: string;
}) {
  return (
    <>
      <circle cx={100} cy={100} r={100} fill={back} />
      <path d={seatDots(seats, rows, seats > 200 ? 36 : 44, dot)} fill={MAIN} />
      <text
        x={100}
        y={126}
        fontSize={30}
        fontWeight={900}
        textAnchor="middle"
        fill="#FFFFFF"
      >
        {seats}
      </text>
      <rect x={66} y={142} width={68} height={9} rx={3} fill="#B07B4C" />
      <rect x={74} y={151} width={52} height={22} rx={3} fill="#8A5A33" />
      <circle cx={100} cy={162} r={6} fill={MAIN} />
    </>
  );
}

/** A name signed under a seal. */
function Signed() {
  return (
    <>
      <circle cx={100} cy={100} r={100} fill="#303030" />
      <circle cx={100} cy={92} r={74} fill={MAIN} opacity={0.1} />
      <path
        d="M48 32q0-6 6-6h92q6 0 6 6v138q0 6-6 6H54q-6 0-6-6z"
        fill="#FBF6E9"
      />
      <rect x={70} y={40} width={60} height={9} rx={4.5} fill="#3A3325" />
      <g fill="#BDB295">
        {[62, 74, 86, 98].map((y, index) => (
          <rect
            key={y}
            x={62}
            y={y}
            width={index === 3 ? 48 : 76}
            height={5}
            rx={2.5}
          />
        ))}
      </g>
      <path
        d="M62 140q8-24 14-8t4 10q6-26 14-8t12-2q4-6 8 2t14-6"
        fill="none"
        stroke="#2B241C"
        strokeWidth={3.5}
        strokeLinecap="round"
      />
      <rect x={62} y={149} width={62} height={2} rx={1} fill="#8F846A" />
      <path d="M130 132l-10 42 11-7 8 11 5-40z" fill="#E5493F" />
      <path d="M150 132l12 40-12-5-7 12-6-42z" fill="#C23A31" />
      <path
        d="M141 104l7 6 9-2 3 9 9 4-3 9 5 8-8 5v10l-10 1-5 8-8-5-9 4-5-8-10-1 1-10-7-6 6-8-3-9 9-4 2-9 9 2z"
        fill={MAIN}
      />
      <circle cx={142} cy={130} r={15} fill={MID} />
      <path
        d="m134 130 6 6 11-12"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={4.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <g transform="translate(56 128) rotate(-34)">
        <path d="M-6-60q6-8 12 0v50H-6z" fill="#262626" />
        <rect x={-6} y={-14} width={12} height={6} fill={MAIN} />
        <path d="M-5-8h10L0 12z" fill={MID} />
      </g>
    </>
  );
}

export const LAW_STEPS = [
  {
    title: "An idea",
    words: "Someone writes it down. Now it is called a bill.",
    art: <Idea />,
  },
  {
    title: "A small group",
    words: "A few lawmakers study it. Most bills stop here.",
    art: <Committee />,
  },
  {
    title: "The House",
    words: "435 members vote on it.",
    art: <Chamber seats={435} rows={11} dot={1.9} back="#22401F" />,
  },
  {
    title: "The Senate",
    words: "100 senators vote on it too.",
    art: <Chamber seats={100} rows={4} dot={3.9} back="#4E1F1C" />,
  },
  {
    title: "The President",
    words: "A signature makes it law. A veto sends it back.",
    art: <Signed />,
  },
] as const;

export function LawArt({ step }: { step: number }) {
  return (
    <svg viewBox={BOX} aria-hidden="true" focusable="false">
      {LAW_STEPS[step]?.art}
    </svg>
  );
}
