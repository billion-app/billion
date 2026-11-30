/**
 * The rows of the candidate roster: a kind of job and what it does, then each
 * race with its people. A district is a large circled number, so nothing about
 * a race is repeated beside each name.
 */
import { StyleSheet, TouchableOpacity, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { SymbolView } from "expo-symbols";

import type { AppStringKey } from "~/i18n/app-strings";
import type {
  RosterGroup,
  RosterKind,
  RosterPerson,
} from "~/utils/candidate-roster";
import { BallotText as Text } from "~/components/ballot-evidence/BallotText";
import { Icon } from "~/components/ui/Icon";
import { InkRule } from "~/components/viz/Ink";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { translateAppLabel } from "~/i18n/app-strings";
import { DigestSpace, DigestPalette as P, sf } from "~/styles";
import { statewideOfficeSlug } from "~/utils/candidate-explainer";
import { partyName } from "~/utils/candidate-photos";
import { judgeRole } from "~/utils/candidate-roster";
import { inkBlob, inkNoise } from "~/utils/ink";

export const KIND_TITLES: Record<RosterKind["kind"], AppStringKey> = {
  statewide: "Statewide offices",
  us_house: "U.S. House",
  state_senate: "State Senate",
  state_assembly: "State Assembly",
  board_of_equalization: "Board of Equalization",
  local: "Local offices",
  judicial_retention: "Judges",
};

const KIND_NOTES: Record<RosterKind["kind"], AppStringKey> = {
  statewide: "Every California voter picks these.",
  us_house: "Writes the country’s laws in Washington.",
  state_senate: "One of the two groups that write California’s laws.",
  state_assembly: "The larger of the two groups that write California’s laws.",
  board_of_equalization: "Helps oversee how property is taxed.",
  local: "School boards, city councils, water boards and more.",
  judicial_retention:
    "Nobody runs against them. Voters answer yes or no: should this judge stay?",
};

const OFFICE_NOTES = {
  governor: "Runs the state government and signs or rejects new laws.",
  "lt-governor": "Takes over if the governor can’t serve.",
  sos: "Runs elections and keeps state records.",
  controller: "Pays the state’s bills and checks how money is spent.",
  treasurer: "Manages the state’s cash and borrowing.",
  "attorney-general": "The state’s top lawyer.",
  "insurance-commissioner": "Polices insurance companies.",
  superintendent: "Leads California’s public schools.",
} as const satisfies Record<string, AppStringKey>;

export function useOfficeNote() {
  const { t } = useAppTranslation();
  return (office: string) => {
    const slug = statewideOfficeSlug(office);
    return slug ? t(OFFICE_NOTES[slug]) : undefined;
  };
}

/** What sets a person apart from the others in their race, in words. */
export function usePersonLines() {
  const { t, language } = useAppTranslation();
  return (person: RosterPerson) => {
    const judge = person.officeFamily === "judicial_retention";
    const about = judge
      ? judgeRole(person.office)
      : person.party
        ? partyName(translateAppLabel(language, person.party))
        : undefined;
    const ballot =
      person.ballotStatus === "withdrawn_on_ballot"
        ? t("Withdrawn; name remains on ballot")
        : person.ballotStatus === "qualified_write_in"
          ? t("Write-in: the name is not printed on the ballot")
          : undefined;
    return {
      about,
      ballot,
      reviewed:
        person.status === "published" ? t("Reviewed research") : undefined,
    };
  };
}

export function KindHeading({
  kind,
  explain,
  localNote,
}: {
  kind: RosterKind["kind"];
  /** Left out while searching, where the matches matter more. */
  explain: boolean;
  /** Where the local races listed here are. */
  localNote?: string;
}) {
  const { t } = useAppTranslation();
  const numbered =
    kind === "us_house" ||
    kind === "state_senate" ||
    kind === "state_assembly" ||
    kind === "board_of_equalization";
  return (
    <View style={s.kind}>
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={1.4}
        style={s.kindTitle}
      >
        {t(KIND_TITLES[kind])}
      </Text>
      {explain ? (
        <>
          <Text style={s.kindNote}>{t(KIND_NOTES[kind])}</Text>
          {numbered ? (
            <Text style={s.aside}>
              {t("The circled number is the district.")}
            </Text>
          ) : null}
          {kind === "judicial_retention" ? (
            <Text style={s.aside}>
              {t(
                "The Supreme Court is the state’s highest court. The appellate districts are its Courts of Appeal, one level below.",
              )}
            </Text>
          ) : null}
          {localNote ? <Text style={s.aside}>{localNote}</Text> : null}
        </>
      ) : null}
    </View>
  );
}

const RING = 64;

function DistrictRing({ district, seed }: { district: string; seed: string }) {
  const { t } = useAppTranslation();
  return (
    <View
      style={s.ring}
      accessible
      accessibilityRole="header"
      accessibilityLabel={t("address.district", { district })}
    >
      <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
        <Path
          d={inkBlob(
            { x: RING / 2, y: RING / 2 },
            RING / 2 - 7,
            inkNoise(seed),
          )}
          fill="none"
          stroke={P.spark}
          strokeWidth={2.2}
          strokeLinecap="round"
        />
      </Svg>
      <Text style={s.number} maxFontSizeMultiplier={1.2}>
        {district}
      </Text>
    </View>
  );
}

function PersonRow({
  person,
  onOpen,
}: {
  person: RosterPerson;
  onOpen: (person: RosterPerson) => void;
}) {
  const { t, language } = useAppTranslation();
  const { about, ballot, reviewed } = usePersonLines()(person);
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={[
        person.name,
        translateAppLabel(language, person.office),
        person.officeFamily === "judicial_retention" ? undefined : about,
        ballot,
        reviewed,
      ]
        .filter(Boolean)
        .join(". ")}
      accessibilityHint={t("Opens the candidate page")}
      activeOpacity={0.7}
      onPress={() => onOpen(person)}
      style={s.person}
    >
      <View style={s.personCopy}>
        <Text style={s.name}>{person.name}</Text>
        {about ? <Text style={s.about}>{about}</Text> : null}
        {ballot ? <Text style={s.about}>{ballot}</Text> : null}
        {reviewed ? (
          <View style={s.reviewed}>
            <SymbolView
              name="checkmark.seal.fill"
              size={18}
              tintColor={P.spark}
              resizeMode="scaleAspectFit"
              fallback={<Icon name="check" size={16} color={P.spark} />}
            />
            <Text style={s.reviewedText}>{reviewed}</Text>
          </View>
        ) : null}
      </View>
      <Icon name="chevR" size={16} color={P.spark} />
    </TouchableOpacity>
  );
}

