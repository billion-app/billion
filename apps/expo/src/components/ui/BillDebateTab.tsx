import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { Side } from "@acme/validators";

import type { BillionPost } from "~/components/debate/model/billion-posts";
import { BillionAvatar } from "~/components/debate/BillionPost";
import { SIDE_COLOR } from "~/components/debate/kit";
import { useAuthorName } from "~/components/debate/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { BillReaderPalette as R, sf, BillReaderType as T } from "~/styles";
import { trpc } from "~/utils/api";
import { Icon } from "./Icon";
import { ReaderPressable } from "./ReaderPressable";

const PREVIEW = 3;

/**
 * The bill reader's Debate tab: the debate's first posts, Billion's argument
 * for each side and then a few readers', and the way into the whole debate.
 * Opening the tab opens the bill's debate, as visiting the debate itself
 * would.
 */
export function BillDebateTab({
  billId,
  billion,
}: {
  billId: string;
  /** Billion's posts for the bill, which lead its debate. */
  billion: BillionPost[];
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const authorName = useAuthorName();
  const count = useQuery(trpc.debate.billArguments.queryOptions({ billId }));
  const debate = useQuery(
    trpc.debate.forBill.queryOptions({ billId, limit: PREVIEW }),
  );
  const n = count.data?.argumentCount ?? 0;
  const preview = (debate.data?.arguments ?? []).filter((a) => !a.removed);
  const openDebate = () =>
    router.push({ pathname: "/debate/bill/[billId]", params: { billId } });

  return (
    <View style={s.root} testID="bill-debate-tab">
      <View style={s.head}>
        <Text style={s.question} accessibilityRole="header">
          {t("debate.bill.question")}
        </Text>
        <Text style={s.intro}>{t("debate.bill.tabIntro")}</Text>
      </View>

      <View style={s.readers}>
        {billion.map((post) => {
          const first = post.points[0];
          return first ? (
            <ReaderPressable
              key={post.id}
              style={s.row}
              onPress={openDebate}
              accessibilityRole="button"
              testID={`bill-debate-${post.id}`}
            >
              {post.side ? (
                <Text style={[s.side, { color: SIDE_COLOR[post.side] }]}>
                  {t(
                    post.side === "yes"
                      ? "debate.billion.caseFor"
                      : "debate.billion.caseAgainst",
                  )}
                </Text>
              ) : null}
              <Text style={s.body} numberOfLines={4}>
                {first.text}
              </Text>
              <View style={s.byline}>
                <BillionAvatar size={20} />
                <Text style={s.author}>
                  {t(
                    post.cited
                      ? "debate.billion.byline"
                      : "debate.billion.bylineUncited",
                  )}
                </Text>
              </View>
            </ReaderPressable>
          ) : null;
        })}
      </View>

      <View style={s.readers}>
        <Text style={s.kicker}>{t("debate.bill.readers")}</Text>
        {count.data ? (
          n === 0 ? (
            <Text style={s.state}>{t("debate.bill.entry.empty")}</Text>
          ) : (
            <Text style={s.count}>
              {t("debate.bill.entry.count", { count: n })}
            </Text>
          )
        ) : null}
        {preview.map((card) => (
          <ReaderPressable
            key={card.id}
            style={s.row}
            onPress={() =>
              router.push({
                pathname: "/debate/post/[postId]",
                params: { postId: card.id },
              })
            }
            accessibilityRole="button"
          >
            {card.side ? <SideLine side={card.side} /> : null}
            <Text style={s.body} numberOfLines={4}>
              {card.body}
            </Text>
            <Text style={s.author}>{authorName(card.author)}</Text>
          </ReaderPressable>
        ))}
        <ReaderPressable
          depth="card"
          style={s.join}
          onPress={openDebate}
          accessibilityRole="button"
          testID="bill-debate-open"
        >
          <Text style={s.joinText}>
            {t(n === 0 ? "debate.bill.openEmpty" : "debate.bill.open")}
          </Text>
          <Icon name="arrowRight" size={18} color={R.text} />
        </ReaderPressable>
      </View>
    </View>
  );
}

function SideLine({ side }: { side: Side }) {
  const { t } = useAppTranslation();
  return (
    <Text style={[s.side, { color: SIDE_COLOR[side] }]}>
      {side === "yes"
        ? `${t("debate.tab.yes")} · ${t("debate.side.yesBill")}`
        : `${t("debate.tab.no")} · ${t("debate.side.noBill")}`}
    </Text>
  );
}

const s = StyleSheet.create({
  root: { gap: 24, paddingTop: 8, paddingBottom: 32 },
  head: { gap: 8 },
  question: { ...T.title, color: R.text },
  intro: { ...T.body, fontSize: 17, lineHeight: 25, color: R.muted },
  readers: { gap: 12 },
  kicker: { ...T.label, ...sf.semibold, color: R.muted },
  state: { ...T.body, ...sf.medium, color: R.text },
  count: { ...T.title, color: R.text },
  row: {
    gap: 4,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: R.rule,
  },
  side: { ...sf.semibold, fontSize: 14 },
  body: { ...T.body, fontSize: 17, lineHeight: 25, color: R.text },
  author: { ...sf.regular, fontSize: 14, color: R.muted, flexShrink: 1 },
  byline: { flexDirection: "row", alignItems: "center", gap: 8 },
  join: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: R.surface,
    borderRadius: 14,
    paddingHorizontal: 16,
    minHeight: 56,
    marginTop: 4,
  },
  joinText: { ...T.action, color: R.text },
});
