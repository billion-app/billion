/**
 * Writing into the map. There is no free-standing comment: every claim names
 * what it joins and what it does there, and the target stays in view. Claims
 * already written are offered first, so an idea is argued once.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useMutation, useQuery } from "@tanstack/react-query";

import type { DebateMascot } from "@acme/validators/debate";
import {
  DEBATE_CLAIM_MAX,
  DebateAttachmentSchema,
} from "@acme/validators/debate";

import type { DebateMap } from "~/hooks/useDebate";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { debateErrorKey, refreshDebate } from "~/hooks/useDebate";
import { useDebounced } from "~/hooks/useDebounce";
import { sf } from "~/styles";
import { trpc } from "~/utils/api";
import { similarClaims } from "~/utils/debate-map";
import {
  AttachmentFields,
  EMPTY_EXTRA,
  toAttachment,
} from "./AttachmentFields";
import { claimName } from "./ClaimPost";
import { Choice, D, Face, Field, Glyph, Sheet, TextButton } from "./parts";
import { citationInput, emptyCitation, QuoteFields } from "./QuoteFields";

export interface Draft {
  /** An assumption is a challenge that names what the claim takes for granted. */
  mode: "reason" | "challenge" | "support" | "assumption" | "condition";
  /** `null` argues an answer to the question. */
  toId: string | null;
  side?: "yes" | "no";
  /** An open question from the brief that this claim sets out to answer. */
  prompt?: string;
}

const TITLES = {
  reason: "debate.newReason",
  challenge: "debate.newChallenge",
  support: "debate.newBacking",
  condition: "debate.reply.condition",
  assumption: "debate.reply.assumption",
} as const;

const PLACEHOLDERS = {
  reason: "debate.placeholder.reason",
  challenge: "debate.placeholder.challenge",
  support: "debate.placeholder.backing",
  condition: "debate.placeholder.condition",
  assumption: "debate.placeholder.assumption",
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
  const [aim, setAim] = useState<"truth" | "step" | "source">("truth");
  const [quoting, setQuoting] = useState(false);
  const [citation, setCitation] = useState(emptyCitation(map.bill.hasText));
  const [believing, setBelieving] = useState(false);
  const [belief, setBelief] = useState("");
  const [beliefId, setBeliefId] = useState<string | null>(null);
  const [extra, setExtra] = useState(EMPTY_EXTRA);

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
  const busy = add.isPending || reuse.isPending;
  const error = add.error ?? reuse.error;

  const relation =
    draft.mode === "reason"
      ? side
      : draft.mode === "support"
        ? ("supports" as const)
        : draft.mode === "condition"
          ? ("condition" as const)
          : ("challenges" as const);
  const placement = relation
    ? {
        billId: map.bill.id,
        toId: draft.toId,
        relation,
        aim:
          draft.mode === "assumption"
            ? ("assumes" as const)
            : draft.mode === "challenge"
              ? aim
              : undefined,
      }
    : null;
  const length = Array.from(body.trim()).length;
  // A chart or poll that has been started has to be finished or removed.
  const attached = DebateAttachmentSchema.safeParse(toAttachment(extra));
  const ready =
    !!placement &&
    length > 0 &&
    length <= DEBATE_CLAIM_MAX &&
    (!extra.kind || attached.success) &&
    !busy;

  const post = () => {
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
              size={34}
            />
            <View style={s.thread} />
          </View>
          <View style={s.column}>
            <Text style={s.name}>{claimName(target, t)}</Text>
            <Text style={s.targetWords}>{target.body}</Text>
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
          <Field
            autoFocus
            multiline
            value={body}
            onChangeText={setBody}
            placeholder={t(PLACEHOLDERS[draft.mode])}
            style={s.input}
            accessibilityLabel={t(PLACEHOLDERS[draft.mode])}
            testID="debate-body"
          />
          {length > DEBATE_CLAIM_MAX - 80 ? (
            <Text
              style={[s.count, length > DEBATE_CLAIM_MAX && { color: D.open }]}
            >
              {DEBATE_CLAIM_MAX - length}
            </Text>
          ) : null}
          <View style={s.icons}>
            <Pressable
              style={s.icon}
              onPress={() => setQuoting((value) => !value)}
              accessibilityRole="button"
              accessibilityLabel={t("debate.addQuote")}
              accessibilityState={{ expanded: quoting }}
              testID="debate-add-quote"
            >
              <Glyph name="quote" size={18} color={quoting ? D.text : D.soft} />
            </Pressable>
            {(["chart", "poll"] as const).map((kind) => (
              <Pressable
                key={kind}
                style={s.icon}
                onPress={() =>
                  setExtra((value) => ({
                    ...value,
                    kind: value.kind === kind ? null : kind,
                  }))
                }
                accessibilityRole="button"
                accessibilityLabel={t(
                  kind === "chart" ? "debate.addChart" : "debate.addPoll",
                )}
                accessibilityState={{ expanded: extra.kind === kind }}
                testID={`debate-add-${kind}`}
              >
                <Glyph
                  name={kind}
                  size={20}
                  color={extra.kind === kind ? D.text : D.soft}
                />
              </Pressable>
            ))}
            {/* Worded, because no symbol says "this takes something for granted". */}
            {draft.mode === "assumption" ? null : (
              <Pressable
                style={[s.assumes, believing && s.assumesOn]}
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
                  style={[s.assumesText, believing && { color: D.text }]}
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

          {draft.mode === "challenge" ? (
            <View style={s.block}>
              <Text style={s.label}>{t("debate.pickAim")}</Text>
              <View style={s.choices}>
                {(["truth", "step", "source"] as const)
                  .filter(
                    (value) =>
                      value !== "source" ||
                      !!(target?.quote ?? target?.sourceUrl),
                  )
                  .map((value) => (
                    <Choice
                      key={value}
                      small
                      label={t(`debate.aim.${value}`)}
                      selected={aim === value}
                      onPress={() => setAim(value)}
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

      {already.length && placement ? (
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
    minHeight: 44,
    paddingTop: 3,
    textAlignVertical: "top",
  },
  count: { ...sf.medium, fontSize: 13, color: D.soft, textAlign: "right" },
  icons: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    marginLeft: -10,
  },
  assumes: {
    height: 32,
    justifyContent: "center",
    paddingHorizontal: 12,
    marginLeft: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: D.line,
  },
  assumesOn: { borderColor: D.text },
  assumesText: { ...sf.medium, fontSize: 13, color: D.soft },
  icon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  block: { paddingTop: 16, gap: 10 },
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
    color: D.open,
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
