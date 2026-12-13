/**
 * A bill's debate. Without a `claim` it shows the question and the reasons
 * given for each answer; with one it shows that claim, everywhere it is used,
 * and everything joined to it. Each step is its own page, so a reader walks the
 * map in any direction and comes back the way they went.
 */
import type { Href } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Reanimated, { FadeInLeft, FadeInRight } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { DebateTurnButton } from "@acme/validators/debate";
import { replyKind } from "@acme/validators/debate";

import type { Draft } from "~/components/debate/ComposeSheet";
import type { TurnAct } from "~/components/debate/YourTurn";
import type {
  DebateClaim,
  DebateLink,
  DebateMap,
  DebateTurn,
} from "~/hooks/useDebate";
import { Attachment } from "~/components/debate/Attachment";
import { CitationPill } from "~/components/debate/CitationPill";
import {
  ClaimMoveRow,
  claimName,
  ClaimPost,
  MindCount,
  Quote,
  shortRecord,
  StatusMark,
} from "~/components/debate/ClaimPost";
import {
  claimMenu,
  ConcedeSheet,
  RecordSheet,
} from "~/components/debate/ClaimSheets";
import { ComposeSheet } from "~/components/debate/ComposeSheet";
import {
  BarCircle,
  BarTabs,
  DEBATE_BAR_CLEARANCE,
  DebateBar,
} from "~/components/debate/DebateBar";
import { DebateIntro, useDebateIntro } from "~/components/debate/DebateIntro";
import { JoinSheet } from "~/components/debate/JoinSheet";
import { MapSheet } from "~/components/debate/MapSheet";
import { MindListSheet, MindSheet } from "~/components/debate/MindSheets";
import { D, Face, Glyph, TextButton } from "~/components/debate/parts";
import { PlainPost } from "~/components/debate/PlainPost";
import { ProofSheet } from "~/components/debate/ProofSheet";
import { ReplySheet } from "~/components/debate/ReplySheet";
import { ProofAskPost } from "~/components/debate/Turns";
import { createRouteErrorBoundary } from "~/components/RouteErrorBoundary";
import { Glass } from "~/components/ui/Glass";
import { SubjectArt } from "~/components/viz/SubjectArt";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import {
  debateErrorKey,
  useDebateActions,
  useMembership,
} from "~/hooks/useDebate";
import { expandTabBar, useTabBarScroll } from "~/hooks/useTabBarMinimize";
import { sf } from "~/styles";
import { trpc } from "~/utils/api";
import {
  linksFrom,
  linksInto,
  opensWithYes,
  takeTurns,
} from "~/utils/debate-map";
import { subjectFor } from "~/utils/subject-art";

export const ErrorBoundary = createRouteErrorBoundary("debate");

const TABS = ["all", "yes", "no"] as const;
type Tab = (typeof TABS)[number];

const one = (value?: string | string[]) =>
  Array.isArray(value) ? value[0] : value;

export default function DebateScreen() {
  const params = useLocalSearchParams<{
    billId?: string | string[];
    claim?: string | string[];
    act?: string | string[];
    reply?: string | string[];
  }>();
  const billId = one(params.billId);
  const claimId = one(params.claim);
  const act = one(params.act);
  return (
    <Debate
      key={`${billId}:${claimId}`}
      billId={billId ?? ""}
      claimId={claimId}
      // A button in Your turn opens the page with its action already chosen.
      arriving={
        act === "proof" || act === "challenge" || act === "concede"
          ? { act, replyId: one(params.reply) }
          : undefined
      }
    />
  );
}

