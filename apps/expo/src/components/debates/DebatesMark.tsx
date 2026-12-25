/**
 * Trillion's logo: a T cut from the nib of a pen. It writes, and it is what
 * fills with ink while the feed loads.
 */
import Svg, { Path } from "react-native-svg";

/** The crossbar and nib, with the breather hole and slit cut out. */
export const NIB =
  "M5 6H43V15H31V30L24 44L17 30V15H5ZM24 22a3.200 3.200 0 1 0 .01 0ZM23 28V39H25V28Z";

export function DebatesMark({
  size = 30,
  color = "#FFFFFF",
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path d={NIB} fill={color} fillRule="evenodd" />
    </Svg>
  );
}
