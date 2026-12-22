/**
 * Every link the system hands the app passes through here before the router
 * sees it. A debate or puzzle link is turned into its app route and noted, so
 * the onboarding gate shows it instead of replacing it.
 */
import { openArrival } from "~/utils/arrival";
import { parseSharedLink } from "~/utils/shared-link";

export function redirectSystemPath({ path }: { path: string }): string {
  const link = parseSharedLink(path);
  if (!link) return path;
  openArrival(link);
  return link.href;
}
