import type { BillProgress } from "@acme/validators/bill-progress";
import { billWasVetoed } from "@acme/validators/bill-progress";

const GAP_DEGREES = 14;

function point(center: number, radius: number, degrees: number) {
  const radians = ((degrees - 90) * Math.PI) / 180;
  return `${center + radius * Math.cos(radians)} ${center + radius * Math.sin(radians)}`;
}

function arc(center: number, radius: number, from: number, to: number) {
  return `M ${point(center, radius, from)} A ${radius} ${radius} 0 0 1 ${point(center, radius, to)}`;
}

/**
 * The phone's "How close to law?" ring: one gold band per step, filled once
 * the status has established it, half lit for the step it waits on.
 */
export function LawRing({
  progress,
  status,
  image,
  fallback,
  className = "",
}: {
  progress: BillProgress;
  status: string | undefined;
  image: string | undefined;
  fallback: string;
  className?: string;
}) {
  const size = 100;
  const stroke = 7;
  const center = size / 2;
  const radius = center - stroke / 2;
  const share = 360 / progress.stages.length;
  const vetoed = billWasVetoed(status);
  const reachedNames = progress.stages
    .filter((stage) => progress.reached.includes(stage.id))
    .map((stage) => stage.label);
  const label = reachedNames.length
    ? `Cleared ${reachedNames.join(", ")}${vetoed ? ", then vetoed" : ""}`
    : "Not yet out of committee";

  return (
    <div
      role="img"
      aria-label={label}
      className={`relative shrink-0 ${className}`}
    >
      <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0">
        {progress.stages.map((stage, index) => {
          const reached = progress.reached.includes(stage.id);
          const waiting = !reached && stage.id === progress.current;
          const stopped = vetoed && stage.id === "executive";
          return (
            <path
              key={stage.id}
              d={arc(
                center,
                radius,
                index * share + GAP_DEGREES / 2,
                (index + 1) * share - GAP_DEGREES / 2,
              )}
              fill="none"
              strokeWidth={stroke}
              strokeLinecap="round"
              stroke={
                stopped
                  ? "#ff453a"
                  : reached
                    ? "#ffd60a"
                    : waiting
                      ? "rgba(255,214,10,0.45)"
                      : "rgba(255,214,10,0.18)"
              }
            />
          );
        })}
      </svg>
      <div className="absolute inset-[13%] overflow-hidden rounded-full bg-[#1c1c1e]">
        {image ? (
          // Often an inline data: URI from the pipeline; next/image cannot optimize it.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-[15px] font-extrabold tracking-[-0.03em] text-[#ffd60a] md:text-[20px]">
            {fallback}
          </span>
        )}
      </div>
    </div>
  );
}
