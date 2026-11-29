/**
 * Pick the app's colour. Each choice is drawn in its own colour, with the same
 * marks the lists use, so it can be judged on black before it is applied.
 */
import { useState } from "react";
import { Alert, StyleSheet, TouchableOpacity, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import type { AccentId } from "~/design/accent";
import { Text } from "~/components/Themed";
import { Icon, ScreenShell } from "~/components/ui";
import { InkTrail } from "~/components/viz/Ink";
import { ACCENT_IDS, accentId, ACCENTS } from "~/design/accent";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, planes, sf } from "~/styles";
import { choiceA11y } from "~/utils/choice-a11y";
import { chooseAccent } from "~/utils/choose-accent";
import { lawJourney } from "~/utils/law-journey";
import { penMark } from "~/utils/pen-mark";

// A bill part of the way to law shows both a filled step and an open one.
const SAMPLE = lawJourney("Passed House", "federal");

function Swatch({ id }: { id: AccentId }) {
  const { main, partner, shade } = ACCENTS[id];
  return (
    <Svg width={64} height={44}>
      <Circle cx={24} cy={22} r={15} fill={main} />
      <Circle cx={42} cy={25} r={9} fill={partner} />
      <Path
        d="M17 22.5l5 5 9-10"
        stroke={shade}
        strokeWidth={3.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Path
        d={penMark(0, 24, 24, 22)}
        transform="translate(-24 -22) scale(2)"
        stroke={main}
        strokeWidth={1}
        strokeLinecap="round"
        fill="none"
        opacity={0.8}
      />
    </Svg>
  );
}

export default function AppearanceScreen() {
  const { t } = useAppTranslation();
  const [applying, setApplying] = useState<AccentId | null>(null);

  const pick = (id: AccentId) => {
    if (id === accentId || applying) return;
    setApplying(id);
    void chooseAccent(id).catch(() => {
      setApplying(null);
      Alert.alert(t("theme.reopenTitle"), t("theme.reopenBody"));
    });
  };

  return (
    <ScreenShell title={t("theme.title")}>
      <Text style={s.intro}>{t("theme.intro")}</Text>
      <View style={s.grid} accessibilityRole="radiogroup">
        {ACCENT_IDS.map((id) => {
          const theme = ACCENTS[id];
          const selected = id === (applying ?? accentId);
          return (
            <TouchableOpacity
              key={id}
              style={[s.tile, selected && { borderColor: theme.main }]}
              onPress={() => pick(id)}
              activeOpacity={0.8}
              {...choiceA11y("radio", selected, !!applying)}
              accessibilityLabel={t(`theme.name.${id}`)}
              testID={`theme-${id}`}
            >
              <View style={s.tileHead}>
                <Swatch id={id} />
                {selected ? (
                  <Icon name="check" size={20} color={theme.main} />
                ) : null}
              </View>
              <Text style={[s.name, { color: theme.main }]}>
                {t(`theme.name.${id}`)}
              </Text>
              <InkTrail
                stops={SAMPLE.stops}
                outcome={SAMPLE.outcome}
                seed={id}
                tone={theme.main}
              />
            </TouchableOpacity>
          );
        })}
      </View>
    </ScreenShell>
  );
}

const s = StyleSheet.create({
  intro: {
    ...sf.regular,
    fontSize: 16,
    lineHeight: 23,
    color: P.quiet,
    marginBottom: 20,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 14,
  },
  tile: {
    flexBasis: "48%",
    gap: 8,
    padding: 14,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: planes.surface,
  },
  tileHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  name: { ...sf.heavy, fontSize: 20, letterSpacing: -0.4 },
});
