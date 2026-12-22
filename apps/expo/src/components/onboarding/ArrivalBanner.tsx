/**
 * The slim line over a shared debate or puzzle for a reader who has not set up
 * yet: who sent it, when the link says, and a way into setup.
 */
import { Pressable, StyleSheet, Text } from "react-native";
import { useRouter } from "expo-router";

import type { SharedLink } from "~/utils/shared-link";
import { D } from "~/components/debate/kit";
import { Icon } from "~/components/ui/Icon";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useArrival } from "~/hooks/useArrival";
import { useOnboarding } from "~/hooks/useOnboarding";
import { sf } from "~/styles";

export function ArrivalBanner({ screen }: { screen: SharedLink["kind"] }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const arrival = useArrival();
  const { completed } = useOnboarding();
  if (!arrival || completed) return null;

  const sent =
    arrival.sender && arrival.kind === screen
      ? t(
          screen === "debate"
            ? "onboarding.bannerSentDebate"
            : "onboarding.bannerSentPuzzle",
          { name: arrival.sender },
        )
      : null;

  return (
    <Pressable
      style={({ pressed }) => [s.banner, pressed && s.pressed]}
      onPress={() => {
        // A second setup on top would leave the first one stranded below.
        if (arrival.duringSetup) router.dismissTo("/(onboarding)/welcome");
        else
          router.push({
            pathname: "/(onboarding)/welcome",
            params: { setup: "short" },
          });
      }}
      accessibilityRole="button"
      testID="arrival-banner"
    >
      <Icon name="message" size={16} color={D.accent} />
      <Text style={s.text} maxFontSizeMultiplier={1.6}>
        {sent ? `${sent} · ` : null}
        <Text style={s.action}>
          {t(sent ? "onboarding.bannerLater" : "onboarding.bannerSetup")}
        </Text>
      </Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 44,
    marginHorizontal: 16,
    marginVertical: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: D.card,
  },
  pressed: { opacity: 0.6 },
  text: { ...sf.regular, flex: 1, fontSize: 14, lineHeight: 19, color: D.text },
  action: { ...sf.bold, color: D.accent },
});
