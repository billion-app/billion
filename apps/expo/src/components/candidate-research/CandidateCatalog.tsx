/**
 * Everyone on California's candidate roster. People are shown beside whoever
 * wants the same job: the statewide races as photographs, the rest as names
 * under a district number. One scrolling list holds all of them.
 */
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { californiaOfficeFamilySchema } from "@acme/validators";

import type {
  RosterGroup,
  RosterKind,
  RosterPerson,
} from "~/utils/candidate-roster";
import { SourceLink } from "~/components/ballot-evidence/BallotEvidence";
import { BallotText as Text } from "~/components/ballot-evidence/BallotText";
import { FaceOff } from "~/components/ballot/GuideDrawings";
import { PhotoCredits } from "~/components/ballot/PhotoCredits";
import {
  NavHeader,
  Pill,
  Pills,
  PrimaryButton,
  SearchInput,
} from "~/components/ui";
import { Icon } from "~/components/ui/Icon";
import { InkRule } from "~/components/viz/Ink";
import { PlaceFlag } from "~/components/viz/PlaceFlag";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { translateAppLabel } from "~/i18n/app-strings";
import { DigestSpace, DigestPalette as P, sf } from "~/styles";
import { trpc, trpcClient } from "~/utils/api";
import {
  candidateKey,
  ELECTION_DATE,
  statewideOfficeSlug,
} from "~/utils/candidate-explainer";
import { candidatePhoto } from "~/utils/candidate-photos";
import { researchCandidateRoute } from "~/utils/candidate-research-route";
import {
  districtNumber,
  matchesSearch,
  readWholeRoster,
  ROSTER_KINDS,
  ROSTER_PAGE,
  rosterKinds,
} from "~/utils/candidate-roster";
import { daysUntil } from "~/utils/dates";
import { focusControl } from "./ResearchUI";
import { officialRosterUrl, RosterCoverage } from "./RosterCoverage";
import {
  KIND_TITLES,
  KindHeading,
  RosterRace,
  useOfficeNote,
  usePersonLines,
} from "./RosterRows";

type Kind = RosterKind["kind"];
type Row =
  | { type: "kinds"; key: string }
  | { type: "heading"; key: string; kind: Kind }
  | { type: "race"; key: string; group: RosterGroup }
  | { type: "faces"; key: string; group: RosterGroup };

