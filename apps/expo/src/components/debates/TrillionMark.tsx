/** Trillion's mark: two threads, Yes blue and No pink, looped through each other. */
import Svg, { Path } from "react-native-svg";

export function TrillionMark({ size = 36 }: { size?: number }) {
  const loop = {
    strokeWidth: 3.4,
    strokeLinecap: "round" as const,
    fill: "none",
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 36 36">
      <Path
        d="M4 29C13 29 24 22 24 13a7 7 0 1 0-7 7c5 0 10-2 15-6"
        stroke="#0A84FF"
        {...loop}
      />
      <Path
        d="M4 14c7 1 9 15 19 15a6.5 6.5 0 0 0 0-13c-2 0-4 .5-5.5 1.5"
        stroke="#FF4FA0"
        {...loop}
      />
    </Svg>
  );
}
