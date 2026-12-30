import type { Href } from "expo-router";
import { Alert, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

import type { SymbolIconName } from "~/components/ui/Icon";
import type { AppTranslate } from "~/i18n/app-strings";
import type { StringKey } from "~/i18n/strings";
import { AccountSection } from "~/components/account/AccountSection";
import { SettingsCrest } from "~/components/digest/CraftMarks";
import { Text } from "~/components/Themed";
import { Kicker, SettingsRow, TabScreen } from "~/components/ui";
import { accentId } from "~/design/accent";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useLanguage } from "~/hooks/useLanguage";
import { useOnboarding } from "~/hooks/useOnboarding";
import { useUserAddress } from "~/hooks/useUserAddress";
import { LANGUAGE_OPTIONS } from "~/i18n/language";
import {
  DigestSpace,
  DigestPalette as P,
  sf,
  TAB_BAR_CLEARANCE,
} from "~/styles";
import { getAppVersion } from "~/utils/app-version";
import { authClient } from "~/utils/auth";
import { shownEmail } from "~/utils/sign-in-methods";
import { getStartScreen } from "~/utils/start-screen";
import { shortAddress } from "~/utils/voting";

interface Item {
  icon: SymbolIconName;
  label: string;
  sub?: string;
  route: Href;
}

function buildGroups(
  address: string | null,
  t: (key: StringKey) => string,
  tx: AppTranslate,
): { title: string; items: Item[] }[] {
  return [
    {
      title: tx("location.title"),
      items: [
        {
          icon: "pin",
          label: address ? tx("location.change") : tx("location.set"),
          sub: address ? shortAddress(address) : tx("location.registered"),
          route: "/settings/location" as Href,
        },
      ],
    },
    {
      title: t("settings.alerts"),
      items: [
        {
          icon: "bell",
          label: t("settings.notifications"),
          sub: t("settings.notificationsSub"),
          route: "/settings/notifications" as Href,
        },
      ],
    },
    {
      title: t("settings.library"),
      items: [
        {
          icon: "bookmark",
          label: t("settings.saved"),
          route: "/settings/saved-articles",
        },
      ],
    },
    {
      title: t("settings.privacy"),
      items: [
        {
          icon: "shield",
          label: t("settings.privacy"),
          route: "/settings/privacy",
        },
        {
          icon: "block",
          label: tx("settings.blocked"),
          sub: tx("settings.blockedSub"),
          route: "/settings/blocked-content",
        },
      ],
    },
    {
      title: t("settings.support"),
      items: [
        { icon: "help", label: t("settings.help"), route: "/settings/help" },
        {
          icon: "message",
          label: t("settings.feedback"),
          route: "/settings/feedback",
        },
        {
          icon: "info",
          label: t("settings.about"),
          sub: getAppVersion(),
          route: "/settings/about",
        },
      ],
    },
  ];
}

export default function SettingsScreen() {
  const { t: tx } = useAppTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const onboarding = useOnboarding();
  const { address } = useUserAddress();
  const { language, t } = useLanguage();
  const { data: session } = authClient.useSession();
  // Apple can sign someone in without sharing a name.
  const profileName =
    session && session.user.name.length > 0
      ? session.user.name
      : t("settings.guest");
  const profileMeta = session
    ? shownEmail(session.user.email)
    : t("settings.guestMeta");
  const languageName =
    LANGUAGE_OPTIONS.find((option) => option.id === language)?.nativeName ??
    "English";

  const confirmResetPreferences = () => {
    Alert.alert(t("settings.resetTitle"), t("settings.resetBody"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.reset"),
        style: "destructive",
        onPress: onboarding.reset,
      },
    ]);
  };

  return (
    <TabScreen title={t("settings.title")} contentStyle={{ gap: 8 }}>
      <View style={s.section}>
        <View
          style={s.identity}
          accessibilityRole="text"
          accessibilityLabel={
            profileMeta ? `${profileName}. ${profileMeta}` : profileName
          }
        >
          <SettingsCrest size={56} />
          <View style={{ flex: 1 }}>
            <Text style={s.profileName}>{profileName}</Text>
            {profileMeta ? (
              <Text style={s.profileMeta}>{profileMeta}</Text>
            ) : null}
          </View>
        </View>
      </View>

      <AccountSection />

      {buildGroups(address, t, tx).map((g) => (
        <View key={g.title} style={s.section}>
          <Kicker style={s.sectionKicker}>{g.title}</Kicker>
          {g.items.map((it, i) => (
            <SettingsRow
              key={it.label}
              icon={it.icon}
              label={it.label}
              sub={it.sub}
              last={i === g.items.length - 1}
              onPress={() => router.push(it.route)}
            />
          ))}
        </View>
      ))}

      {__DEV__ ? (
        <View style={s.section}>
          <Kicker style={s.sectionKicker}>Design demos</Kicker>
          <SettingsRow
            icon="debate"
            label="Bill gossip"
            sub="AI characters argue about a bill"
            last
            onPress={() => router.push("/gossip" as Href)}
          />
        </View>
      ) : null}

      <View style={s.section}>
        <Kicker style={s.sectionKicker}>{t("settings.preferences")}</Kicker>
        <SettingsRow
          icon="palette"
          label={tx("theme.row")}
          sub={tx(`theme.name.${accentId}`)}
          onPress={() => router.push("/settings/appearance" as Href)}
        />
        <SettingsRow
          icon="pin"
          label={tx("startup.title")}
          sub={getStartScreen() === "trillion" ? "Trillion" : "Billion"}
          onPress={() => router.push("/settings/startup" as Href)}
        />
        <SettingsRow
          icon="globe"
          label={t("settings.language")}
          sub={languageName}
          onPress={() => router.push("/settings/language" as Href)}
        />
        <SettingsRow
          icon="undo"
          label={t("settings.resetPreferences")}
          sub={t("settings.resetPreferencesSub")}
          danger
          last
          onPress={confirmResetPreferences}
        />
      </View>

      <View style={{ height: TAB_BAR_CLEARANCE + insets.bottom }} />
    </TabScreen>
  );
}

const s = StyleSheet.create({
  section: { paddingHorizontal: DigestSpace.screenPadX },
  sectionKicker: {
    paddingLeft: 4,
    marginTop: 28,
    marginBottom: 4,
  },
  identity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  profileName: {
    ...sf.heavy,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.6,
    color: P.inkOnNight,
  },
  profileMeta: {
    ...sf.medium,
    fontSize: 13,
    color: P.quiet,
    marginTop: 4,
  },
});
