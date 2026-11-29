import { useRef, useState } from "react";
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useRouter } from "expo-router";

import type { ProcessExample } from "~/components/election-process/content";
import { BallotText as Text } from "~/components/ballot-evidence/BallotText";
import { processExamples } from "~/components/election-process/content";
import { Icon, NavHeader } from "~/components/ui";
import { accentAlpha } from "~/design/accent";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { colors, digest, DigestPalette as P, sf, sp } from "~/styles";

export default function ElectionProcessScreen() {
  const { t: tx } = useAppTranslation();

  const router = useRouter();
  const { fontScale } = useWindowDimensions();
  const scroll = useRef<ScrollView>(null);
  const [example, setExample] = useState<ProcessExample>("president");
  const [expanded, setExpanded] = useState(false);
  const [participation, setParticipation] = useState(false);
  const [sources, setSources] = useState(false);
  const [processDetail, setProcessDetail] = useState(false);
  const item = processExamples[example];
  return (
    <View style={s.screen}>
      <NavHeader
        title={tx("How elections work")}
        onBack={() => router.back()}
      />
      <ScrollView ref={scroll} contentContainerStyle={s.content}>
        <View
          accessibilityRole="tablist"
          style={[s.examples, fontScale > 1.3 && { flexDirection: "column" }]}
        >
          {(Object.keys(processExamples) as ProcessExample[]).map((id) => (
            <Pressable
              key={id}
              accessibilityRole="tab"
              aria-selected={example === id}
              style={[
                s.example,
                fontScale > 1.3 && { flex: 0 },
                example === id && s.selectedExample,
              ]}
              onPress={() => {
                setExample(id);
                setExpanded(false);
                setParticipation(false);
                setSources(false);
                setProcessDetail(false);
                scroll.current?.scrollTo({ y: 0, animated: false });
              }}
            >
              <Text
                style={[
                  s.exampleText,
                  example !== id && { color: digest.quiet },
                ]}
              >
                {tx(processExamples[id].label)}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={s.intro}>
          <Text style={s.caption}>
            {tx("{value1} educational example · no live updates", {
              value1: String(item.year),
            })}
          </Text>
          <Text accessibilityRole="header" style={s.title}>
            {tx(item.title)}
          </Text>
          <Text style={s.body}>{tx(item.choosing)}</Text>
        </View>
        <View style={[s.card, s.path]}>
          {item.steps.map(([title], index) => {
            const optional = example === "texas" && index === 1;
            const last = index === item.steps.length - 1;
            return (
              <View key={`${example}-${title}`} style={s.stageRow}>
                <View
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  aria-hidden
                  style={s.rail}
                >
                  {optional ? (
                    <>
                      <View style={s.bypass} />
                      <View style={s.branch} />
                    </>
                  ) : (
                    <>
                      <View style={s.marker}>
                        <Icon
                          name={last ? "vote" : index === 0 ? "user" : "users"}
                          size={24}
                          color={digest.spark}
                        />
                      </View>
                      {!last && <View style={s.connector} />}
                    </>
                  )}
                </View>
                <View style={[s.stageCopy, optional && s.optionalCopy]}>
                  <Text style={s.stageLabel}>
                    {optional
                      ? tx("ONLY IF NEEDED")
                      : item.stageActors[index]
                        ? tx(item.stageActors[index])
                        : ""}
                  </Text>
                  <Text
                    accessibilityRole="header"
                    accessibilityLabel={
                      optional ? tx("Runoff, only if needed") : tx(title)
                    }
                    style={s.heading}
                  >
                    {optional ? tx("Runoff") : tx(title)}
                  </Text>
                  <Text style={s.body}>
                    {item.stageSummaries[index]
                      ? tx(item.stageSummaries[index])
                      : ""}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
        <Disclosure
          label={tx("How each stage works")}
          expanded={processDetail}
          onPress={() => setProcessDetail(!processDetail)}
        />
        {processDetail && (
          <View style={s.card}>
            {item.steps.map(([title, body]) => (
              <View key={title} style={s.step}>
                <Text accessibilityRole="header" style={s.heading}>
                  {tx(title)}
                </Text>
                <Text style={s.body}>{tx(body)}</Text>
              </View>
            ))}
          </View>
        )}
        <OfficialLink
          primary
          label={tx("Election dates: find my election office")}
          url="https://www.usa.gov/state-election-office"
        />
        <View style={s.details}>
          <Disclosure
            label={tx("Can I participate?")}
            expanded={participation}
            onPress={() => setParticipation(!participation)}
          />
          {participation && (
            <View style={s.card}>
              <Text style={s.body}>{tx(item.participation)}</Text>
              <Text style={s.caption}>
                {tx(
                  "Billion does not know your registration, party affiliation or eligibility.",
                )}
              </Text>
              <OfficialLink
                primary
                label={tx(item.action[0])}
                url={item.action[1]}
              />
            </View>
          )}
          <Disclosure
            label={
              example === "president"
                ? tx("Election exceptions and candidate status")
                : tx("Exceptions and special elections")
            }
            expanded={expanded}
            onPress={() => setExpanded(!expanded)}
          />
          {expanded && <Text style={s.body}>{tx(item.deeper)}</Text>}
          <Disclosure
            label={tx("Sources and review status")}
            expanded={sources}
            onPress={() => setSources(!sources)}
          />
          {sources && (
            <View style={s.card}>
              <Text style={s.caption}>
                {tx(
                  "Billion’s hand-authored summaries of official sources. Sources consulted October 2, 2026; editorial review pending. These examples do not verify a candidate, schedule or your eligibility.",
                )}
              </Text>
              {item.sources.map(([label, url]) => (
                <OfficialLink key={url} label={label} url={url} />
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
function OfficialLink({
  label,
  url,
  primary = false,
}: {
  label: string;
  url: string;
  primary?: boolean;
}) {
  const { t: tx } = useAppTranslation();

  const [failed, setFailed] = useState(false);
  return (
    <View>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={label}
        style={[s.sourceLink, primary && s.primarySource]}
        onPress={() => {
          void Linking.openURL(url).then(
            () => setFailed(false),
            () => setFailed(true),
          );
        }}
      >
        <Text style={[s.link, { flex: 1 }, primary && { color: colors.white }]}>
          {label}
        </Text>
        <Icon
          name="external"
          size={16}
          color={primary ? colors.bill : colors.textSecondary}
        />
      </Pressable>
      {failed && (
        <Text accessibilityRole="alert" style={s.caption}>
          {tx("Could not open the link. Tap to retry.")}
        </Text>
      )}
    </View>
  );
}
function Disclosure({
  label,
  expanded,
  onPress,
}: {
  label: string;
  expanded: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      onPress={onPress}
      style={s.disclosure}
    >
      <Text style={[s.link, { flex: 1 }]}>{label}</Text>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        aria-hidden
      >
        <Icon
          name={expanded ? "chevD" : "chevR"}
          size={18}
          color={P.inkOnNight}
        />
      </View>
    </Pressable>
  );
}
const s = StyleSheet.create({
  examples: {
    flexDirection: "row",
    gap: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255,255,255,0.16)",
  },
  example: {
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
    borderBottomWidth: 3,
    borderBottomColor: "transparent",
  },
  selectedExample: {
    borderBottomColor: digest.spark,
  },
  exampleText: {
    ...sf.bold,
    fontSize: 16,
    color: colors.white,
    textAlign: "center",
    flexShrink: 1,
  },
  sourceLink: {
    minHeight: 44,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.16)",
  },
  primarySource: {
    borderBottomWidth: 2,
    borderBottomColor: digest.spark,
  },
  screen: { flex: 1, backgroundColor: P.canvas },
  content: { padding: sp[5], gap: sp[4], paddingBottom: sp[12] },
  intro: { gap: sp[2] },
  title: { ...sf.heavy, fontSize: 24, color: P.inkOnNight },
  heading: {
    ...sf.bold,
    fontSize: 17,
    color: P.inkOnNight,
  },
  body: {
    ...sf.regular,
    fontSize: 15,
    lineHeight: 23,
    color: P.inkOnNight,
  },
  caption: {
    ...sf.regular,
    fontSize: 12.5,
    lineHeight: 18,
    color: "rgba(255,255,255,0.70)",
  },
  card: {
    paddingVertical: sp[4],
    gap: sp[3],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.16)",
  },
  details: { gap: sp[1] },
  stageRow: { flexDirection: "row", gap: sp[3] },
  path: { gap: 0 },
  optionalCopy: {
    marginLeft: sp[3],
    borderWidth: StyleSheet.hairlineWidth,
    borderStyle: "dashed",
    borderColor: digest.spark,
    borderRadius: 10,
    padding: sp[3],
    marginBottom: sp[3],
  },
  bypass: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: digest.spark,
  },
  branch: {
    position: "absolute",
    top: 16,
    left: 16,
    width: 40,
    height: 1,
    backgroundColor: digest.spark,
  },
  rail: { width: 32, alignItems: "center" },
  marker: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },

  connector: {
    flex: 1,
    width: 2,
    minHeight: 20,
    borderRadius: 1,
    backgroundColor: accentAlpha(0.45),
    marginTop: sp[2],
  },

  stageCopy: { flex: 1, gap: sp[1], paddingBottom: sp[3] },
  stageLabel: {
    ...sf.semibold,
    fontSize: 10.5,
    color: "rgba(255,255,255,0.70)",
    letterSpacing: 0.8,
  },
  step: { gap: sp[2] },
  disclosure: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: sp[3],
    paddingVertical: sp[2],
  },
  link: { ...sf.semibold, fontSize: 13.5, color: P.inkOnNight },
});