function Debate({
  billId,
  claimId,
  arriving,
}: {
  billId: string;
  claimId?: string;
  arriving?: { act: TurnAct; replyId?: string };
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const membership = useMembership();
  const actions = useDebateActions(billId);
  const query = useQuery({
    ...trpc.debate.map.queryOptions({ billId }),
    enabled: !!billId,
  });
  const map = query.data;
  const focus = map?.claims.find((claim) => claim.id === claimId);

  const [draft, setDraft] = useState<Draft | null>(null);
  const [record, setRecord] = useState<DebateClaim | null>(null);
  const [conceding, setConceding] = useState<{
    claim: DebateClaim;
    becauseId?: string;
  } | null>(null);
  const [minding, setMinding] = useState<DebateClaim | null>(null);
  const [minds, setMinds] = useState<DebateClaim | null>(null);
  const [drawing, setDrawing] = useState(false);
  const barScroll = useTabBarScroll();
  const intro = useDebateIntro();
  // The switch is shared with the home bar, so each page leaves it whole.
  useEffect(() => {
    expandTabBar();
    return expandTabBar;
  }, []);
  const [replying, setReplying] = useState<DebateClaim | null>(null);
  const [proving, setProving] = useState<DebateClaim | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [{ tab, from }, setView] = useState<{
    tab: Tab;
    from: "left" | "right";
  }>({ tab: "all", from: "right" });
  const setTab = (next: Tab) => {
    // A new side starts with the whole bar.
    expandTabBar();
    setView((view) =>
      next === view.tab
        ? view
        : {
            tab: next,
            from:
              TABS.indexOf(next) < TABS.indexOf(view.tab) ? "left" : "right",
          },
    );
  };

  const open = (id?: string) =>
    router.push({
      pathname: "/debate",
      params: id ? { billId, claim: id } : { billId },
    } as unknown as Href);

  const compose = (next: Draft) => membership.asMember(() => setDraft(next));

  // The sheet has to be gone before another can open over the page.
  const afterReply = (next: () => void) => {
    setReplying(null);
    setTimeout(next, 350);
  };
  const answer = (mode: Exclude<Draft["mode"], "reason">, toId: string) =>
    afterReply(() => compose({ mode, toId }));

  /** One turn's button does the same thing in the thread and from Your turn. */
  const takeTurn = (
    button: DebateTurnButton,
    yours: DebateClaim,
    replyId?: string | null,
  ) => {
    if (button === "add_proof") setProving(yours);
    else if (!replyId) return;
    else if (button === "challenge")
      compose({ mode: "challenge", toId: replyId });
    else setConceding({ claim: yours, becauseId: replyId });
  };
  const arrived = useRef(false);
  useEffect(() => {
    if (!arriving || !focus?.mine || !membership.name || arrived.current)
      return;
    arrived.current = true;
    const button = (
      {
        proof: "add_proof",
        challenge: "challenge",
        concede: "concede",
      } as const
    )[arriving.act];
    // Let the page settle before a sheet rises over it.
    const timer = setTimeout(
      () => takeTurn(button, focus, arriving.replyId),
      350,
    );
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, when the claim first loads
  }, [arriving, focus?.id, membership.name]);

  const movesFor = (claim: DebateClaim) => ({
    onHold: (holds: boolean | null) =>
      membership.asMember(() =>
        actions.hold.mutate({ claimId: claim.id, holds }),
      ),
    onReply: () => setReplying(claim),
    onMenu: () =>
      claimMenu(claim, actions, membership.asMember, t, () =>
        setConceding({ claim }),
      ),
    // Not on your own post, not twice, and not once its thread has closed.
    onChangeMind:
      claim.mine ||
      !claim.author ||
      claim.closed ||
      claim.changedMinds.some((change) => change.mine)
        ? undefined
        : () => membership.asMember(() => setMinding(claim)),
    onMinds: () => setMinds(claim),
    onRecord: () => setRecord(claim),
    onVote: (option: number) =>
      membership.asMember(() =>
        actions.vote.mutate({ claimId: claim.id, option }),
      ),
  });

  const post: Post = (link, tag, color) => {
    const claim = map?.claims.find((item) => item.id === link.fromId);
    if (!map || !claim) return null;
    const joined = linksInto(map.links, map.claims, claim.id);
    const target = map.claims.find((item) => item.id === link.toId);
    const turn: DebateTurn | undefined = map.turns.find(
      (item) => item.replyId === claim.id && item.claimId === link.toId,
    );
    return (
      <ClaimPost
        key={link.id}
        claim={claim}
        tag={tag}
        tagColor={color}
        did={
          link.relation === "yes" || link.relation === "no"
            ? undefined
            : {
                kind: replyKind(link.relation),
                detail: link.aim ? t(`debate.aim.${link.aim}`) : undefined,
              }
        }
        on={link.targetQuote}
        // An argument's total counts every response under it.
        responses={
          link.toId ? undefined : claim.repliesUnder + claim.proofAskers.length
        }
        turn={turn}
        onTurn={
          turn && target
            ? (button) => takeTurn(button, target, claim.id)
            : undefined
        }
        replies={joined.flatMap(
          (reply) => map.claims.find((item) => item.id === reply.fromId) ?? [],
        )}
        onOpen={() => open(claim.id)}
        moves={movesFor(claim)}
      />
    );
  };

  // Keeps scrolled words clear of the clock and battery.
  const top = <View style={{ height: insets.top }} />;

  if (!map)
    return (
      <View style={s.screen}>
        <Stack.Screen options={{ contentStyle: s.screen }} />
        {top}
        <View style={s.center}>
          {query.isError ? (
            <>
              <Text style={s.emptyBody}>
                {query.error.message === "closed"
                  ? t(debateErrorKey(query.error))
                  : t("debate.loadFailed")}
              </Text>
              <TextButton
                label={t("debate.retry")}
                onPress={() => void query.refetch()}
              />
            </>
          ) : (
            <ActivityIndicator color={D.soft} />
          )}
        </View>
        <DebateBar />
      </View>
    );

  const field =
    focus?.body && focus.status !== "given_up" && !focus.closed ? (
      <Glass style={s.barField}>
        <Pressable
          style={({ pressed }) => [s.barPress, pressed && { opacity: 0.6 }]}
          onPress={() =>
            compose({
              mode: focus.mine ? "support" : "challenge",
              toId: focus.id,
            })
          }
          accessibilityRole="button"
          testID="debate-compose"
        >
          {membership.name ? (
            <Face name={membership.name} mascot={membership.mascot} size={24} />
          ) : null}
          <Text style={s.barText} numberOfLines={1}>
            {t(focus.mine ? "debate.backUp" : "debate.challengeThis")}
          </Text>
        </Pressable>
      </Glass>
    ) : null;

  const write = (prompt?: string) =>
    compose({
      mode: "reason",
      toId: null,
      prompt,
      side: tab === "all" ? undefined : tab,
    });

  return (
    <View style={s.screen}>
      <Stack.Screen options={{ contentStyle: s.screen }} />
      {top}
      <ScrollView
        // A claim's page keeps its reply field in reach, so it never shrinks.
        onScroll={claimId ? undefined : barScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{
          paddingBottom: DEBATE_BAR_CLEARANCE + insets.bottom,
        }}
        refreshControl={
          <RefreshControl
            tintColor={D.soft}
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void query.refetch().finally(() => setRefreshing(false));
            }}
          />
        }
      >
        {!claimId ? (
          <Question
            map={map}
            tab={tab}
            from={from}
            onCompose={write}
            onMap={() => setDrawing(true)}
            post={post}
          />
        ) : focus ? (
          <Focus
            map={map}
            claim={focus}
            moves={movesFor(focus)}
            onProve={() => setProving(focus)}
            onTakeBack={() =>
              actions.askProof.mutate({ claimId: focus.id, asked: false })
            }
            onOpen={open}
            post={post}
          />
        ) : (
          <View style={s.center}>
            <Text style={s.emptyBody}>
              {t("debate.error.claim_unavailable")}
            </Text>
            <TextButton label={t("debate.title")} onPress={() => open()} />
          </View>
        )}
      </ScrollView>
      {claimId ? (
        <DebateBar>{field}</DebateBar>
      ) : (
        <DebateBar
          end={
            <BarCircle
              glyph="compose"
              label={t("debate.addReason")}
              onPress={() => write()}
              testID="debate-compose"
            />
          }
        >
          <BarTabs
            current={tab}
            onChange={setTab}
            tabs={[
              { id: "all", label: t("debate.all"), glyph: "all" },
              { id: "yes", label: t("debate.yes"), glyph: "checked" },
              { id: "no", label: t("debate.no"), glyph: "crossed" },
            ]}
          />
        </DebateBar>
      )}

      {draft && membership.name ? (
        <ComposeSheet
          map={map}
          draft={draft}
          myName={membership.name}
          myMascot={membership.mascot}
          onClose={() => setDraft(null)}
        />
      ) : null}
      {intro.show ? <DebateIntro onDone={intro.done} /> : null}
      {replying ? (
        <ReplySheet
          claim={replying}
          onClose={() => setReplying(null)}
          onSupport={() => answer("support", replying.id)}
          onChallenge={() => answer("challenge", replying.id)}
          onCondition={() => answer("condition", replying.id)}
          onAskProof={() =>
            replying.askedProof
              ? afterReply(() =>
                  actions.askProof.mutate({
                    claimId: replying.id,
                    asked: false,
                  }),
                )
              : answer("proof", replying.id)
          }
          onAddProof={() => afterReply(() => setProving(replying))}
        />
      ) : null}
      {proving ? (
        <ProofSheet
          map={map}
          claim={proving}
          onClose={() => setProving(null)}
        />
      ) : null}
      {record ? (
        <RecordSheet claim={record} onClose={() => setRecord(null)} />
      ) : null}
      {conceding ? (
        <ConcedeSheet
          map={map}
          claim={conceding.claim}
          becauseId={conceding.becauseId}
          actions={actions}
          onClose={() => setConceding(null)}
        />
      ) : null}
      {minding ? (
        <MindSheet map={map} claim={minding} onClose={() => setMinding(null)} />
      ) : null}
      {minds ? (
        <MindListSheet claim={minds} onClose={() => setMinds(null)} />
      ) : null}
      {drawing ? (
        <MapSheet
          map={map}
          focus={claimId}
          onClose={() => setDrawing(false)}
          onOpen={(id) => {
            setDrawing(false);
            if (id !== claimId) open(id);
          }}
        />
      ) : null}
      {membership.joining ? <JoinSheet onClose={membership.closeJoin} /> : null}
    </View>
  );
}