export function RosterRace({
  group,
  onOpen,
}: {
  group: RosterGroup;
  onOpen: (person: RosterPerson) => void;
}) {
  const { t, language } = useAppTranslation();
  const heading =
    group.court === undefined
      ? translateAppLabel(language, group.office)
      : group.court || t("Supreme Court");
  const people = (
    <View style={s.people}>
      {group.people.map((person) => (
        <PersonRow
          key={person.identity.candidateId}
          person={person}
          onOpen={onOpen}
        />
      ))}
    </View>
  );
  return (
    <View style={s.race}>
      <InkRule seed={group.id} />
      {group.district ? (
        <View style={s.numbered}>
          <DistrictRing district={group.district} seed={group.id} />
          {people}
        </View>
      ) : (
        <View style={s.titled}>
          <Text accessibilityRole="header" style={s.raceTitle}>
            {heading}
          </Text>
          {people}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  kind: {
    gap: 8,
    paddingHorizontal: DigestSpace.screenPadX,
    paddingTop: 34,
    paddingBottom: 14,
  },
  kindTitle: {
    ...sf.heavy,
    fontSize: 32,
    lineHeight: 37,
    letterSpacing: -1,
    color: P.inkOnNight,
  },
  kindNote: { ...sf.regular, fontSize: 19, lineHeight: 26, color: "#E5E5E5" },
  aside: { ...sf.regular, fontSize: 15, lineHeight: 21, color: P.quiet },
  race: { gap: 8 },
  numbered: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 18,
    paddingHorizontal: DigestSpace.screenPadX,
    paddingBottom: 8,
  },
  titled: {
    paddingHorizontal: DigestSpace.screenPadX,
    paddingTop: 8,
    paddingBottom: 8,
  },
  raceTitle: {
    ...sf.bold,
    fontSize: 16,
    lineHeight: 22,
    color: P.spark,
  },
  ring: {
    width: RING,
    height: RING,
    marginTop: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  number: {
    ...sf.heavy,
    fontSize: 27,
    color: P.spark,
    fontVariant: ["tabular-nums"],
  },
  people: { flex: 1, minWidth: 0, alignSelf: "stretch" },
  person: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    paddingVertical: 10,
  },
  personCopy: { flex: 1, minWidth: 0, gap: 2 },
  name: {
    ...sf.bold,
    fontSize: 21,
    lineHeight: 27,
    letterSpacing: -0.4,
    color: P.inkOnNight,
  },
  about: { ...sf.regular, fontSize: 16, lineHeight: 21, color: P.quiet },
  reviewed: { flexDirection: "row", alignItems: "center", gap: 6 },
  reviewedText: { ...sf.semibold, fontSize: 15, color: P.spark },
});
