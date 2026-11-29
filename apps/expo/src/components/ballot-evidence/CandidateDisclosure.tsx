import type { ReactNode } from "react";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { Text } from "~/components/Themed";
import { Icon } from "~/components/ui";
import { InkRule } from "~/components/viz/Ink";
import { DigestPalette as P, sf, sp } from "~/styles";

export function CandidateDisclosure({
  title,
  children,
  initiallyOpen = false,
  label,
  summary,
}: {
  title: string;
  children: ReactNode;
  initiallyOpen?: boolean;
  label?: string;
  summary?: string;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <View style={{ gap: sp[2], paddingBottom: open ? 14 : 0 }}>
      <InkRule seed={title} flush />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label ?? title}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={() => setOpen(!open)}
        style={{
          minHeight: 60,
          flexDirection: "row",
          alignItems: "center",
          gap: sp[3],
        }}
      >
        <View style={{ flex: 1, gap: 4 }}>
          <Text
            style={{
              color: P.inkOnNight,
              ...sf.heavy,
              fontSize: 21,
              lineHeight: 26,
            }}
          >
            {title}
          </Text>
        </View>
        <Icon name={open ? "chevD" : "chevR"} size={16} color={P.spark} />
      </Pressable>
      {summary && (
        <Text
          style={{
            ...sf.regular,
            fontSize: 15,
            lineHeight: 21,
            color: "rgba(255,255,255,0.70)",
          }}
        >
          {summary}
        </Text>
      )}
      {open ? <View style={{ gap: sp[3] }}>{children}</View> : null}
    </View>
  );
}
export const candidateDetailText = {
  color: P.inkOnNight,
  ...sf.regular,
  fontSize: 14,
  lineHeight: 22,
} as const;

// Candidate sources use the shared Bills-aligned evidence action.
export { SourceLink as CandidateSourceLink } from "./BallotEvidence";
