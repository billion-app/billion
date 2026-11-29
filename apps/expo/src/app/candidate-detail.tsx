import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { EvidenceSelection } from "~/components/candidate-research/EvidenceSheet";
import { SourceLink } from "~/components/ballot-evidence/BallotEvidence";
import { BallotReadingText } from "~/components/ballot-evidence/BallotReadingCard";
import {
  CandidateCoverage,
  CandidateIndependentBrief,
} from "~/components/ballot-evidence/CandidateBrief";
import { candidateDetailText } from "~/components/ballot-evidence/CandidateDisclosure";
import { GuideVoteDetails } from "~/components/ballot/GuideVoteResult";
import { PortraitPrint } from "~/components/ballot/PortraitPrint";
import { CandidateResearchBody } from "~/components/candidate-research/CandidateResearchBody";
import {
  CandidateMoneyChapter,
  CandidateQuestion,
  CandidateResearchPrompt,
  CandidateStatementChapter,
} from "~/components/candidate-research/CandidateResearchCards";
import { CanonicalCandidateDetail } from "~/components/candidate-research/CanonicalCandidateDetail";
import { DrawnSheet } from "~/components/candidate-research/DrawnSheet";
import { EvidenceSheet } from "~/components/candidate-research/EvidenceSheet";
import { CardTranslationNotice } from "~/components/CardTranslationNotice";
import { OfficeRole } from "~/components/office-role/OfficeRole";
import { Text } from "~/components/Themed";
import { Card, Icon, NavHeader } from "~/components/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { translateAppLabel } from "~/i18n/app-strings";
import { colors, hair, DigestPalette as P, planes, sf } from "~/styles";
import { trpc } from "~/utils/api";
import { candidateBriefPreview } from "~/utils/candidate-brief-preview";
import {
  candidateBackgroundReady,
  canMatchCaliforniaGuide,
  ELECTION_DATE,
  findGuideCandidate,
  isJudicialResearchContext,
  parseBallotCandidate,
  statewideOfficeName,
  statewideOfficeSlug,
} from "~/utils/candidate-explainer";
import { candidatePhoto, partyName } from "~/utils/candidate-photos";
import { resolveOfficeRole } from "~/utils/office-role";

/** Contest routes pass JSON string arrays. Drop anything that is not a short label. */
function routeStringList(value: string | undefined): string[] | undefined {
  if (!value) return undefined;
  try {
    const raw: unknown = JSON.parse(value);
    if (!Array.isArray(raw)) return undefined;
    const items = raw
      .filter(
        (item): item is string =>
          typeof item === "string" &&
          item.trim().length > 0 &&
          item.length <= 80,
      )
      .slice(0, 8);
    return items.length ? items : undefined;
  } catch {
    return undefined;
  }
}

