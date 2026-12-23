import type { FloorChamber } from "@acme/validators";

import { fetchWithRetry, isNotFound } from "../utils/fetch.js";

// senate.gov and clerk.house.gov serve these files to browsers. A request
// that names no browser can be answered with a block page.
const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export function floorLogUrl(
  chamber: FloorChamber,
  day: string,
  currentYear: number,
): string {
  const [year, month, date] = day.split("-");
  if (chamber === "House") {
    return `https://clerk.house.gov/floor/${year}${month}${date}.xml`;
  }
  const folder = Number(year) === currentYear ? "" : `${year}/`;
  return `https://www.senate.gov/legislative/LIS/floor_activity/${folder}${month}_${date}_${year}_Senate_Floor.xml`;
}

export async function fetchFloorLog(
  chamber: FloorChamber,
  day: string,
  currentYear: number,
): Promise<{ url: string; xml: string } | null> {
  const url = floorLogUrl(chamber, day, currentYear);
  try {
    const response = await fetchWithRetry(url, {
      headers: { "User-Agent": BROWSER_USER_AGENT, Accept: "text/xml" },
    });
    // senate.gov answers a day with no log by redirecting to its file_not_found page.
    if (isMissingDayRedirect(response)) return null;
    return { url, xml: await response.text() };
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export function isMissingDayRedirect(response: {
  redirected: boolean;
  url: string;
}): boolean {
  return response.redirected && response.url.includes("file_not_found");
}
