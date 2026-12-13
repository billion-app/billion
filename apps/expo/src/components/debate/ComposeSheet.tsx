/**
 * Writing into the map. There is no free-standing comment: every claim names
 * what it joins and what it does there, and the target stays in view. Claims
 * already written are offered first, so an idea is argued once.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useMutation, useQuery } from "@tanstack/react-query";

import type {
  DebateAim,
  DebateMascot,
  DebateSuggestion,
} from "@acme/validators/debate";
import {
  DEBATE_AIMS,
  DEBATE_CLAIM_MAX,
  DEBATE_NOTE_MAX,
  DebateAttachmentSchema,
  debateSuggestion,
} from "@acme/validators/debate";

import type { DebateSymbol } from "./parts";
import type { DebateMap } from "~/hooks/useDebate";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { debateErrorKey, refreshDebate } from "~/hooks/useDebate";
import { useDebounced } from "~/hooks/useDebounce";
import { sf } from "~/styles";
import { trpc } from "~/utils/api";
import { draftReady, similarClaims } from "~/utils/debate-map";
import { wholeQuote } from "~/utils/quote-words";
import {
  AttachmentFields,
  EMPTY_EXTRA,
  toAttachment,
} from "./AttachmentFields";
import { claimName } from "./ClaimPost";
import { Choice, D, Face, Field, Glyph, Sheet, TextButton } from "./parts";
import { citationInput, emptyCitation, QuoteFields } from "./QuoteFields";
import { QuoteSelector } from "./QuoteSelector";

export interface Draft {
  /** A request for proof is written here too: it quotes words like a reply. */
  mode: "reason" | "challenge" | "support" | "condition" | "proof";
  /** `null` argues an answer to the question. */
  toId: string | null;
  side?: "yes" | "no";
  /** An open question from the brief that this claim sets out to answer. */
  prompt?: string;
}