export function CandidateCatalog() {
  const { t: tx, language, formatDate } = useAppTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{
    q?: string;
    officeFamily?: string;
  }>();
  const [searchState, setSearchState] = useState({
    route: params.q ?? "",
    value: params.q ?? "",
  });
  if (searchState.route !== (params.q ?? ""))
    setSearchState({ route: params.q ?? "", value: params.q ?? "" });
  const search = searchState.value;
  const setSearch = (value: string) =>
    setSearchState({ route: params.q ?? "", value });
  useEffect(() => {
    const timer = setTimeout(() => {
      if (search.trim() !== (params.q ?? ""))
        router.setParams({ q: search.trim() });
    }, 300);
    return () => clearTimeout(timer);
  }, [search, params.q, router]);
  const query = useDeferredValue(search.trim());
  const chosen = californiaOfficeFamilySchema.safeParse(
    params.officeFamily,
  ).data;

  const roster = useQuery({
    queryKey: ["candidate-roster", ELECTION_DATE],
    queryFn: () =>
      readWholeRoster((cursor) =>
        trpcClient.candidateBriefs.catalog.query({
          electionDate: ELECTION_DATE,
          limit: ROSTER_PAGE,
          cursor,
        }),
      ),
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
  });
  const data = roster.data?.snapshotId ? roster.data : undefined;
  const guideQuery = useQuery(trpc.civic.getCaliforniaGuide.queryOptions());
  const guide =
    guideQuery.data?.electionDate === ELECTION_DATE
      ? guideQuery.data
      : undefined;
  const officeNote = useOfficeNote();
  const personLines = usePersonLines();

  const matches = useMemo(
    () =>
      (data?.items ?? []).filter((person) => {
        if (!query) return true;
        // The roster prints offices in English; the district is also
        // searchable the way the reader's language writes it.
        const district = districtNumber(person);
        return matchesSearch(
          [
            person.name,
            person.office,
            person.jurisdictionLabel,
            translateAppLabel(language, person.office),
            translateAppLabel(language, KIND_TITLES[person.officeFamily]),
            district ? tx("address.district", { district }) : "",
          ].join(" "),
          query,
        );
      }),
    [data, query, language, tx],
  );
  const shown = chosen
    ? matches.filter((person) => person.officeFamily === chosen)
    : matches;
  const rows: Row[] = data
    ? [
        { type: "kinds", key: "kinds" },
        ...rosterKinds(shown).flatMap(({ kind, groups }): Row[] => [
          { type: "heading", key: kind, kind },
          ...groups.map(
            (group): Row => ({
              type: kind === "statewide" ? "faces" : "race",
              key: `${kind}:${group.id}`,
              group,
            }),
          ),
        ]),
      ]
    : [];

  // Choosing another office, or searching, starts its list at the top.
  const list = useRef<FlatList<Row>>(null);
  const offset = useRef(0);
  const headerHeight = useRef(0);
  const searchTop = useRef(0);
  const choose = (kind?: Kind) => {
    router.setParams({ officeFamily: kind ?? "" });
    if (offset.current > headerHeight.current)
      list.current?.scrollToOffset({
        offset: headerHeight.current,
        animated: false,
      });
  };
  const reset = () => {
    setSearch("");
    router.setParams({ q: "", officeFamily: "" });
  };

  const [coverageOpen, setCoverageOpen] = useState(false);
  const coverageRef = useRef<View>(null);
  const closeCoverage = () => {
    setCoverageOpen(false);
    requestAnimationFrame(() => focusControl(coverageRef.current));
  };

  const open = (person: RosterPerson) =>
    router.push(researchCandidateRoute(person));
  const over = daysUntil(ELECTION_DATE) < 0;
  const day = formatDate(ELECTION_DATE, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const published = data?.coverage.publishedCandidates ?? 0;
  const localNote =
    data?.coverage.localCoverage?.scope === "san_jose"
      ? tx(
          "Only races in the San José area are listed. SD means school district, HSD high school district, CCD community college district, and TA trustee area.",
        )
      : tx("Local coverage is partial. Check your official ballot.");

  const header = (
    <View
      style={s.header}
      onLayout={(event) => {
        headerHeight.current = event.nativeEvent.layout.height;
      }}
    >
      <PlaceFlag place="ca" width={76} />
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={1.4}
        style={s.title}
      >
        {over ? tx("Who ran in California") : tx("Who’s running in California")}
      </Text>
      {data ? (
        <>
          <Text style={s.lead}>
            {over
              ? tx("{count} candidates. Election Day was {date}.", {
                  count: data.coverage.expectedCandidates,
                  date: day,
                })
              : tx("{count} candidates. Election Day is {date}.", {
                  count: data.coverage.expectedCandidates,
                  date: day,
                })}
          </Text>
          <TouchableOpacity
            ref={coverageRef}
            accessibilityRole="button"
            accessibilityHint={tx("What this list covers")}
            activeOpacity={0.7}
            onPress={() => setCoverageOpen(true)}
            style={s.coverage}
          >
            <Text style={s.coverageText}>
              {published
                ? tx(
                    "Names come from the official list. {count} have research Billion has reviewed.",
                    { count: published },
                  )
                : tx(
                    "Names come from the official list. Billion hasn’t reviewed research on them yet.",
                  )}
            </Text>
            <Icon name="info" size={24} color={P.spark} />
          </TouchableOpacity>
          <View
            style={s.search}
            onLayout={(event) => {
              searchTop.current = event.nativeEvent.layout.y;
            }}
          >
            <SearchInput
              style={s.searchField}
              accessibilityLabel={tx("Search candidates")}
              placeholder={tx("Name, office or district")}
              value={search}
              onChangeText={setSearch}
              onFocus={() =>
                list.current?.scrollToOffset({
                  offset: Math.max(0, searchTop.current - 8),
                  animated: true,
                })
              }
              autoCorrect={false}
              returnKeyType="search"
              maxLength={200}
            />
            {search ? (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={tx("Clear search")}
                onPress={() => setSearch("")}
                style={s.clear}
              >
                <Icon name="close" size={16} color={P.inkOnNight} />
              </TouchableOpacity>
            ) : null}
          </View>
        </>
      ) : null}
    </View>
  );

  const renderRow = ({ item }: { item: Row }) => {
    if (item.type === "kinds")
      return (
        <View style={s.kinds}>
          <Pills>
            {[undefined, ...ROSTER_KINDS].map((kind) => (
              <Pill
                key={kind ?? "all"}
                label={
                  kind === undefined
                    ? tx("All offices")
                    : kind === "statewide"
                      ? tx("elections.results.statewide")
                      : kind === "local"
                        ? tx("Local")
                        : tx(KIND_TITLES[kind])
                }
                active={chosen === kind}
                onPress={() => choose(kind)}
              />
            ))}
          </Pills>
        </View>
      );
    if (item.type === "heading")
      return (
        <KindHeading
          kind={item.kind}
          explain={!query}
          localNote={item.kind === "local" ? localNote : undefined}
        />
      );
    if (item.type === "race")
      return <RosterRace group={item.group} onOpen={open} />;
    return (
      <View style={s.faces}>
        <InkRule seed={item.group.id} flush />
        <FaceOff
          office={translateAppLabel(language, item.group.office)}
          note={query ? undefined : officeNote(item.group.office)}
          people={item.group.people.map((person) => {
            const { about, ballot, reviewed } = personLines(person);
            const lines = [about, ballot, reviewed].filter(Boolean);
            const lent = guide?.candidates.find(
              (candidate) =>
                candidateKey(candidate.name, candidate.officeSlug) ===
                candidateKey(
                  person.name,
                  statewideOfficeSlug(person.office) ?? "",
                ),
            );
            return {
              name: person.name,
              party: lines.join(" · ") || undefined,
              photoUrl: lent && candidatePhoto(lent)?.url,
              leading: false,
              label: [person.name, ...lines].join(", "),
              onOpen: () => open(person),
            };
          })}
        />
      </View>
    );
  };

  const facesShown = rows.flatMap((row) =>
    row.type === "faces" ? row.group.people.map((person) => person.name) : [],
  );
  const credited = guide?.candidates.filter((candidate) =>
    facesShown.includes(candidate.name),
  );

  return (
    <View style={s.screen}>
      <NavHeader
        title={tx("Candidates")}
        compact
        onBack={() =>
          router.canGoBack()
            ? router.back()
            : router.replace("/(tabs)/elections")
        }
      />
      <FlatList
        ref={list}
        data={rows}
        keyExtractor={(row) => row.key}
        renderItem={renderRow}
        // The header is the first cell, so the office row is the second.
        stickyHeaderIndices={data ? [1] : undefined}
        initialNumToRender={8}
        onScroll={(event: NativeSyntheticEvent<NativeScrollEvent>) => {
          offset.current = event.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={32}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={s.content}
        ListHeaderComponent={header}
        ListFooterComponent={
          <View style={s.footer}>
            {roster.isPending ? (
              <ActivityIndicator
                accessibilityLabel={tx("Loading candidates")}
                color={P.spark}
              />
            ) : !data ? (
              <>
                <Text accessibilityRole="header" style={s.stateTitle}>
                  {tx("Candidate catalog unavailable")}
                </Text>
                <Text style={s.lead}>{tx("Please try again.")}</Text>
                <PrimaryButton
                  label={tx("Try again")}
                  onPress={() => void roster.refetch()}
                />
              </>
            ) : !shown.length ? (
              <View accessibilityLiveRegion="polite" style={s.state}>
                <Text accessibilityRole="header" style={s.stateTitle}>
                  {tx("No candidates match these filters.")}
                </Text>
                {matches.length ? (
                  <PrimaryButton
                    label={tx("See {count} matches in all offices", {
                      count: matches.length,
                    })}
                    onPress={() => choose()}
                  />
                ) : (
                  <>
                    <Text style={s.lead}>
                      {tx("Try another name, office or district.")}
                    </Text>
                    <PrimaryButton
                      label={tx("Clear search and filters")}
                      onPress={reset}
                    />
                  </>
                )}
              </View>
            ) : null}
            {credited?.length ? <PhotoCredits candidates={credited} /> : null}
            <Text style={s.note}>
              {tx(
                "Check your official ballot for the contests you can vote in.",
              )}
            </Text>
            <SourceLink
              label={tx("Official candidate list")}
              url={data?.coverage.sourceUrl ?? officialRosterUrl}
            />
          </View>
        }
      />
      {roster.isError && data ? (
        <View style={s.stale} accessibilityLiveRegion="polite">
          <Text style={s.note}>{tx("Showing the last loaded results.")}</Text>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => void roster.refetch()}
            style={s.retry}
          >
            <Text style={s.retryText}>{tx("Try again")}</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      {data ? (
        <RosterCoverage
          visible={coverageOpen}
          onClose={closeCoverage}
          roster={data}
        />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: P.canvas },
  content: {
    width: "100%",
    maxWidth: 700,
    alignSelf: "center",
    paddingBottom: 60,
  },
  header: {
    gap: 14,
    paddingHorizontal: DigestSpace.screenPadX,
    paddingTop: 8,
    paddingBottom: 12,
  },
  title: {
    ...sf.heavy,
    fontSize: 38,
    lineHeight: 43,
    letterSpacing: -1.2,
    color: P.inkOnNight,
  },
  lead: { ...sf.regular, fontSize: 19, lineHeight: 26, color: "#E5E5E5" },
  coverage: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 48,
  },
  coverageText: {
    ...sf.regular,
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
    color: P.quiet,
  },
  search: { flexDirection: "row", alignItems: "center", gap: 4 },
  searchField: { flex: 1 },
  clear: {
    width: 44,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  kinds: { backgroundColor: P.canvas, paddingTop: 4 },
  faces: { paddingHorizontal: DigestSpace.screenPadX },
  footer: {
    gap: 18,
    paddingHorizontal: DigestSpace.screenPadX,
    paddingTop: 28,
  },
  state: { gap: 14 },
  stateTitle: {
    ...sf.heavy,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.6,
    color: P.inkOnNight,
  },
  note: { ...sf.regular, fontSize: 15, lineHeight: 21, color: P.quiet },
  stale: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: DigestSpace.screenPadX,
    paddingTop: 8,
    paddingBottom: 28,
  },
  retry: { minHeight: 44, justifyContent: "center" },
  retryText: { ...sf.bold, fontSize: 16, color: P.spark },
});
