import type { ReactNode } from "react";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { SymbolView } from "expo-symbols";

import type { CandidateTopic } from "./CandidateArt";
import { SourceLink } from "~/components/ballot-evidence/BallotEvidence";
import { BallotText as Text } from "~/components/ballot-evidence/BallotText";
import { PaperPrint } from "~/components/viz/RowParts";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import { CandidateArt } from "./CandidateArt";
import { DrawnSheet } from "./DrawnSheet";
import { financeResearchSource } from "./finance-source";

const NUMBERS = ["1.circle.fill", "2.circle.fill", "3.circle.fill"] as const;

/**
 * One question about a candidate: a picture to tap, opening the answer in a
 * sheet. A picture with nothing behind it yet is dimmed and says so.
 */
export function CandidateQuestion({
  question,
  topic,
  available,
  children,
}: {
  question: string;
  topic: CandidateTopic;
  /** Whether sourced material about this person exists here. */
  available: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { t } = useAppTranslation();
  const missing = t("Not in Billion yet");
  return (
    <View style={s.tile}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={available ? question : `${question} ${missing}`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [s.press, pressed && { opacity: 0.7 }]}
      >
        <PaperPrint
          seed={`question-${topic}`}
          style={[s.print, !available && s.faded]}
        >
          <CandidateArt topic={topic} />
        </PaperPrint>
        <Text style={s.question}>{question}</Text>
        {available ? null : <Text style={s.missing}>{missing}</Text>}
      </Pressable>
      <DrawnSheet
        visible={open}
        title={question}
        onClose={() => setOpen(false)}
      >
        {children}
      </DrawnSheet>
    </View>
  );
}

/** Questions to ask, each marked with Apple's numbered disc. */
function Questions({
  title,
  questions,
}: {
  title: string;
  questions: string[];
}) {
  return (
    <View style={s.research}>
      <Text style={s.label}>{title}</Text>
      {questions.map((question, index) => (
        <View key={question} style={s.ask}>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <SymbolView
              name={NUMBERS[index] ?? "circle.fill"}
              size={30}
              tintColor={P.spark}
              resizeMode="scaleAspectFit"
              fallback={<Text style={s.label}>{index + 1}.</Text>}
            />
          </View>
          <Text style={[s.body, { flex: 1 }]}>{question}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Candidate-authored statements stay at the official source. This chapter
 * points readers there and gives scanable questions — it does not reprint the
 * statement or invent priority bullets from it.
 */
export function CandidateStatementChapter({
  attribution,
  sourceLabel,
  sourceUrl,
}: {
  attribution: string;
  sourceLabel?: string;
  sourceUrl?: string;
}) {
  const { t: tx } = useAppTranslation();

  return (
    <View style={s.content}>
      <Text style={s.note}>{attribution}</Text>
      {sourceUrl && sourceLabel ? (
        <SourceLink label={sourceLabel} url={sourceUrl} prominence="primary" />
      ) : (
        <Text style={s.note}>{tx("Statement source link unavailable")}</Text>
      )}
      <Questions
        title={tx("Questions to take to the statement")}
        questions={[
          tx("What specific change do they say they want?"),
          tx("Do they name a timeline, a cost, or who else must agree?"),
          tx(
            "Which claims have no linked document or outside record behind them?",
          ),
        ]}
      />
    </View>
  );
}

/** Official filing portals are research resources, not candidate findings. */
export function CandidateMoneyChapter({
  state,
  office,
}: {
  state?: string;
  office?: string;
}) {
  const { t: tx } = useAppTranslation();

  const resource = financeResearchSource(state, office);
  return (
    <View style={s.content}>
      <Text style={s.note}>
        {tx(
          "Donor records are not connected here yet. That does not mean this candidate has raised no money.",
        )}
      </Text>
      <SourceLink
        label={resource.label}
        url={resource.url}
        prominence="primary"
      />
      <Questions
        title={tx("Questions to take to the filings")}
        questions={[
          tx(
            "Which individuals, committees, or organizations are listed as contributors?",
          ),
          tx("What reporting period do the amounts cover?"),
          tx(
            "Are other groups reporting spending for or against the candidate?",
          ),
        ]}
      />
      <Text style={s.note}>
        {tx("A donation does not show how someone will vote.")}
      </Text>
    </View>
  );
}

/** Discrete follow-up prompts — one line each, never a paragraph dump. */
export function CandidateResearchPrompt({
  questions,
}: {
  questions: string[];
}) {
  const { t: tx } = useAppTranslation();

  return <Questions title={tx("Keep exploring")} questions={questions} />;
}

const s = StyleSheet.create({
  tile: { width: "47%" },
  press: { alignItems: "center", gap: 10 },
  print: {
    alignSelf: "stretch",
    width: "100%",
    height: 150,
    marginLeft: 0,
  },
  faded: { opacity: 0.55 },
  question: {
    ...sf.heavy,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -0.4,
    textAlign: "center",
    color: P.inkOnNight,
  },
  missing: {
    ...sf.semibold,
    fontSize: 15,
    textAlign: "center",
    color: P.quiet,
  },
  content: { gap: 18 },
  research: { gap: 18, paddingTop: 10 },
  ask: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  label: { ...sf.bold, fontSize: 20, lineHeight: 25, color: P.spark },
  body: {
    ...sf.regular,
    fontSize: 19,
    lineHeight: 27,
    color: P.inkOnNight,
  },
  note: {
    ...sf.regular,
    fontSize: 17,
    lineHeight: 25,
    color: "#CFCFCF",
  },
});