/** One of the composer's extras: a quiet symbol with its name beside it. */
function Tool({
  glyph,
  label,
  hint,
  on,
  onPress,
  testID,
}: {
  glyph: DebateSymbol;
  label: string;
  /** The full action, for a screen reader. */
  hint: string;
  on: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      style={s.tool}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={hint}
      accessibilityState={{ expanded: on }}
      testID={testID}
    >
      <Glyph name={glyph} size={16} color={on ? D.text : D.soft} />
      <Text
        style={[s.toolText, on && { color: D.text }]}
        maxFontSizeMultiplier={1.2}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const TITLES = {
  reason: "debate.newReason",
  challenge: "debate.newChallenge",
  support: "debate.newBacking",
  condition: "debate.reply.condition",
  proof: "debate.reply.proof",
} as const;

/** What each draft is, for a suggestion about its form. */
const KINDS = {
  reason: "reason",
  challenge: "challenged",
  support: "backed_up",
  condition: "condition",
  proof: "proof",
} as const;

const PLACEHOLDERS = {
  reason: "debate.placeholder.reason",
  challenge: "debate.placeholder.challenge",
  support: "debate.placeholder.backing",
  condition: "debate.placeholder.condition",
  proof: "debate.placeholder.proof",
} as const;

export function ComposeSheet({
  map,
  draft,
  myName,
  myMascot,
  onClose,
}: {
  map: DebateMap;
  draft: Draft;
  myName: string;
  myMascot?: DebateMascot | null;
  onClose: () => void;
}) {
  const { t } = useAppTranslation();
  const target = map.claims.find((claim) => claim.id === draft.toId);
  const [body, setBody] = useState("");
  const [side, setSide] = useState(draft.side);
  // Nothing is picked for the writer: a challenge says what it disputes.
  const [aim, setAim] = useState<DebateAim | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [citation, setCitation] = useState(emptyCitation(map.bill.hasText));
  const [believing, setBelieving] = useState(false);
  const [belief, setBelief] = useState("");
  const [beliefId, setBeliefId] = useState<string | null>(null);
  const [extra, setExtra] = useState(EMPTY_EXTRA);
  const [range, setRange] = useState(wholeQuote(target?.body ?? ""));
  const [dismissed, setDismissed] = useState<DebateSuggestion | null>(null);
  const targetQuote = target?.body.slice(range.start, range.end);
  const asking = draft.mode === "proof";

  const beliefQuery = useDebounced(belief.trim(), 300);
  const beliefs = useQuery({
    ...trpc.debate.beliefs.queryOptions({ query: beliefQuery.slice(0, 80) }),
    enabled: believing && !beliefId,
  });

  const done = {
    onSuccess: () => {
      void refreshDebate();
      onClose();
    },
  };
  const add = useMutation(trpc.debate.add.mutationOptions(done));
  const reuse = useMutation(trpc.debate.reuse.mutationOptions(done));
  const ask = useMutation(trpc.debate.askProof.mutationOptions(done));
  const busy = add.isPending || reuse.isPending || ask.isPending;
  const error = add.error ?? reuse.error ?? ask.error;

  const relation =
    draft.mode === "reason"
      ? side
      : draft.mode === "support"
        ? ("supports" as const)
        : draft.mode === "condition"
          ? ("condition" as const)
          : draft.mode === "challenge"
            ? ("challenges" as const)
            : undefined;
  const placement = relation
    ? {
        billId: map.bill.id,
        toId: draft.toId,
        relation,
        aim: draft.mode === "challenge" ? (aim ?? undefined) : undefined,
        targetQuote,
      }
    : null;
  const suggested = debateSuggestion({
    text: body,
    kind: KINDS[draft.mode],
    targetName: target?.author?.name,
  });
  const suggestion = suggested === dismissed ? null : suggested;
  // Naming what a claim takes for granted is one kind of challenge.
  const naming = draft.mode === "challenge" && aim === "assumes";
  const placeholder = t(
    naming ? "debate.placeholder.assumption" : PLACEHOLDERS[draft.mode],
  );
  const length = Array.from(body.trim()).length;
  // A chart or poll that has been started has to be finished or removed.
  const attached = DebateAttachmentSchema.safeParse(toAttachment(extra));
  const limit = asking ? DEBATE_NOTE_MAX : DEBATE_CLAIM_MAX;
  const ready =
    !busy &&
    draftReady({
      mode: draft.mode,
      length,
      limit,
      side,
      aim,
      quoted: !!targetQuote,
      attachmentReady: !extra.kind || attached.success,
    });

  const post = () => {
    if (asking && target && targetQuote)
      return ask.mutate({
        asked: true,
        claimId: target.id,
        billId: map.bill.id,
        quote: targetQuote,
        note: body,
      });
    if (!placement) return;
    add.mutate({
      ...placement,
      body,
      attachment: extra.kind ? attached.data : undefined,
      // A link can stand alone, or say where the quoted words are from.
      ...(quoting ? citationInput(citation, map.bill.hasText) : {}),
      restsOn: beliefId
        ? { claimId: beliefId }
        : believing && belief.trim()
          ? { body: belief }
          : undefined,
    });
  };

  const already = similarClaims(
    body,
    map.claims.filter(
      (claim) =>
        claim.id !== draft.toId &&
        claim.body &&
        claim.status !== "given_up" &&
        !map.links.some(
          (link) => link.fromId === claim.id && link.toId === draft.toId,
        ),
    ),
  );

  return (
    <Sheet
      title={t(TITLES[draft.mode])}
      onClose={onClose}
      action={
        <TextButton
          label={busy ? t("debate.posting") : t("debate.post")}
          onPress={post}
          disabled={!ready}
          testID="debate-post"
        />
      }
    >
      {target ? (
        <View style={s.row}>
          <View style={s.rail}>
            <Face
              name={target.author?.name ?? null}
              mascot={target.author?.mascot}
              billion={target.byBillion}
              official={!!target.official}
              size={34}
            />
            <View style={s.thread} />
          </View>
          <View style={s.column}>
            <Text style={s.name}>{claimName(target, t)}</Text>
            {/* The words being answered sit between the handles. */}
            <View style={s.quoteCard}>
              <QuoteSelector
                text={target.body}
                range={range}
                onChange={setRange}
              />
            </View>
            <Text style={s.note}>{t("debate.quote.pick")}</Text>
          </View>
        </View>
      ) : null}
      {draft.prompt ? <Text style={s.prompt}>{draft.prompt}</Text> : null}

      <View style={s.row}>
        <View style={s.rail}>
          <Face name={myName} mascot={myMascot} size={34} />
        </View>
        <View style={s.column}>
          <Text style={s.name}>{myName}</Text>
          {/* Asked before the words, so the words answer it. */}
          {draft.mode === "challenge" ? (
            <View style={s.aims}>
              <Text style={s.label}>{t("debate.pickAim")}</Text>
              <View style={s.choices}>
                {DEBATE_AIMS.filter(
                  (value) =>
                    value !== "source" ||
                    !!(target?.quote ?? target?.sourceUrl),
                ).map((value) => (
                  <Choice
                    key={value}
                    small
                    label={t(`debate.aim.${value}`)}
                    selected={aim === value}
                    onPress={() => setAim(value)}
                    testID={`debate-aim-${value}`}
                  />
                ))}
              </View>
            </View>
          ) : null}
          {suggestion ? (
            <View style={s.suggest} testID="debate-suggestion">
              <Face name={null} billion size={20} />
              <Text style={s.suggestText}>
                <Text style={s.suggestLead}>{t("debate.suggest.lead")} </Text>
                {suggestion === "person" && target?.author
                  ? t("debate.suggest.personNamed", {
                      name: target.author.name,
                    })
                  : t(`debate.suggest.${suggestion}`)}
              </Text>
              <Pressable
                onPress={() => setDismissed(suggestion)}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={t("debate.suggest.dismiss")}
                testID="debate-suggestion-dismiss"
              >
                <Glyph name="close" size={14} color={D.soft} />
              </Pressable>
            </View>
          ) : null}
          <Field
            autoFocus
            multiline
            value={body}
            onChangeText={setBody}
            placeholder={placeholder}
            style={s.input}
            accessibilityLabel={placeholder}
            testID="debate-body"
          />
          {length > limit - 80 ? (
            <Text style={[s.count, length > limit && { color: D.error }]}>
              {limit - length}
            </Text>
          ) : null}
          <View style={[s.icons, asking && { display: "none" }]}>
            {/* Each tool is named in words; the symbols alone were a guess. */}
            <Tool
              glyph="quote"
              label={t("debate.tool.quote")}
              hint={t("debate.addQuote")}
              on={quoting}
              onPress={() => setQuoting((value) => !value)}
              testID="debate-add-quote"
            />
            {(["chart", "poll"] as const).map((kind) => (
              <Tool
                key={kind}
                glyph={kind}
                label={t(`debate.tool.${kind}`)}
                hint={t(
                  kind === "chart" ? "debate.addChart" : "debate.addPoll",
                )}
                on={extra.kind === kind}
                onPress={() =>
                  setExtra((value) => ({
                    ...value,
                    kind: value.kind === kind ? null : kind,
                  }))
                }
                testID={`debate-add-${kind}`}
              />
            ))}
            {/* A challenge names what its target assumes with the choice
                above, so only a writer's own claim offers this. */}
            {draft.mode === "challenge" ? null : (
              <Pressable
                style={s.tool}
                onPress={() => {
                  setBelieving((value) => !value);
                  setBeliefId(null);
                  setBelief("");
                }}
                accessibilityRole="button"
                accessibilityState={{ expanded: believing }}
                testID="debate-add-belief"
              >
                <Text
                  style={[s.toolText, believing && { color: D.text }]}
                  maxFontSizeMultiplier={1.2}
                >
                  {t("debate.addBelief")}
                </Text>
              </Pressable>
            )}
          </View>

          {draft.mode === "reason" ? (
            <View style={s.block}>
              <Text style={s.label}>{t("debate.pickSide")}</Text>
              <View style={s.choices}>
                {(["yes", "no"] as const).map((value) => (
                  <Choice
                    key={value}
                    small
                    label={t(`debate.${value}`)}
                    selected={side === value}
                    color={value === "yes" ? D.yes : D.no}
                    onPress={() => setSide(value)}
                    testID={`debate-side-${value}`}
                  />
                ))}
              </View>
            </View>
          ) : null}

          <AttachmentFields value={extra} onChange={setExtra} />

          {quoting ? (
            <QuoteFields
              billId={map.bill.id}
              hasText={map.bill.hasText}
              value={citation}
              onChange={setCitation}
            />
          ) : null}

          {believing ? (
            <View style={s.block}>
              <Text style={s.label}>{t("debate.addBelief")}</Text>
              <Field
                multiline
                value={belief}
                onChangeText={(value) => {
                  setBelief(value);
                  setBeliefId(null);
                }}
                maxLength={DEBATE_CLAIM_MAX}
                placeholder={t("debate.beliefPlaceholder")}
                style={[s.field, beliefId && { borderColor: D.text }]}
                accessibilityLabel={t("debate.beliefPlaceholder")}
                testID="debate-belief"
              />
              {beliefId
                ? null
                : beliefs.data?.slice(0, 4).map((item) => (
                    <Pressable
                      key={item.id}
                      style={s.suggestion}
                      onPress={() => {
                        setBelief(item.body);
                        setBeliefId(item.id);
                      }}
                      accessibilityRole="button"
                    >
                      <Text style={[s.targetWords, { flex: 1 }]}>
                        {item.body}
                      </Text>
                      <Text style={s.note}>
                        {t("debate.beliefUses", { count: item.bills })}
                      </Text>
                    </Pressable>
                  ))}
            </View>
          ) : null}
        </View>
      </View>

      {already.length && placement && !asking ? (
        <View style={s.suggestions}>
          <Text style={s.label}>{t("debate.alreadySaid")}</Text>
          {already.map((claim) => (
            <View key={claim.id} style={s.suggestion}>
              <Text style={[s.targetWords, { flex: 1 }]}>{claim.body}</Text>
              <TextButton
                label={t("debate.useThis")}
                disabled={busy}
                onPress={() =>
                  reuse.mutate({ ...placement, claimId: claim.id })
                }
              />
            </View>
          ))}
        </View>
      ) : null}

      {error ? (
        <Text style={s.error} accessibilityRole="alert">
          {t(debateErrorKey(error))}
        </Text>
      ) : null}
      <Text style={s.rule}>{t("debate.rule")}</Text>
    </Sheet>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: D.page,
    paddingTop: 14,
  },
  rail: { width: 34, alignItems: "center" },
  thread: {
    flex: 1,
    width: 1.5,
    backgroundColor: D.line,
    marginTop: 8,
    marginBottom: -8,
  },
  column: { flex: 1 },
  name: { ...sf.semibold, fontSize: 15, color: D.text },
  targetWords: {
    ...sf.medium,
    fontSize: 15,
    lineHeight: 21,
    color: D.text,
    marginTop: 2,
  },
  quoteCard: {
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: D.field,
  },
  // No card: the quoted words above sit in one, and this is Billion talking.
  suggest: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: 10,
  },
  suggestText: {
    ...sf.medium,
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: D.text,
  },
  suggestLead: { ...sf.semibold, color: D.soft },
  prompt: {
    ...sf.semibold,
    fontSize: 17,
    lineHeight: 23,
    color: D.text,
    paddingHorizontal: D.page,
    paddingTop: 18,
  },
  input: {
    ...sf.medium,
    fontSize: 15,
    lineHeight: 21,
    color: D.text,
    minHeight: 76,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: D.edge,
    textAlignVertical: "top",
  },
  count: { ...sf.medium, fontSize: 13, color: D.soft, textAlign: "right" },
  icons: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 18,
    marginTop: 4,
  },
  tool: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 36,
  },
  toolText: { ...sf.medium, fontSize: 13, color: D.soft },
  block: { paddingTop: 16, gap: 10 },
  aims: { paddingTop: 8, paddingBottom: 4, gap: 8 },
  label: { ...sf.medium, fontSize: 13, color: D.soft },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  suggestions: { paddingHorizontal: D.page, paddingTop: 24 },
  suggestion: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  field: {
    ...sf.medium,
    fontSize: 15,
    lineHeight: 20,
    color: D.text,
    borderWidth: 1,
    borderColor: D.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    minHeight: 46,
  },
  note: { ...sf.medium, fontSize: 13, color: D.soft },
  error: {
    ...sf.semibold,
    fontSize: 15,
    color: D.error,
    paddingHorizontal: D.page,
    paddingTop: 20,
  },
  rule: {
    ...sf.medium,
    fontSize: 13,
    color: D.soft,
    paddingHorizontal: D.page,
    paddingTop: 28,
  },
});