type Post = (
  link: DebateLink,
  context?: string,
  color?: string,
) => React.ReactNode;

function Question({
  map,
  tab,
  from,
  onCompose,
  onMap,
  post,
}: {
  map: DebateMap;
  tab: Tab;
  from: "left" | "right";
  onCompose: (prompt?: string) => void;
  onMap: () => void;
  post: Post;
}) {
  const { t } = useAppTranslation();
  const subject = subjectFor({ title: map.bill.title, type: "bill" });
  const yes = linksInto(map.links, map.claims, null, ["yes"]);
  const no = linksInto(map.links, map.claims, null, ["no"]);
  const shown =
    tab === "yes"
      ? yes
      : tab === "no"
        ? no
        : opensWithYes(map.bill.id)
          ? takeTurns(yes, no)
          : takeTurns(no, yes);

  return (
    <>
      <PlainPost
        mark={
          <View style={s.billMark}>
            {subject ? (
              <SubjectArt
                subject={subject}
                seed={map.bill.id}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
          </View>
        }
        name={map.bill.title}
        tag={map.bill.billNumber}
        body={t(map.bill.isLaw ? "debate.questionLaw" : "debate.question")}
        count={yes.length + no.length}
        replyLabel={t("debate.addReason")}
        onReply={() => onCompose()}
        heading
        testID="debate-question-reply"
        onMap={map.claims.length ? onMap : undefined}
        mapLabel={t("debate.map")}
      />

      <Reanimated.View
        key={tab}
        entering={(from === "left" ? FadeInLeft : FadeInRight).duration(260)}
      >
        {shown.map((link) =>
          post(
            link,
            t(link.relation === "no" ? "debate.no" : "debate.yes"),
            link.relation === "no" ? D.no : D.yes,
          ),
        )}

        {!shown.length ? (
          <View style={s.empty}>
            <Text style={s.emptyTitle}>
              {t(
                yes.length + no.length
                  ? "debate.emptySide"
                  : "debate.emptyTitle",
              )}
            </Text>
            <Text style={s.emptyBody}>{t("debate.emptyBody")}</Text>
          </View>
        ) : null}
      </Reanimated.View>

      {map.bill.openQuestions.map((prompt) => (
        <PlainPost
          key={prompt}
          mark={<Face name={null} billion size={36} />}
          name={t("debate.billion")}
          // Says where the words came from: the bill's brief, not a reader.
          tag={t("debate.openQuestion")}
          body={prompt.replaceAll("**", "")}
          replyLabel={t("debate.addReason")}
          onReply={() => onCompose(prompt)}
        />
      ))}
    </>
  );
}

function Focus({
  map,
  claim,
  moves,
  onProve,
  onTakeBack,
  onOpen,
  post,
}: {
  map: DebateMap;
  claim: DebateClaim;
  moves: React.ComponentProps<typeof ClaimPost>["moves"];
  onProve: () => void;
  /** Takes back the reader's own request for proof. */
  onTakeBack: () => void;
  onOpen: (id?: string) => void;
  post: Post;
}) {
  const { t } = useAppTranslation();
  const readable = !claim.hidden && claim.status !== "removed";
  const live = readable && claim.status !== "given_up" && !claim.closed;
  const asks = map.proofRequests.filter((row) => row.claimId === claim.id);
  const uses = linksFrom(map.links, claim.id);
  const challenges = linksInto(map.links, map.claims, claim.id, ["challenges"]);
  const supports = linksInto(map.links, map.claims, claim.id, ["supports"]);
  const conditions = linksInto(map.links, map.claims, claim.id, ["condition"]);
  const isBelief = (link: DebateLink) =>
    map.claims.find((item) => item.id === link.fromId)?.kind === "belief";
  const backing = supports.filter((link) => !isBelief(link));
  const beliefs = supports.filter(isBelief);

  return (
    <>
      {uses.length ? (
        <View style={s.uses}>
          {uses.map((link) => {
            const target = map.claims.find((item) => item.id === link.toId);
            const label = !link.toId
              ? t(
                  link.relation === "no"
                    ? "debate.arguesNo"
                    : "debate.arguesYes",
                )
              : t(
                  link.relation === "challenges"
                    ? "debate.disputes"
                    : link.relation === "condition"
                      ? "debate.limits"
                      : "debate.backs",
                );
            return (
              <Pressable
                key={link.id}
                style={({ pressed }) => [s.use, pressed && { opacity: 0.5 }]}
                onPress={() => onOpen(link.toId ?? undefined)}
                accessibilityRole="button"
                testID="debate-use"
              >
                <Text style={s.useText} numberOfLines={1}>
                  <Text
                    style={{
                      ...sf.semibold,
                      color:
                        link.relation === "yes"
                          ? D.yes
                          : link.relation === "no"
                            ? D.no
                            : D.text,
                    }}
                  >
                    {label}
                  </Text>
                  {target
                    ? `  ${link.targetQuote ? `“${link.targetQuote}”` : target.body}`
                    : ""}
                  {link.borrowed ? `  · ${t("debate.placed")}` : ""}
                </Text>
                <Glyph name="go" size={12} color={D.soft} />
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View style={s.focus}>
        <View style={s.who}>
          <Face
            name={claim.author?.name ?? null}
            mascot={claim.author?.mascot}
            billion={claim.byBillion}
            official={!!claim.official}
            size={36}
          />
          <Pressable
            style={{ flex: 1 }}
            onPress={moves.onRecord}
            disabled={!claim.author}
            accessibilityRole={claim.author ? "button" : undefined}
            testID="debate-record"
          >
            <Text style={s.whoName}>{claimName(claim, t)}</Text>
            {claim.author ? (
              <Text style={s.whoRecord}>
                {shortRecord(claim.author.record, t)}
              </Text>
            ) : claim.official ? (
              <Text style={s.whoRecord}>{claim.official.source}</Text>
            ) : null}
          </Pressable>
          {readable && !claim.byBillion && !claim.official ? (
            <Pressable
              onPress={moves.onMenu}
              hitSlop={14}
              accessibilityRole="button"
              accessibilityLabel={t("debate.more")}
              testID="debate-more"
            >
              <Glyph name="more" size={16} color={D.soft} />
            </Pressable>
          ) : null}
        </View>
        <Text
          style={[s.words, !live && { color: D.soft }]}
          selectable={readable}
        >
          {claim.hidden
            ? t("debate.hiddenByYou")
            : readable
              ? claim.body
              : t("debate.status.removed")}
        </Text>
        {readable ? <Quote claim={claim} /> : null}
        {readable && !claim.quote ? (
          // A row, so the pill stays as wide as its words.
          <View style={{ flexDirection: "row" }}>
            <CitationPill claim={claim} onOpenQuote={moves.onRecord} />
          </View>
        ) : null}
        {readable ? <Attachment claim={claim} onVote={moves.onVote} /> : null}
        {/* The writer's own way to answer a request, in plain sight. */}
        {claim.mine && claim.canProve ? (
          <TextButton
            label={t("debate.reply.addProof")}
            onPress={onProve}
            testID="debate-add-proof"
          />
        ) : null}
        {live ? <ClaimMoveRow claim={claim} moves={moves} /> : null}
        {readable ? <MindCount claim={claim} onPress={moves.onMinds} /> : null}
        <View style={s.state}>
          <StatusMark claim={claim} />
        </View>
      </View>

      <Text style={s.section}>{t("debate.challenges")}</Text>
      {challenges.map((link) => post(link))}
      {!challenges.length ? (
        <Text style={s.none}>{t("debate.noChallenges")}</Text>
      ) : null}
      {asks.length ? (
        <>
          <Text style={s.section}>{t("debate.proofRequests")}</Text>
          {asks.map((request, index) => (
            <ProofAskPost
              key={index}
              request={request}
              owed={claim.mine}
              onAddProof={onProve}
              onTakeBack={onTakeBack}
            />
          ))}
        </>
      ) : null}
      {conditions.length ? (
        <>
          <Text style={s.section}>{t("debate.conditions")}</Text>
          {conditions.map((link) => post(link))}
        </>
      ) : null}
      {backing.length ? (
        <>
          <Text style={s.section}>{t("debate.backing")}</Text>
          {backing.map((link) => post(link))}
        </>
      ) : null}
      {beliefs.length ? (
        <>
          <Text style={s.section}>{t("debate.restsOn")}</Text>
          {beliefs.map((link) => post(link))}
        </>
      ) : null}
    </>
  );
}

const s = StyleSheet.create({
  billMark: { width: 36, height: 36, borderRadius: 18, overflow: "hidden" },
  screen: { flex: 1, backgroundColor: D.ground },
  center: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    padding: 32,
  },
  empty: { alignItems: "center", gap: 8, padding: 40 },
  emptyTitle: {
    ...sf.semibold,
    fontSize: 17,
    color: D.text,
    textAlign: "center",
  },
  emptyBody: {
    ...sf.medium,
    fontSize: 15,
    lineHeight: 21,
    color: D.soft,
    textAlign: "center",
  },
  section: {
    ...sf.semibold,
    fontSize: 13,
    color: D.soft,
    paddingHorizontal: D.page,
    paddingTop: 24,
    paddingBottom: 4,
  },
  uses: { paddingHorizontal: D.page, paddingTop: 12 },
  use: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 30 },
  useText: { ...sf.medium, flex: 1, fontSize: 13, color: D.soft },
  focus: {
    paddingHorizontal: D.page,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
    paddingTop: 16,
    paddingBottom: 16,
    gap: 12,
  },
  who: { flexDirection: "row", alignItems: "center", gap: 10 },
  whoName: { ...sf.semibold, fontSize: 16, color: D.name },
  whoRecord: { ...sf.medium, fontSize: 13, color: D.soft, marginTop: 1 },
  words: { ...sf.medium, fontSize: 17, lineHeight: 25, color: D.text },
  state: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  none: {
    ...sf.medium,
    fontSize: 15,
    color: D.soft,
    paddingHorizontal: D.page,
    paddingVertical: 16,
  },
  barField: { flex: 1, borderRadius: 40, overflow: "hidden" },
  barPress: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
  },
  barText: { ...sf.medium, flex: 1, fontSize: 15, color: D.soft },
});
