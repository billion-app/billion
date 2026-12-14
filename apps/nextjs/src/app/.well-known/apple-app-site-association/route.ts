import { env } from "~/env";
import { appleAppSiteAssociation } from "~/lib/apple-app-site-association";

export function GET() {
  return appleAppSiteAssociation(env.APPLE_TEAM_ID);
}
