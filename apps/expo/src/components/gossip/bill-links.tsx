/**
 * Where the retelling hands over to the real thing: Billion's bill reader, and
 * the bill's debate in Trillion.
 */
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { trpc } from "~/utils/api";
import { Glyph } from "./glyph";
import { findBill, MONEY_BILL } from "./model";
import { s } from "./theme";

function useMoneyBill() {
  const { data } = useQuery(
    trpc.content.search.queryOptions({
      query: MONEY_BILL.number,
      type: "bill",
    }),
  );
  return findBill(
    (data ?? []).flatMap((item) => ("billNumber" in item ? [item] : [])),
  );
}

function Link({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: "book" | "comment";
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={s.billLink}>
      <Glyph name={icon} size={22} />
      <Text style={s.billLinkText}>{label}</Text>
      <Glyph name="chevron" size={16} weight={2.5} />
    </Pressable>
  );
}

/**
 * With the bill in Billion, both links go straight to it. Without it, the first
 * opens our short plain-words page, which is where `onPlainPage` already is.
 */
export function BillLinks({ onPlainPage }: { onPlainPage?: boolean }) {
  const router = useRouter();
  const bill = useMoneyBill();

  if (!bill) {
    return onPlainPage ? (
      <View>
        <Text style={s.caption}>
          Billion doesn't have this bill's full reader yet, so it can't be
          debated here.
        </Text>
        <Link
          icon="comment"
          label="See other debates in Trillion"
          onPress={() => router.push("/debates")}
        />
      </View>
    ) : (
      <Link
        icon="book"
        label="What the bill actually says"
        onPress={() => router.push("/gossip/bill")}
      />
    );
  }
  return (
    <View>
      <Link
        icon="book"
        label={
          onPlainPage ? "Read the full bill" : "What the bill actually says"
        }
        onPress={() => router.push(`/article-detail?id=${bill.id}`)}
      />
      <Link
        icon="comment"
        label="Debate it in Trillion"
        onPress={() =>
          router.push({
            pathname: "/debate/bill/[billId]",
            params: { billId: bill.id },
          })
        }
      />
    </View>
  );
}
