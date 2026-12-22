/**
 * iOS fetches `/.well-known/apple-app-site-association` through Apple's CDN
 * from each domain the app is associated with: the passkey relying party's,
 * before it lets the app create or use passkeys there, and the hosts whose
 * debate and puzzle links open the app. The file must be JSON at that exact
 * path, without a redirect. A file naming the wrong team breaks passkeys for
 * everyone, so without a Team ID there is no file at all.
 */
export const IOS_BUNDLE_ID = "app.billion-news.billion";

/** Web pages an installed app opens itself. */
export const APP_LINK_PATHS = ["/d/*", "/puzzle"];

export function appleAppSiteAssociation(teamId: string | undefined): Response {
  if (!teamId) return new Response("Not Found", { status: 404 });
  const appID = `${teamId}.${IOS_BUNDLE_ID}`;
  return Response.json(
    {
      applinks: {
        details: [
          {
            appIDs: [appID],
            components: APP_LINK_PATHS.map((path) => ({ "/": path })),
          },
        ],
      },
      webcredentials: { apps: [appID] },
    },
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
