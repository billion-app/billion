import type { ReactNode } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useMutation, useQuery } from "@tanstack/react-query";

import { refreshDebates } from "~/components/debate/actions";
import { Mascot } from "~/components/debate/Mascot";
import { Text } from "~/components/Themed";
import { Icon, Kicker, ScreenShell } from "~/components/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestHair, DigestPalette as P, sf } from "~/styles";
import { queryClient, trpc } from "~/utils/api";
import { authClient } from "~/utils/auth";

/**
 * Everything the reader hid: people they blocked in debates, then the news
 * sources and topics they hid from the feed. Each comes back with Unblock.
 */
export default function BlockedContentScreen() {
  const { t } = useAppTranslation();
  const signedIn = !!authClient.useSession().data;
  return (
    <ScreenShell title={t("blocked.title")}>
      {signedIn ? (
        <>
          <View accessibilityRole="header">
            <Kicker>{t("blocked.people")}</Kicker>
          </View>
          <BlockedPeople />
          <View accessibilityRole="header" style={s.sectionGap}>
            <Kicker>{t("blocked.sourcesTopics")}</Kicker>
          </View>
        </>
      ) : null}
      <BlockedSourcesAndTopics />
    </ScreenShell>
  );
}

function BlockedPeople() {
  const { t, formatDate } = useAppTranslation();
  const people = useQuery(trpc.debate.blockedPeople.queryOptions());
  const unblock = useMutation({
    ...trpc.debate.unblock.mutationOptions(),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: trpc.debate.blockedPeople.queryKey(),
      });
      void refreshDebates();
    },
  });
  const rows = people.data ?? [];
  if (people.isLoading) return <Loading />;
  if (!rows.length)
    return <Text style={s.emptyText}>{t("blocked.peopleEmpty")}</Text>;
  return (
    <View>
      {rows.map((person, i) => (
        <BlockedRow
          key={person.id}
          last={i === rows.length - 1}
          tile={<Mascot name={person.name} mascot={person.mascot} size={36} />}
          name={person.name}
          detail={t("blocked.person", {
            date: formatDate(person.blockedAt, {
              month: "short",
              day: "numeric",
            }),
          })}
          busy={unblock.isPending && unblock.variables.userId === person.id}
          onUnblock={() => unblock.mutate({ userId: person.id })}
        />
      ))}
    </View>
  );
}

function BlockedSourcesAndTopics() {
  const { t } = useAppTranslation();
  const blockedQuery = useQuery(trpc.user.getBlocked.queryOptions());
  const items = blockedQuery.data ?? [];
  const removeMutation = useMutation({
    ...trpc.user.removeBlocked.mutationOptions(),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: trpc.user.getBlocked.queryKey(),
      });
    },
  });
  if (blockedQuery.isLoading) return <Loading />;
  if (!items.length)
    return <Text style={s.emptyText}>{t("blocked.empty")}</Text>;
  return (
    <View>
      {items.map((it, i) => (
        <BlockedRow
          key={it.id}
          last={i === items.length - 1}
          tile={
            <View style={s.tile}>
              <Icon
                name={it.type === "source" ? "globe" : "filter"}
                size={18}
                color={P.spark}
              />
            </View>
          }
          name={it.name}
          detail={
            it.type === "source" ? t("blocked.source") : t("blocked.topic")
          }
          busy={false}
          onUnblock={() => removeMutation.mutate({ id: it.id })}
        />
      ))}
    </View>
  );
}

function BlockedRow({
  tile,
  name,
  detail,
  last,
  busy,
  onUnblock,
}: {
  tile: ReactNode;
  name: string;
  detail: string;
  last: boolean;
  busy: boolean;
  onUnblock: () => void;
}) {
  const { t } = useAppTranslation();
  return (
    <View style={[s.blockedRow, !last && s.divider]}>
      {tile}
      <View style={{ flex: 1 }}>
        <Text style={s.name}>{name}</Text>
        <Text style={s.type}>{detail}</Text>
      </View>
      <TouchableOpacity
        onPress={onUnblock}
        disabled={busy}
        activeOpacity={0.8}
        style={s.pill}
        accessibilityRole="button"
        accessibilityState={{ busy }}
        accessibilityLabel={t("blocked.unblockA11y", { name })}
      >
        {busy ? (
          <ActivityIndicator color={P.inkOnNight} />
        ) : (
          <Text style={s.pillText}>{t("blocked.unblock")}</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

function Loading() {
  const { t } = useAppTranslation();
  return (
    <ActivityIndicator
      color={P.inkOnNight}
      style={{ marginVertical: 24 }}
      accessibilityLabel={t("common.loading")}
    />
  );
}

const s = StyleSheet.create({
  sectionGap: { marginTop: 28 },
  blockedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 16,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: DigestHair.cardBorder,
  },
  tile: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: DigestHair.tabActivePill,
    alignItems: "center",
    justifyContent: "center",
  },
  name: {
    ...sf.semibold,
    fontSize: 16,
    color: P.inkOnNight,
  },
  type: {
    ...sf.medium,
    fontSize: 12,
    color: P.quiet,
    marginTop: 2,
  },
  pill: {
    height: 36,
    minWidth: 92,
    paddingHorizontal: 14,
    borderRadius: 9999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: DigestHair.cardBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  pillText: {
    ...sf.semibold,
    fontSize: 13,
    color: P.inkOnNight,
  },
  emptyText: {
    ...sf.regular,
    fontSize: 15,
    color: P.quiet,
    marginTop: 12,
    lineHeight: 21,
  },
});
