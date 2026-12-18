/**
 * The reader's own page: where two of their positions pull apart, the beliefs
 * they hold across bills, their record, and their account. Only the reader sees
 * it.
 */
import type { Href } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";

import type { DebateMascot } from "@acme/validators/debate";
import { DEBATE_CLAIM_MAX, DEBATE_NAME_MAX } from "@acme/validators/debate";

import type { RouterOutputs } from "~/utils/api";
import { RecordRows } from "~/components/debate/ClaimSheets";
import { DEBATE_BAR_CLEARANCE, DebateBar } from "~/components/debate/DebateBar";
import { JoinSheet } from "~/components/debate/JoinSheet";
import { mascotFor } from "~/components/debate/Mascot";
import { MascotPicker } from "~/components/debate/MascotPicker";
import {
  Choice,
  D,
  Face,
  Field,
  Glyph,
  Sheet,
  SolidButton,
  TextButton,
} from "~/components/debate/parts";
import { YourTurn } from "~/components/debate/YourTurn";
import { createRouteErrorBoundary } from "~/components/RouteErrorBoundary";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import {
  debateErrorKey,
  refreshDebate,
  useMembership,
} from "~/hooks/useDebate";
import { sf } from "~/styles";
import { queryClient, trpc } from "~/utils/api";
import { authClient } from "~/utils/auth";

export const ErrorBoundary = createRouteErrorBoundary("debate-thinking");

type Thinking = RouterOutputs["debate"]["thinking"];
type Clash = Thinking["clashes"][number];

async function forgetSession() {
  await authClient.signOut();
  queryClient.removeQueries(trpc.debate.me.queryFilter());
  queryClient.removeQueries(trpc.debate.thinking.queryFilter());
  queryClient.removeQueries(trpc.debate.yourTurn.queryFilter());
  queryClient.removeQueries(trpc.debate.blocked.queryFilter());
  await queryClient.invalidateQueries(trpc.auth.pathFilter());
  await refreshDebate();
}