function LegacyCandidateDetailScreen() {
  const {
    t: tx,
    locale: appLocale,
    language: uiLanguage,
  } = useAppTranslation();

  const router = useRouter();
  const params = useLocalSearchParams<{
    providerContestId?: string;
    name?: string;
    office?: string;
    state?: string;
    electionDate?: string;
    district?: string;
    districtId?: string;
    roles?: string;
    levels?: string;
    candidate?: string;
    briefPreview?: string;
    tab?: string;
  }>();
  const fromBallot = parseBallotCandidate(params.candidate, params.name);
  const office = params.office ? statewideOfficeSlug(params.office) : undefined;
  const lookupGuide =
    !!fromBallot &&
    !!office &&
    canMatchCaliforniaGuide(
      params.state,
      params.electionDate,
      params.districtId,
    );
  const query = useQuery({
    ...trpc.civic.getCaliforniaGuide.queryOptions(),
    enabled: !fromBallot || lookupGuide,
  });
  const guide =
    (!fromBallot || lookupGuide) &&
    query.data?.electionDate === ELECTION_DATE &&
    office &&
    params.name
      ? findGuideCandidate(query.data.candidates, params.name, office)
      : undefined;
  const routeName = params.name?.trim();
  const candidate = fromBallot
    ? {
        ...guide,
        ...fromBallot,
        statement: fromBallot.statement?.trim()
          ? fromBallot.statement
          : guide?.statement,
        party: fromBallot.party ?? guide?.party,
        photoUrl: fromBallot.photoUrl ?? guide?.photoUrl,
      }
    : (guide ??
      (query.isError && routeName
        ? {
            name: routeName,
            party: undefined,
            statement: undefined,
            photoUrl: undefined,
          }
        : undefined));
  const canLoadBallotResearch =
    !!fromBallot &&
    params.state === "CA" &&
    params.electionDate === ELECTION_DATE &&
    !!params.office &&
    !!params.districtId;
  const canLoadGuideResearch =
    !!guide &&
    !!office &&
    !query.isError &&
    (fromBallot
      ? lookupGuide
      : (!params.state || params.state === "CA") &&
        (!params.electionDate || params.electionDate === ELECTION_DATE) &&
        (!params.districtId ||
          params.districtId === "ocd-division/country:us/state:ca"));
  const guideResearchQuery = useQuery({
    ...trpc.candidateBriefs.forGuideCandidate.queryOptions({
      name: guide?.name ?? "",
      officeSlug: office ?? "governor",
      language: uiLanguage,
    }),
    enabled: canLoadGuideResearch && !canLoadBallotResearch,
    staleTime: 0,
    refetchInterval: (query) =>
      query.state.data?.status === "published" &&
      query.state.data.race.translationState === "pending"
        ? 3_000
        : 30_000,
  });
  const ballotResearchQuery = useQuery({
    ...trpc.candidateBriefs.forBallotCandidate.queryOptions({
      electionDate: params.electionDate ?? ELECTION_DATE,
      name: fromBallot?.name ?? "unavailable",
      office: params.office ?? "unavailable",
      jurisdiction: params.districtId ?? "ocd-division/country:us/state:ca",
      providerIdentity:
        fromBallot?.providerIdentity && params.providerContestId
          ? {
              ...fromBallot.providerIdentity,
              contestId: params.providerContestId,
            }
          : undefined,
      language: uiLanguage,
    }),
    enabled: canLoadBallotResearch,
    staleTime: 0,
    refetchInterval: 30_000,
  });
  const researchQuery = canLoadBallotResearch
    ? ballotResearchQuery
    : guideResearchQuery;
  const canLoadResearch = canLoadBallotResearch || canLoadGuideResearch;
  const [now, setNow] = useState(() => Date.now());
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [selection, setSelection] = useState<
    (EvidenceSelection & { revisionId: string }) | null
  >(null);
  const expiresAt =
    researchQuery.data?.status === "published"
      ? researchQuery.data.race.manifest.expiresAt
      : undefined;
  useEffect(() => {
    if (!expiresAt) return;
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.max(0, Date.parse(expiresAt) - Date.now()) + 1,
    );
    return () => clearTimeout(timer);
  }, [expiresAt]);
  const research =
    canLoadResearch &&
    !researchQuery.isError &&
    researchQuery.data?.status === "published" &&
    Date.parse(researchQuery.data.race.manifest.expiresAt) >
      Math.max(now, researchQuery.dataUpdatedAt)
      ? researchQuery.data
      : null;
  const judicial = isJudicialResearchContext({
    release:
      researchQuery.data?.status === "published"
        ? researchQuery.data.race.manifest
        : undefined,
    ballotOffice: fromBallot ? params.office : undefined,
  });
  const researchedCandidate = research?.race.manifest.members.find(
    (member) => member.candidateId === research.identity.candidateId,
  );
  const brief =
    researchedCandidate?.name === candidate?.name
      ? research?.race.briefs.find(
          (item) => item.identity.candidateId === research.identity.candidateId,
        )
      : undefined;
  const researchTab =
    params.tab === "money" || params.tab === "sources" ? params.tab : "brief";
  const openResearch = (next: Record<string, string>, promise = false) => {
    if (!research) return;
    router.push({
      pathname: promise ? "/candidate-promise" : "/candidate-research",
      params: { race: research.releaseId, ...next },
    });
  };
  const statementCitation = fromBallot?.citations?.find(
    (item) => item.field === "statement",
  );
  const usingGuideStatement =
    !!guide && !!guide.statement?.trim() && !fromBallot?.statement?.trim();
  const sourceUrl = usingGuideStatement
    ? guide.sourceUrl
    : statementCitation?.sourceUrl;
  const fetchedAt = usingGuideStatement
    ? query.data?.fetchedAt
    : statementCitation?.fetchedAt;
  const previewBrief =
    fromBallot?.name === "Morgan Lee (fictional)"
      ? candidateBriefPreview(params.briefPreview)
      : undefined;
  const electionOfficeUrl = guide
    ? "https://www.sos.ca.gov/elections/voting-resources/county-elections-offices"
    : "https://www.usa.gov/state-election-office";

  const identityTags = [
    fromBallot ? params.district?.trim() : undefined,
    candidate?.party
      ? partyName(translateAppLabel(uiLanguage, candidate.party))
      : "",
  ].filter((tag): tag is string => !!tag);

  const statementSourceLabel = sourceUrl
    ? usingGuideStatement
      ? tx("Original statement · California voter guide")
      : tx("Original statement · {value1}", {
          value1: statementCitation?.sourceName ?? tx("source"),
        })
    : undefined;

  const backgroundOffice = statewideOfficeName(
    guide?.officeName ?? params.office,
  );
  const electionDate =
    params.electionDate ??
    query.data?.electionDate ??
    (office ? ELECTION_DATE : undefined) ??
    "";
  const backgroundYear = Number(electionDate.slice(0, 4));
  const explicitState = params.state?.trim();
  const backgroundState =
    explicitState?.length === 2
      ? explicitState.toUpperCase()
      : (guide ?? office)
        ? "CA"
        : undefined;
  const trimmedDistrict = params.district?.trim();
  const backgroundDistrict =
    trimmedDistrict && trimmedDistrict.length > 0 ? trimmedDistrict : undefined;
  const backgroundRoles = routeStringList(params.roles);
  const backgroundLevels = routeStringList(params.levels);
  const suppliedBiography = fromBallot?.biography?.trim();
  const backgroundQuery = useQuery({
    ...trpc.civic.getCandidateBackground.queryOptions({
      name: params.name ?? candidate?.name ?? "",
      office: backgroundOffice ?? "",
      state: backgroundState,
      district: backgroundDistrict,
      party: fromBallot?.party,
      roles: backgroundRoles,
      level: backgroundLevels,
      electionYear: Number.isInteger(backgroundYear)
        ? backgroundYear
        : new Date().getUTCFullYear(),
    }),
    enabled:
      !suppliedBiography &&
      !!(params.name ?? candidate?.name) &&
      !!backgroundOffice &&
      (!fromBallot || candidateBackgroundReady(lookupGuide, query.isPending)),
  });
  const publicBiography = suppliedBiography
    ? {
        biography: suppliedBiography,
        sourceName:
          fromBallot?.citations?.find((item) => item.field === "biography")
            ?.sourceName ?? tx("ballot provider"),
        sourceUrl: fromBallot?.citations?.find(
          (item) => item.field === "biography",
        )?.sourceUrl,
        photoUrl: fromBallot?.photoUrl,
      }
    : backgroundQuery.data;

  const lentPhoto =
    guide && !candidate?.photoUrl ? candidatePhoto(guide) : undefined;
  const portraitUrl =
    candidate?.photoUrl ?? lentPhoto?.url ?? publicBiography?.photoUrl;
  const portraitSource = lentPhoto
    ? lentPhoto.page
    : fromBallot?.photoUrl
      ? fromBallot.citations?.find((item) => item.field === "photoUrl")
          ?.sourceUrl
      : guide?.photoUrl
        ? guide.sourceUrl
        : publicBiography?.photoUrl
          ? publicBiography.sourceUrl
          : undefined;

  const officeGuideAvailable =
    !!guide?.officeDuties?.length ||
    !!resolveOfficeRole(
      {
        office: guide?.officeName ?? params.office,
        state: guide ? "CA" : params.state,
        districtId: guide
          ? "ocd-division/country:us/state:ca"
          : params.districtId,
      },
      uiLanguage,
    );

  /** Said under the name only when it changes what a voter should do. */
  const ballotNote =
    fromBallot?.ballotStatus === "withdrewStillOnBallot" ||
    researchedCandidate?.ballotStatus === "withdrawn_on_ballot"
      ? {
          icon: "alert" as const,
          text: tx("Withdrawn; name remains on the ballot"),
        }
      : fromBallot?.ballotStatus === "onBallot"
        ? { icon: "info" as const, text: tx("Listed on your ballot") }
        : undefined;

  return (
    <View style={s.screen}>
      <NavHeader
        title={tx("Candidate")}
        tone="dark"
        onBack={() => router.back()}
      />
      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
      >
        {!fromBallot && query.isPending ? (
          <ActivityIndicator color={P.spark} />
        ) : null}
        {!fromBallot && query.isError && !candidate ? (
          <Card style={s.panel}>
            <Text accessibilityRole="header" style={s.sectionTitle}>
              {tx("Candidate details couldn’t load")}
            </Text>
            <Text style={s.body}>
              {tx(
                "Try again, or check your election office for the official candidate list.",
              )}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => void query.refetch()}
              style={[s.action, s.retryAction]}
            >
              <Text style={[s.actionText, { color: colors.white }]}>
                {tx("Try again")}
              </Text>
            </TouchableOpacity>
            <SourceLink
              label={tx("Find your election office")}
              url={electionOfficeUrl}
            />
          </Card>
        ) : null}
        {!query.isPending && !query.isError && !candidate ? (
          <Card style={s.panel}>
            <Text style={s.heading}>{tx("Candidate unavailable")}</Text>
            <Text style={s.body}>
              {tx(
                "This person is not in the current official voter guide. Return to the guide to choose a candidate.",
              )}
            </Text>
          </Card>
        ) : null}
        {candidate ? (
          <>
            <View style={s.hero}>
              {previewBrief ? (
                <Text style={s.fixtureLabel}>
                  {tx("Fictional preview · not published")}
                </Text>
              ) : null}
              <PortraitPrint
                name={candidate.name}
                photoUrl={portraitUrl}
                style={s.portrait}
                label={tx("Portrait of {value1}", { value1: candidate.name })}
              />
              <View style={s.identityText}>
                <Text accessibilityRole="header" style={s.name}>
                  {candidate.name}
                </Text>
                <Text style={s.office}>
                  {[
                    translateAppLabel(
                      uiLanguage,
                      guide?.officeName ??
                        backgroundOffice ??
                        tx("Office unavailable"),
                    ),
                    ...identityTags,
                  ].join(" · ")}
                </Text>
              </View>
              {ballotNote ? (
                <View style={s.statusRow}>
                  <Icon name={ballotNote.icon} size={18} color={P.spark} />
                  <Text style={[s.body, { flexShrink: 1 }]}>
                    {ballotNote.text}
                  </Text>
                </View>
              ) : null}
              {guide && office && !brief && (
                <GuideVoteDetails
                  electionDate={ELECTION_DATE}
                  candidateKey={`${office}:${guide.name}`}
                />
              )}
            </View>

            {research && brief ? (
              <>
                <CardTranslationNotice
                  items={[research.race]}
                  isError={researchQuery.isError}
                  onRetry={() => void researchQuery.refetch()}
                />
                <Text style={s.muted}>
                  {tx("Reviewed {value1}", {
                    value1: new Date(
                      research.race.reviewedAt,
                    ).toLocaleDateString(appLocale, { timeZone: "UTC" }),
                  })}
                </Text>
                <CandidateResearchBody
                  key={brief.revisionId}
                  brief={brief}
                  judicial={judicial}
                  reviewedAt={research.race.reviewedAt}
                  tab={researchTab}
                  onTab={(tab) => router.setParams({ tab })}
                  onDonor={(donor) =>
                    openResearch({
                      person: research.identity.candidateId,
                      tab: "money",
                      donor,
                    })
                  }
                  onPromise={(promise) =>
                    openResearch(
                      { person: research.identity.candidateId, promise },
                      true,
                    )
                  }
                  onCompare={() => openResearch({ view: "compare" })}
                  open={(ids, title, restoreFocus) =>
                    setSelection({
                      ids,
                      title,
                      restoreFocus,
                      revisionId: brief.revisionId,
                    })
                  }
                />
              </>
            ) : judicial ? (
              <>
                {canLoadResearch && researchQuery.isPending ? (
                  <ActivityIndicator
                    accessibilityLabel={tx("Loading candidate research")}
                    color={P.spark}
                  />
                ) : null}
                {canLoadResearch && researchQuery.isError ? (
                  <Card style={s.panel}>
                    <Text style={s.heading}>
                      {tx("Research couldn’t load")}
                    </Text>
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={() => void researchQuery.refetch()}
                      style={[s.action, s.retryAction]}
                    >
                      <Text style={[s.actionText, { color: colors.white }]}>
                        {tx("Try again")}
                      </Text>
                    </TouchableOpacity>
                  </Card>
                ) : null}
                {(!canLoadResearch || !researchQuery.isPending) && (
                  <Card style={s.panel}>
                    <Text accessibilityRole="header" style={s.sectionTitle}>
                      {tx("Judicial record")}
                    </Text>
                    <Text style={s.body}>
                      {tx(
                        "Reviewed research is not yet available for this candidate.",
                      )}
                    </Text>
                    <Text style={s.muted}>
                      {tx(
                        "No reviewed judicial record sources are available yet.",
                      )}
                    </Text>
                    {publicBiography ? (
                      <View style={{ gap: 12 }}>
                        <Text style={s.muted}>
                          {tx(
                            "{value1} biography · not an independent assessment or a record of votes",
                            { value1: publicBiography.sourceName },
                          )}
                        </Text>
                        <BallotReadingText text={publicBiography.biography} />
                        <SourceLink
                          label={tx("Biography · {value1}", {
                            value1: publicBiography.sourceName,
                          })}
                          url={publicBiography.sourceUrl}
                          prominence="primary"
                        />
                      </View>
                    ) : null}
                    <SourceLink
                      label={tx(
                        "Find the election office and official candidate list",
                      )}
                      url={electionOfficeUrl}
                      prominence="primary"
                    />
                  </Card>
                )}
                <OfficeRole
                  office={params.office}
                  state={params.state}
                  districtId={params.districtId}
                />
              </>
            ) : (
              <>
                {canLoadResearch && researchQuery.isPending ? (
                  <ActivityIndicator
                    accessibilityLabel={tx("Loading candidate research")}
                    color={P.spark}
                  />
                ) : canLoadResearch && researchQuery.isError ? (
                  <Card style={s.panel}>
                    <Text style={s.heading}>
                      {tx("Research couldn’t load")}
                    </Text>
                    <Text style={s.body}>{tx("Please try again.")}</Text>
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={() => void researchQuery.refetch()}
                      style={[s.action, s.retryAction]}
                    >
                      <Text style={[s.actionText, { color: colors.white }]}>
                        {tx("Try again")}
                      </Text>
                    </TouchableOpacity>
                  </Card>
                ) : null}
                <View style={s.questions}>
                  <CandidateQuestion
                    topic="plans"
                    question={tx("What do they want?")}
                    available={!!candidate.statement}
                  >
                    {candidate.statement ? (
                      <CandidateStatementChapter
                        attribution={
                          usingGuideStatement
                            ? tx(
                                "Supplied by the candidate. California does not check these claims for accuracy.",
                              )
                            : tx(
                                "Supplied by a ballot provider. Claims have not been independently checked by Billion.",
                              )
                        }
                        sourceLabel={statementSourceLabel}
                        sourceUrl={sourceUrl}
                      />
                    ) : (
                      <Text style={s.muted}>
                        {tx(
                          "A candidate statement has not been supplied here. Check the official guide for available statements.",
                        )}
                      </Text>
                    )}
                    {previewBrief && (
                      <CandidateIndependentBrief
                        brief={previewBrief}
                        reviewedAt={new Date(
                          "2026-10-02T12:00:00Z",
                        ).toLocaleDateString(appLocale)}
                        topics={[
                          "priorities",
                          "mechanisms",
                          "effects",
                          "tradeoffs",
                          "unknowns",
                        ]}
                      />
                    )}
                    {!candidate.statement && (
                      <CandidateResearchPrompt
                        questions={[
                          tx("What specific change do they say they want?"),
                          tx(
                            "Do they name a timeline, a cost, or who else must agree?",
                          ),
                          tx(
                            "Which claims have no linked document or outside record behind them?",
                          ),
                        ]}
                      />
                    )}
                    {!sourceUrl && (
                      <SourceLink
                        label={tx("Find your official voter guide")}
                        url={electionOfficeUrl}
                        prominence="primary"
                      />
                    )}
                  </CandidateQuestion>

                  <CandidateQuestion
                    topic="record"
                    question={tx("What have they done?")}
                    available={!!publicBiography || !!previewBrief}
                  >
                    {publicBiography ? (
                      <View style={{ gap: 12 }}>
                        <Text style={s.muted}>
                          {tx(
                            "{value1} biography · not an independent assessment or a record of votes",
                            { value1: publicBiography.sourceName },
                          )}
                        </Text>
                        <BallotReadingText text={publicBiography.biography} />
                        <SourceLink
                          prominence="primary"
                          label={tx("Biography · {value1}", {
                            value1: publicBiography.sourceName,
                          })}
                          url={publicBiography.sourceUrl}
                        />
                      </View>
                    ) : null}
                    {backgroundQuery.isPending && !publicBiography ? (
                      <ActivityIndicator color={P.spark} />
                    ) : null}

                    {previewBrief && (
                      <CandidateIndependentBrief
                        brief={previewBrief}
                        reviewedAt={new Date(
                          "2026-10-02T12:00:00Z",
                        ).toLocaleDateString(appLocale)}
                        topics={["record"]}
                      />
                    )}
                    {!publicBiography &&
                      !backgroundQuery.isPending &&
                      !previewBrief && (
                        <Text style={s.muted}>
                          {tx(
                            "Background records have not been supplied here. Missing information is not a judgment of this candidate.",
                          )}
                        </Text>
                      )}
                    <CandidateResearchPrompt
                      questions={[
                        tx(
                          "Which roles have they held, and who documented that work?",
                        ),
                        tx(
                          "If they served in public office, where are the meeting minutes or recorded votes?",
                        ),
                        tx(
                          "Who wrote each source, and when was it published or retrieved?",
                        ),
                      ]}
                    />
                    <SourceLink
                      label={tx(
                        "Find the election office and official candidate list",
                      )}
                      url={electionOfficeUrl}
                      prominence="primary"
                    />
                  </CandidateQuestion>

                  <CandidateQuestion
                    topic="money"
                    question={tx("Who pays for it?")}
                    available={false}
                  >
                    <CandidateMoneyChapter
                      state={guide ? "CA" : params.state}
                      office={guide?.officeName ?? params.office}
                    />
                  </CandidateQuestion>

                  <CandidateQuestion
                    topic="job"
                    question={tx("What can this job do?")}
                    available={officeGuideAvailable}
                  >
                    {(!guide?.officeDuties?.length ||
                      resolveOfficeRole(
                        {
                          office: guide.officeName,
                          state: "CA",
                          districtId: "ocd-division/country:us/state:ca",
                        },
                        uiLanguage,
                      )) && (
                      <OfficeRole
                        office={guide?.officeName ?? params.office}
                        state={guide ? "CA" : params.state}
                        districtId={
                          guide
                            ? "ocd-division/country:us/state:ca"
                            : params.districtId
                        }
                      />
                    )}

                    {!!guide?.officeDuties?.length && (
                      <View style={{ gap: 12 }}>
                        <Text accessibilityRole="header" style={s.sectionTitle}>
                          {tx("Official office responsibilities")}
                        </Text>
                        {guide.officeDuties.map((duty, index) => (
                          <Text key={index} style={s.body}>
                            {duty}
                          </Text>
                        ))}
                        <SourceLink
                          label={tx("California official voter guide")}
                          url={guide.sourceUrl}
                        />
                      </View>
                    )}

                    <CandidateResearchPrompt
                      questions={[
                        tx("Which decisions actually belong to this office?"),
                        tx(
                          "Who controls the budget, and whose approval does a proposal need?",
                        ),
                        tx("How would the candidate act within those limits?"),
                      ]}
                    />
                    <SourceLink
                      label={tx("Find your election office")}
                      url={electionOfficeUrl}
                      prominence="primary"
                    />
                  </CandidateQuestion>
                </View>
              </>
            )}

            <View style={s.footer}>
              {brief && guide && office ? (
                <GuideVoteDetails
                  electionDate={ELECTION_DATE}
                  candidateKey={`${office}:${guide.name}`}
                />
              ) : null}
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => setSourcesOpen(true)}
                style={s.sourcesRow}
              >
                <Icon name="link" size={20} color={P.spark} />
                <Text style={s.sourcesText}>
                  {tx("Sources and corrections")}
                </Text>
              </TouchableOpacity>
              <DrawnSheet
                visible={sourcesOpen}
                title={tx("Sources and corrections")}
                onClose={() => setSourcesOpen(false)}
              >
                {!judicial && !brief && !previewBrief ? (
                  <CandidateCoverage
                    hasStatement={!!candidate.statement}
                    officeUrl={electionOfficeUrl}
                  />
                ) : null}
                {sourceUrl ? (
                  <SourceLink
                    label={
                      usingGuideStatement
                        ? tx("Candidate statement · official guide")
                        : tx("Candidate statement · {value1}", {
                            value1:
                              statementCitation?.sourceName ??
                              tx("ballot provider"),
                          })
                    }
                    url={sourceUrl}
                  />
                ) : null}
                {portraitUrl && portraitSource ? (
                  <SourceLink
                    label={
                      lentPhoto
                        ? tx("Portrait · {value1}", {
                            value1: lentPhoto.credit,
                          })
                        : fromBallot?.photoUrl
                          ? tx("Portrait · ballot provider")
                          : guide?.photoUrl
                            ? tx("Portrait · California voter guide")
                            : tx("Portrait · {value1}", {
                                value1:
                                  publicBiography?.sourceName ?? tx("source"),
                              })
                    }
                    url={portraitSource}
                  />
                ) : null}
                {guide && !usingGuideStatement ? (
                  <SourceLink
                    label={tx("Official voter guide")}
                    url={guide.sourceUrl}
                  />
                ) : null}
                {guide ? (
                  <SourceLink
                    label={tx("About candidate statements")}
                    url="https://voterguide.sos.ca.gov/voter-info/info-about-candidate-statements.htm"
                  />
                ) : null}
                {fetchedAt ? (
                  <Text style={s.muted}>
                    {tx("{value1} retrieved {value2}", {
                      value1: usingGuideStatement
                        ? tx("Guide")
                        : tx("Statement"),
                      value2: new Date(fetchedAt).toLocaleDateString(
                        appLocale,
                        {
                          timeZone: "UTC",
                        },
                      ),
                    })}
                  </Text>
                ) : null}
                <Text style={s.muted}>
                  {guide
                    ? tx(
                        "This guide covers statewide offices. Check your county ballot for all contests, eligibility, write-in, or withdrawal updates.",
                      )
                    : tx(
                        "Check your election office for eligibility, write-in, or withdrawal updates.",
                      )}
                </Text>
                <SourceLink
                  label={tx("Report a correction to Billion")}
                  url="https://billion-news.app/support"
                />
              </DrawnSheet>
            </View>
          </>
        ) : null}
      </ScrollView>
      {selection && selection.revisionId === brief?.revisionId ? (
        <EvidenceSheet
          key={`${brief.revisionId}-${selection.title}`}
          selection={selection}
          evidence={brief.evidence}
          onClose={() => setSelection(null)}
          fictional={false}
        />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: P.canvas },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 64,
    gap: 14,
  },
  hero: { alignItems: "center", gap: 14, paddingBottom: 16 },
  fixtureLabel: {
    ...candidateDetailText,
    color: P.spark,
    ...sf.semibold,
  },
  portrait: { width: "66%", marginTop: 6, marginBottom: 6 },
  identityText: { alignItems: "center", gap: 4 },
  name: {
    color: P.inkOnNight,
    ...sf.heavy,
    fontSize: 34,
    lineHeight: 39,
    letterSpacing: -1,
    textAlign: "center",
  },
  office: {
    color: P.inkOnNight,
    ...sf.semibold,
    fontSize: 19,
    textAlign: "center",
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  questions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 30,
    paddingTop: 14,
  },
  sourcesRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    minHeight: 56,
  },
  sourcesText: { ...sf.bold, fontSize: 17, color: P.inkOnNight },
  lede: {
    color: P.inkOnNight,
    ...sf.regular,
    fontSize: 14,
    lineHeight: 21,
    opacity: 0.85,
  },
  muted: { ...candidateDetailText, fontSize: 16, lineHeight: 23 },
  rowText: { flex: 1, flexShrink: 1 },
  sectionTitle: {
    color: P.inkOnNight,
    ...sf.bold,
    fontSize: 20,
    lineHeight: 26,
  },

  panel: {
    padding: 16,
    gap: 13,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: hair[1],
    borderLeftWidth: 3,
    borderLeftColor: colors.bill,
  },
  panelLabel: {
    color: P.inkOnNight,
    ...sf.bold,
    fontSize: 17,
  },
  action: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8 },
  retryAction: {
    backgroundColor: planes.slate,
    borderWidth: 1,
    borderColor: hair[1],
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    justifyContent: "center",
  },
  actionText: {
    flexShrink: 1,
    color: colors.white,
    ...sf.semibold,
    fontSize: 12,
  },
  heading: {
    color: P.inkOnNight,
    ...sf.bold,
    fontSize: 18,
  },
  body: { ...candidateDetailText, fontSize: 18, lineHeight: 26 },
  footer: { gap: 10, paddingTop: 8 },
  footerTitle: {
    color: P.inkOnNight,
    ...sf.bold,
    fontSize: 18,
  },
});

export default function CandidateDetailScreen() {
  const params = useLocalSearchParams<{
    researchIdentity?: string;
    name?: string;
  }>();
  return params.researchIdentity ? (
    <CanonicalCandidateDetail
      identityParam={params.researchIdentity}
      expectedName={params.name}
    />
  ) : (
    <LegacyCandidateDetailScreen />
  );
}
