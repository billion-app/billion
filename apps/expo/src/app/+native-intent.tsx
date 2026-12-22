/**
 * Every link the system hands the app passes through here before the router
 * sees it.
 */
import { recordArrival } from "~/utils/arrival";
import { parseSharedLink } from "~/utils/shared-link";

export function redirectSystemPath({ path }: { path: string }): string {
  const link = parseSharedLink(path);
  if (!link) return path;
  recordArrival(link);
  return link.href;
}
