/** Flat drawings of the four places whose rules are watched. */

function Columns({
  x,
  y,
  count,
  gap,
  height,
}: {
  x: number;
  y: number;
  count: number;
  gap: number;
  height: number;
}) {
  return Array.from({ length: count }, (_, index) => (
    <rect
      key={index}
      x={x + index * gap}
      y={y}
      width="18"
      height={height}
      rx="3"
      fill="#fff"
    />
  ));
}

/** A clock tower over two wings. */
export function CityHall() {
  return (
    <svg viewBox="0 0 400 320" aria-hidden="true">
      <path d="M170 76L200 28L230 76Z" fill="#000" />
      <rect x="166" y="72" width="68" height="108" fill="#fff" />
      <circle cx="200" cy="112" r="22" fill="#ffd60a" />
      <path
        d="M200 98v15l10 7"
        fill="none"
        stroke="#000"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <rect x="52" y="168" width="296" height="126" fill="#d8ccae" />
      <rect x="40" y="156" width="320" height="18" rx="4" fill="#000" />
      <Columns x={68} y={188} count={7} gap={41} height={106} />
      <path d="M180 294v-52a20 20 0 0 1 40 0v52Z" fill="#000" />
      <rect x="24" y="292" width="352" height="18" rx="5" fill="#000" />
    </svg>
  );
}

/** A courthouse: a wide pediment with scales. */
export function CountyHouse() {
  return (
    <svg viewBox="0 0 400 320" aria-hidden="true">
      <path d="M40 132L200 42L360 132Z" fill="#fff" />
      <path
        d="M200 70v44M170 84h60M170 84l-12 22h24ZM230 84l-12 22h24Z"
        fill="none"
        stroke="#000"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="40" y="130" width="320" height="22" fill="#000" />
      <rect x="62" y="152" width="276" height="126" fill="#b8860b" />
      <Columns x={76} y={152} count={6} gap={46} height={126} />
      <rect x="44" y="276" width="312" height="16" fill="#000" />
      <rect x="24" y="292" width="352" height="18" rx="5" fill="#000" />
    </svg>
  );
}

/** A statehouse dome between two palms. */
export function StateHouse() {
  return (
    <svg viewBox="0 0 400 320" aria-hidden="true">
      {[48, 352].map((x) => (
        <g key={x}>
          <rect x={x - 5} y="132" width="10" height="164" rx="5" fill="#000" />
          <path
            d={`M${x} 134q-34-34-46 4q26-20 46-4q-14-48-48-30q34-4 48 30q14-48 48-30q-34-4-48 30q20-16 46 4q-12-38-46-4Z`}
            fill="#000"
          />
        </g>
      ))}
      <rect x="196" y="22" width="8" height="38" fill="#000" />
      <path d="M142 126c0-46 26-74 58-74s58 28 58 74Z" fill="#fff" />
      <rect x="134" y="122" width="132" height="14" fill="#000" />
      <rect x="150" y="136" width="100" height="44" fill="#fff" />
      <rect x="92" y="180" width="216" height="114" fill="#f4ecda" />
      <rect x="82" y="170" width="236" height="16" rx="4" fill="#000" />
      <Columns x={108} y={198} count={5} gap={42} height={96} />
      <rect x="24" y="292" width="352" height="18" rx="5" fill="#000" />
    </svg>
  );
}
