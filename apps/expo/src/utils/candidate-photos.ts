/**
 * Whose photograph is shown for a statewide candidate, and who to credit.
 *
 * The official voter guide has a photo only for people who sent one. For the
 * few who did not, these are freely licensed photographs from Wikimedia
 * Commons. Add one only after reading its licence on the page linked here.
 */
export interface CandidatePhoto {
  url: string;
  /** Shown with the picture; some licences require it. */
  credit: string;
  /** Where the picture and its licence are published. */
  page?: string;
}

const COMMONS = "https://commons.wikimedia.org/wiki/File:";
const THUMB = "https://thumb.wikimedia.org/wikipedia/commons/thumb/";

const LENT: Record<string, CandidatePhoto> = {
  "governor:Xavier Becerra": {
    url: `${THUMB}c/c3/HHS_Xavier_Becerra_%28cropped2%29.jpg/500px-HHS_Xavier_Becerra_%28cropped2%29.jpg`,
    credit: "U.S. Department of Health and Human Services, public domain",
    page: `${COMMONS}HHS_Xavier_Becerra_(cropped2).jpg`,
  },
  "governor:Steve Hilton": {
    url: `${THUMB}a/a9/Steve_Hilton_%2854233445987_crop%29.jpg/500px-Steve_Hilton_%2854233445987_crop%29.jpg`,
    credit: "Gage Skidmore, CC BY 2.0, cropped",
    page: `${COMMONS}Steve_Hilton_(54233445987_crop).jpg`,
  },
  "attorney-general:Rob Bonta": {
    url: `${THUMB}2/22/Rob_Bonta_official_portrait_%28cropped%29.jpg/500px-Rob_Bonta_official_portrait_%28cropped%29.jpg`,
    credit:
      "Douglas Despres, California Attorney General’s Office, public domain",
    page: `${COMMONS}Rob_Bonta_official_portrait_(cropped).jpg`,
  },
};

/** The guide's own photo comes first; a lent one only fills a gap. */
export function candidatePhoto(candidate: {
  name: string;
  officeSlug: string;
  photoUrl?: string;
  sourceUrl?: string;
}): CandidatePhoto | undefined {
  if (candidate.photoUrl)
    return {
      url: candidate.photoUrl,
      credit: "California Official Voter Information Guide",
      page: candidate.sourceUrl,
    };
  return LENT[`${candidate.officeSlug}:${candidate.name}`];
}

/** The guide prints parties in capitals; read them as ordinary words. */
export function partyName(label: string): string {
  return label === label.toUpperCase()
    ? label.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase())
    : label;
}
