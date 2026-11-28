/** The headline and sentence every onboarding step opens with. */
import { StyleSheet } from "react-native";

import { DigestPalette as P, sf } from "~/styles";

export const step = StyleSheet.create({
  page: { paddingHorizontal: 24, paddingBottom: 24, flexGrow: 1 },
  headline: {
    ...sf.heavy,
    fontSize: 36,
    lineHeight: 41,
    letterSpacing: -1,
    textAlign: "center",
    color: P.inkOnNight,
  },
  dek: {
    ...sf.regular,
    marginTop: 10,
    fontSize: 18,
    lineHeight: 25,
    textAlign: "center",
    color: "#C7C7C7",
  },
});
