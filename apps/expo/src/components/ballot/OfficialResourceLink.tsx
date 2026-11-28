import { useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";

import { BallotText as Text } from "~/components/ballot-evidence/BallotText";
import { Icon } from "~/components/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { colors, digest, sf } from "~/styles";

/** Compact official links follow the content reader's source-button scale. */
export function OfficialResourceLink({
  label,
  url,
  prominence,
}: {
  label: string;
  url: string;
  prominence?: "primary";
}) {
  const { t: tx } = useAppTranslation();

  const [failed, setFailed] = useState(false);
  return (
    <View>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={label}
        style={[s.sourceLink, prominence === "primary" && s.primaryLink]}
        onPress={() => {
          void Linking.openURL(url).then(
            () => setFailed(false),
            () => setFailed(true),
          );
        }}
      >
        <Text style={s.sourceText}>{label}</Text>
        <View
          aria-hidden
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Icon name="external" size={18} color={digest.spark} />
        </View>
      </Pressable>
      {failed && (
        <Text accessibilityRole="alert" style={s.caption}>
          {tx("Could not open the link. Tap to retry.")}
        </Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  sourceLink: {
    minHeight: 48,
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255,255,255,0.16)",
  },
  primaryLink: {
    borderBottomWidth: 2,
    borderBottomColor: digest.spark,
  },
  sourceText: {
    flexShrink: 1,
    ...sf.semibold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.white,
  },
  caption: {
    ...sf.regular,
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.white,
    opacity: 0.72,
  },
});
