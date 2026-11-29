/**
 * The pictures on a candidate's four questions: one large Apple symbol each, on
 * a warm ground. They show the question, never an opinion.
 */
import type { SymbolViewProps } from "expo-symbols";
import { View } from "react-native";
import { SymbolView } from "expo-symbols";

import type { SymbolIconName } from "~/components/ui/Icon";
import { Icon } from "~/components/ui/Icon";
import { accent } from "~/design/accent";

export type CandidateTopic = "plans" | "record" | "money" | "job";

const ART: Record<
  CandidateTopic,
  {
    symbol: Extract<SymbolViewProps["name"], string>;
    /** Drawn where Apple's symbols are not available. */
    fallback: SymbolIconName;
    ground: string;
  }
> = {
  plans: { symbol: "megaphone.fill", fallback: "quote", ground: "#40231C" },
  record: {
    symbol: "clock.arrow.circlepath",
    fallback: "clock",
    ground: "#30361B",
  },
  money: { symbol: "banknote.fill", fallback: "doc", ground: "#233522" },
  job: {
    symbol: "building.columns.fill",
    fallback: "scale",
    ground: "#3D2A20",
  },
};

export function CandidateArt({ topic }: { topic: CandidateTopic }) {
  const { symbol, fallback, ground } = ART[topic];
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: ground,
      }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <SymbolView
        name={symbol}
        size={76}
        type="hierarchical"
        tintColor={accent.main}
        weight="semibold"
        resizeMode="scaleAspectFit"
        fallback={<Icon name={fallback} size={64} color={accent.main} />}
      />
    </View>
  );
}