export default function ThinkingScreen() {
  const { t } = useAppTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const membership = useMembership();
  const member = !!membership.name;
  const query = useQuery({
    ...trpc.debate.thinking.queryOptions(),
    enabled: member,
  });
  const blocked = useQuery({
    ...trpc.debate.blocked.queryOptions(),
    enabled: membership.signedIn,
  });
  const moderator = useQuery({
    ...trpc.debate.moderator.queryOptions(),
    enabled: membership.signedIn,
    retry: false,
  });
  const [explaining, setExplaining] = useState<Clash | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [picturing, setPicturing] = useState(false);

  const failed = (error: unknown) => Alert.alert(t(debateErrorKey(error)));
  const plain = { onError: failed, onSuccess: () => void refreshDebate() };
  const hold = useMutation(trpc.debate.hold.mutationOptions(plain));
  const unblock = useMutation(trpc.debate.unblock.mutationOptions(plain));
  const erase = useMutation(
    trpc.debate.deleteAccount.mutationOptions({
      onError: failed,
      onSuccess: async () => {
        await forgetSession();
        router.back();
      },
    }),
  );

  const openBill = (billId: string | null, claim?: string) => {
    if (!billId) return;
    router.push({
      pathname: "/debate",
      params: claim ? { billId, claim } : { billId },
    } as unknown as Href);
  };

  const confirmErase = () =>
    Alert.alert(t("debate.deleteAccount"), t("debate.deleteAccountBody"), [
      { text: t("debate.cancel"), style: "cancel" },
      {
        text: t("debate.deleteAccount"),
        style: "destructive",
        onPress: () => erase.mutate(),
      },
    ]);

  const data = member ? query.data : undefined;

  return (
    <View style={s.screen}>
      <View style={{ height: insets.top }} />
      <ScrollView
        contentContainerStyle={{
          paddingBottom: DEBATE_BAR_CLEARANCE + insets.bottom,
        }}
      >
        {data ? (
          <View style={s.who}>
            <Pressable
              onPress={() => setPicturing(true)}
              accessibilityRole="button"
              accessibilityLabel={t("debate.picture.change")}
              testID="thinking-picture"
            >
              <Face name={data.name} mascot={data.mascot} size={56} />
            </Pressable>
            <Text style={s.name} accessibilityRole="header">
              {data.name}
            </Text>
          </View>
        ) : (
          <Text style={s.pageTitle} accessibilityRole="header">
            {t("debate.thinking")}
          </Text>
        )}
        <YourTurn />
        {!member ? (
          membership.loading ? (
            <ActivityIndicator color={D.soft} style={{ marginTop: 60 }} />
          ) : (
            <View style={s.join}>
              <Text style={s.joinTitle}>{t("debate.join.title")}</Text>
              <Text style={s.soft}>{t("debate.join.body")}</Text>
              <SolidButton
                label={t("debate.join.title")}
                onPress={membership.openJoin}
                testID="thinking-join"
              />
            </View>
          )
        ) : !data ? (
          query.isError ? (
            <View style={s.join}>
              <Text style={s.soft}>{t("debate.loadFailed")}</Text>
              <TextButton
                label={t("debate.retry")}
                onPress={() => void query.refetch()}
              />
            </View>
          ) : (
            <ActivityIndicator color={D.soft} style={{ marginTop: 60 }} />
          )
        ) : (
          <>
            {/* A section with nothing in it is left out, not explained. */}
            {data.clashes.length ? (
              <>
                <Text style={s.section}>{t("debate.clashes")}</Text>
                {data.clashes.map((clash) => (
                  <ClashCard
                    key={clash.key}
                    clash={clash}
                    onDrop={(claimId) => hold.mutate({ claimId, holds: false })}
                    onOpen={openBill}
                    onExplain={() => setExplaining(clash)}
                  />
                ))}
              </>
            ) : null}

            {data.beliefs.length ? (
              <Text style={s.section}>{t("debate.beliefs")}</Text>
            ) : null}
            {data.beliefs.map((belief) => (
              <View key={belief.id} style={s.item}>
                <Glyph name="belief" size={16} />
                <View style={{ flex: 1, gap: 8 }}>
                  <Text style={s.words}>{belief.body}</Text>
                  {belief.bills.map((bill) => (
                    <Pressable
                      key={bill.id}
                      style={s.use}
                      onPress={() => openBill(bill.id, belief.id)}
                      accessibilityRole="button"
                    >
                      <Text style={s.useText} numberOfLines={1}>
                        {bill.billNumber} · {bill.title}
                      </Text>
                      <Glyph name="go" size={12} color={D.soft} />
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}

            {data.answers.length ? (
              <>
                <Text style={s.section}>{t("debate.answers")}</Text>
                {data.answers.map((bill) => (
                  <Pressable
                    key={bill.id}
                    style={s.answer}
                    onPress={() => openBill(bill.id)}
                    accessibilityRole="button"
                  >
                    <Text style={s.answerBill} numberOfLines={2}>
                      {bill.billNumber} · {bill.title}
                    </Text>
                    <Text style={s.answerValue}>
                      {t(`debate.${bill.answer}`)}
                    </Text>
                  </Pressable>
                ))}
              </>
            ) : null}

            <Text style={s.section}>{t("debate.record")}</Text>
            <Text style={[s.soft, s.seen]}>{t("debate.record.public")}</Text>
            <RecordRows record={data.record} />
          </>
        )}

        {membership.signedIn ? (
          <>
            <Text style={s.section}>{t("debate.account")}</Text>
            {blocked.data?.length ? (
              <>
                <Text style={[s.soft, s.pad]}>{t("debate.blocked")}</Text>
                {blocked.data.map((person) => (
                  <View key={person.id} style={s.row}>
                    <Text style={s.rowText}>{person.name}</Text>
                    <TextButton
                      label={t("debate.unblock")}
                      onPress={() => unblock.mutate({ id: person.id })}
                    />
                  </View>
                ))}
              </>
            ) : null}
            {moderator.data?.moderator ? (
              <Pressable
                style={s.row}
                onPress={() => router.push("/debate-reports" as Href)}
                accessibilityRole="button"
                testID="thinking-reports"
              >
                <Text style={s.rowText}>{t("debate.mod.open")}</Text>
                <Glyph name="go" size={14} color={D.soft} />
              </Pressable>
            ) : null}
            {member ? (
              <Pressable
                style={s.row}
                onPress={() => setRenaming(true)}
                accessibilityRole="button"
              >
                <Text style={s.rowText}>{t("debate.editName")}</Text>
                <Glyph name="go" size={14} color={D.soft} />
              </Pressable>
            ) : null}
            {member ? (
              <Pressable
                style={s.row}
                onPress={() => setPicturing(true)}
                accessibilityRole="button"
                testID="thinking-change-picture"
              >
                <Text style={s.rowText}>{t("debate.picture.change")}</Text>
                <Glyph name="go" size={14} color={D.soft} />
              </Pressable>
            ) : null}
            <Pressable
              style={s.row}
              onPress={() => void forgetSession()}
              accessibilityRole="button"
              testID="thinking-sign-out"
            >
              <Text style={s.rowText}>{t("debate.signOut")}</Text>
            </Pressable>
            <Pressable
              style={s.row}
              onPress={confirmErase}
              accessibilityRole="button"
              testID="thinking-delete"
            >
              <Text style={[s.rowText, { color: "#FF453A" }]}>
                {t("debate.deleteAccount")}
              </Text>
            </Pressable>
          </>
        ) : null}
      </ScrollView>
      <DebateBar />

      {explaining ? (
        <ExplainSheet clash={explaining} onClose={() => setExplaining(null)} />
      ) : null}
      {renaming ? (
        <RenameSheet
          current={membership.name ?? ""}
          onClose={() => setRenaming(false)}
        />
      ) : null}
      {picturing && membership.name ? (
        <PictureSheet
          name={membership.name}
          current={membership.mascot}
          onClose={() => setPicturing(false)}
        />
      ) : null}
      {membership.joining ? <JoinSheet onClose={membership.closeJoin} /> : null}
    </View>
  );
}

/** Two positions, joined by a broken line, with the ways to settle them. */
function ClashCard({
  clash,
  onDrop,
  onOpen,
  onExplain,
}: {
  clash: Clash;
  onDrop: (claimId: string) => void;
  onOpen: (billId: string | null, claim?: string) => void;
  onExplain: () => void;
}) {
  const { t } = useAppTranslation();
  const [first, second] =
    clash.kind === "both"
      ? [clash.claim, clash.challenge]
      : [clash.belief, clash.point];
  const answer = (value: "yes" | "no") => t(`debate.${value}`);

  return (
    <View style={s.clash}>
      <View style={s.clashRow}>
        <View style={s.rail}>
          <View style={s.node} />
          <View style={s.broken} />
        </View>
        <Pressable
          style={s.clashText}
          onPress={() => onOpen(first.billId, first.id)}
          accessibilityRole="button"
        >
          <Text style={s.lead}>{t("debate.clash.youHold")}</Text>
          <Text style={s.words}>{first.body}</Text>
        </Pressable>
      </View>
      <View style={s.clashRow}>
        <View style={s.rail}>
          <View style={[s.node, s.nodeOpen]} />
        </View>
        <Pressable
          style={s.clashText}
          onPress={() =>
            onOpen(
              clash.kind === "belief"
                ? (clash.bill?.id ?? null)
                : second.billId,
              second.id,
            )
          }
          accessibilityRole="button"
        >
          <Text style={s.lead}>
            {clash.kind === "both"
              ? t("debate.clash.andAlso")
              : t("debate.clash.argues", {
                  bill: clash.bill?.billNumber ?? "",
                  answer: answer(clash.argues),
                })}
          </Text>
          <Text style={s.words}>{second.body}</Text>
          {clash.kind === "belief" ? (
            <Text style={s.but}>
              {t("debate.clash.youSaid", {
                answer: answer(clash.argues === "yes" ? "no" : "yes"),
              })}
            </Text>
          ) : null}
        </Pressable>
      </View>

      {clash.explanation ? (
        <Pressable
          style={s.explained}
          onPress={onExplain}
          accessibilityRole="button"
        >
          <Text style={s.lead}>{t("debate.clash.explained")}</Text>
          <Text style={s.words}>{clash.explanation}</Text>
        </Pressable>
      ) : (
        <View style={s.settle}>
          <Choice
            small
            selected
            label={t("debate.clash.explain")}
            onPress={onExplain}
            testID="thinking-explain"
          />
          {clash.kind === "both" ? (
            <>
              <TextButton
                label={t("debate.clash.dropFirst")}
                onPress={() => onDrop(first.id)}
                style={s.quiet}
              />
              <TextButton
                label={t("debate.clash.dropSecond")}
                onPress={() => onDrop(second.id)}
                style={s.quiet}
              />
            </>
          ) : (
            <>
              <TextButton
                label={t("debate.clash.dropBelief")}
                onPress={() => onDrop(first.id)}
                style={s.quiet}
              />
              <TextButton
                label={t("debate.clash.changeAnswer")}
                onPress={() => onOpen(clash.bill?.id ?? null)}
                style={s.quiet}
              />
            </>
          )}
        </View>
      )}
    </View>
  );
}

function ExplainSheet({
  clash,
  onClose,
}: {
  clash: Clash;
  onClose: () => void;
}) {
  const { t } = useAppTranslation();
  const [body, setBody] = useState(clash.explanation ?? "");
  const explain = useMutation(
    trpc.debate.explain.mutationOptions({
      onSuccess: () => {
        void refreshDebate();
        onClose();
      },
    }),
  );
  return (
    <Sheet
      title={t("debate.clash.explain")}
      onClose={onClose}
      action={
        <TextButton
          label={t("debate.save")}
          disabled={!body.trim() || explain.isPending}
          onPress={() => explain.mutate({ key: clash.key, body })}
          testID="thinking-save"
        />
      }
    >
      <View style={s.pad}>
        <Field
          autoFocus
          multiline
          value={body}
          onChangeText={setBody}
          maxLength={DEBATE_CLAIM_MAX}
          placeholder={t("debate.clash.explainPlaceholder")}
          style={s.input}
          accessibilityLabel={t("debate.clash.explainPlaceholder")}
          testID="thinking-explanation"
        />
        <View style={s.privateRow}>
          <Glyph name="lock" size={11} color={D.soft} />
          <Text style={s.soft}>{t("debate.onlyYou")}</Text>
        </View>
        {explain.error ? (
          <Text style={s.but}>{t(debateErrorKey(explain.error))}</Text>
        ) : null}
      </View>
    </Sheet>
  );
}

function PictureSheet({
  name,
  current,
  onClose,
}: {
  name: string;
  current: DebateMascot | null;
  onClose: () => void;
}) {
  const { t } = useAppTranslation();
  const [mascot, setMascot] = useState(mascotFor(name, current));
  const save = useMutation(
    trpc.debate.saveProfile.mutationOptions({
      onSuccess: () => {
        void refreshDebate();
        onClose();
      },
    }),
  );
  return (
    <Sheet
      title={t("debate.picture.change")}
      onClose={onClose}
      action={
        <TextButton
          label={t("debate.save")}
          disabled={save.isPending}
          onPress={() => save.mutate({ name, mascot, acceptRules: true })}
        />
      }
    >
      <ScrollView contentContainerStyle={s.pictures}>
        <Face name={name} mascot={mascot} size={128} />
        <MascotPicker value={mascot} onChange={setMascot} />
        {save.error ? (
          <Text style={s.but}>{t(debateErrorKey(save.error))}</Text>
        ) : null}
      </ScrollView>
    </Sheet>
  );
}

function RenameSheet({
  current,
  onClose,
}: {
  current: string;
  onClose: () => void;
}) {
  const { t } = useAppTranslation();
  const [name, setName] = useState(current);
  const save = useMutation(
    trpc.debate.saveProfile.mutationOptions({
      onSuccess: () => {
        void refreshDebate();
        onClose();
      },
    }),
  );
  return (
    <Sheet
      title={t("debate.editName")}
      onClose={onClose}
      action={
        <TextButton
          label={t("debate.save")}
          disabled={!name.trim() || save.isPending}
          onPress={() => save.mutate({ name, acceptRules: true })}
        />
      }
    >
      <View style={s.pad}>
        <Field
          autoFocus
          value={name}
          onChangeText={setName}
          maxLength={DEBATE_NAME_MAX}
          autoCorrect={false}
          style={s.input}
          accessibilityLabel={t("debate.join.name")}
        />
        {save.error ? (
          <Text style={s.but}>{t(debateErrorKey(save.error))}</Text>
        ) : null}
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.ground },
  pageTitle: {
    ...sf.bold,
    fontSize: 24,
    lineHeight: 29,
    color: D.text,
    paddingHorizontal: D.page,
    paddingTop: 8,
  },
  join: { gap: 14, paddingHorizontal: D.page, paddingTop: 20 },
  joinTitle: { ...sf.bold, fontSize: 22, color: D.text },
  soft: { ...sf.medium, fontSize: 15, lineHeight: 21, color: D.soft },
  pad: { paddingHorizontal: D.page, paddingTop: 10, gap: 12 },
  who: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: D.page,
    paddingVertical: 10,
  },
  name: { ...sf.semibold, fontSize: 20, color: D.text },
  pictures: {
    alignItems: "center",
    gap: 24,
    paddingHorizontal: D.page,
    paddingTop: 24,
    paddingBottom: 40,
  },
  section: {
    ...sf.semibold,
    fontSize: 13,
    color: D.soft,
    paddingHorizontal: D.page,
    paddingTop: 26,
    paddingBottom: 4,
  },
  seen: { paddingHorizontal: D.page, paddingBottom: 4 },
  clash: {
    paddingHorizontal: D.page,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  clashRow: { flexDirection: "row", gap: 14 },
  rail: { width: 16, alignItems: "center" },
  node: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginTop: 4,
    backgroundColor: D.text,
  },
  nodeOpen: {
    backgroundColor: "transparent",
    borderWidth: 2,
    borderColor: D.open,
  },
  broken: {
    flex: 1,
    borderLeftWidth: 2,
    borderStyle: "dashed",
    borderColor: D.open,
    marginVertical: 5,
  },
  clashText: { flex: 1, paddingBottom: 14 },
  lead: { ...sf.medium, fontSize: 13, color: D.soft, marginBottom: 3 },
  words: { ...sf.medium, fontSize: 15, lineHeight: 21, color: D.text },
  but: { ...sf.semibold, fontSize: 15, color: D.open, marginTop: 6 },
  quiet: { fontSize: 15, color: D.soft },
  explained: { paddingLeft: 30 },
  settle: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 16,
    paddingLeft: 30,
  },
  item: {
    flexDirection: "row",
    gap: 14,
    paddingHorizontal: D.page,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  use: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 28 },
  useText: { ...sf.medium, flex: 1, fontSize: 15, color: D.soft },
  answer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginHorizontal: D.page,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  answerBill: {
    ...sf.medium,
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    color: D.text,
  },
  answerValue: { ...sf.semibold, fontSize: 15, color: D.text },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 54,
    marginHorizontal: D.page,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  rowText: { ...sf.medium, fontSize: 15, color: D.text },
  privateRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  input: {
    ...sf.medium,
    fontSize: 17,
    lineHeight: 23,
    color: D.text,
    borderWidth: 1,
    borderColor: D.line,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    minHeight: 54,
  },
});
