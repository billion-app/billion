import { Alert, Linking, StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";

import type { AppStringKey } from "~/i18n/app-strings";
import { Text } from "~/components/Themed";
import { ScreenShell } from "~/components/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestHair, DigestPalette as P, sf } from "~/styles";
import { splitAround } from "~/utils/split-around";

const LAST_UPDATED = "2026-12-22";
const CONTACT_EMAIL = "thatxliner@gmail.com";

type Section = readonly [title: AppStringKey, body: AppStringKey];

const TERMS_SECTIONS: Section[] = [
  // First, so "By continuing you agree to the Community Rules" lands on them.
  ["terms.rulesTitle", "terms.rulesBody"],
  ["terms.t1Title", "terms.t1Body"],
  ["terms.t2Title", "terms.t2Body"],
  ["terms.t3Title", "terms.t3Body"],
  ["terms.t4Title", "terms.t4Body"],
  ["terms.tAccountTitle", "terms.tAccountBody"],
  ["terms.tDebateTitle", "terms.tDebateBody"],
  ["terms.t5Title", "terms.t5Body"],
  ["terms.t6Title", "terms.t6Body"],
  ["terms.t7Title", "terms.t7Body"],
  ["terms.t8Title", "terms.t8Body"],
  ["terms.t9Title", "terms.t9Body"],
  ["terms.t10Title", "terms.t10Body"],
  ["terms.t11Title", "terms.t11Body"],
];

const PRIVACY_SECTIONS: Section[] = [
  ["terms.p1Title", "terms.p1Body"],
  ["terms.p2Title", "terms.p2Body"],
  ["terms.p3Title", "terms.p3Body"],
  ["terms.p4Title", "terms.p4Body"],
  ["terms.p5Title", "terms.p5Body"],
  ["terms.p6Title", "terms.p6Body"],
  ["terms.p7Title", "terms.p7Body"],
  ["terms.p8Title", "terms.p8Body"],
  ["terms.p9Title", "terms.p9Body"],
  ["terms.p10Title", "terms.p10Body"],
  ["terms.pAccountTitle", "terms.pAccountBody"],
  ["terms.pDebateTitle", "terms.pDebateBody"],
  ["terms.p11Title", "terms.p11Body"],
  ["terms.p12Title", "terms.p12Body"],
];

/** Long sections carry blank-line breaks between sentences; render each chunk
 *  as its own paragraph so the wording stays identical but scans in pieces. */
function DocSection({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      {body.split("\n\n").map((paragraph, i) => (
        <Text
          key={paragraph}
          style={[styles.sectionBody, i > 0 && styles.paragraph]}
        >
          {splitAround(paragraph, CONTACT_EMAIL).map((piece) =>
            piece === CONTACT_EMAIL ? (
              <Text
                key={piece}
                style={styles.link}
                accessibilityRole="link"
                onPress={() =>
                  void Linking.openURL(`mailto:${CONTACT_EMAIL}`).catch(() =>
                    Alert.alert(piece),
                  )
                }
              >
                {piece}
              </Text>
            ) : (
              piece
            ),
          )}
        </Text>
      ))}
    </View>
  );
}

function DocTitle({ children }: { children: string }) {
  return (
    <Text style={styles.docTitle} accessibilityRole="header">
      {children}
    </Text>
  );
}

export default function TermsScreen() {
  const { language, t, formatDate } = useAppTranslation();
  // Privacy entry points open the policy first instead of below 11 Terms
  // sections; both documents stay on one page under one "Last updated" date.
  const { section } = useLocalSearchParams<{ section?: string }>();
  const privacyFirst = section === "privacy";
  const vars = { email: CONTACT_EMAIL };

  const terms = (
    <>
      <DocTitle>{t("terms.tosTitle")}</DocTitle>
      {TERMS_SECTIONS.map(([title, body]) => (
        <DocSection key={title} title={t(title)} body={t(body, vars)} />
      ))}
    </>
  );
  const privacy = (
    <>
      <DocTitle>{t("terms.privacyTitle")}</DocTitle>
      {PRIVACY_SECTIONS.map(([title, body]) => (
        <DocSection key={title} title={t(title)} body={t(body, vars)} />
      ))}
    </>
  );

  return (
    <ScreenShell title={t("terms.title")}>
      <Text style={styles.lastUpdated}>
        {t("terms.lastUpdated", {
          date: formatDate(LAST_UPDATED, {
            month: "long",
            day: "numeric",
            year: "numeric",
          }),
        })}
      </Text>
      {/* Readers can compare this translation with the original wording. */}
      {language !== "en" ? (
        <Text style={styles.translationNote}>{t("terms.translationNote")}</Text>
      ) : null}

      {privacyFirst ? privacy : terms}
      <View style={styles.divider} />
      {privacyFirst ? terms : privacy}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  lastUpdated: {
    ...sf.regular,
    fontSize: 12,
    color: P.quiet,
    marginBottom: 24,
  },
  translationNote: {
    ...sf.medium,
    fontSize: 13,
    lineHeight: 19,
    color: P.inkOnNight,
    marginTop: -12,
    marginBottom: 24,
  },
  docTitle: {
    ...sf.heavy,
    fontSize: 24,
    letterSpacing: -0.4,
    color: P.inkOnNight,
    marginBottom: 20,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: DigestHair.sectionRule,
    marginVertical: 32,
  },
  section: {
    marginBottom: 22,
  },
  sectionTitle: {
    ...sf.semibold,
    fontSize: 14,
    color: P.inkOnNight,
    marginBottom: 6,
  },
  sectionBody: {
    ...sf.regular,
    fontSize: 14,
    lineHeight: 21,
    color: P.quiet,
  },
  paragraph: { marginTop: 10 },
  link: { color: P.inkOnNight, textDecorationLine: "underline" },
});
