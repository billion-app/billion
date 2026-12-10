/**
 * iOS fetches `/.well-known/apple-app-site-association` from the passkey
 * relying party's domain, through Apple's CDN, before it lets the app create
 * or use passkeys there. The file must be JSON at that exact path, without
 * a redirect. A file naming the wrong team breaks passkeys for everyone, so
 * without a Team ID there is no file at all.
 */
export const IOS_BUNDLE_ID = "app.billion-news.billion";

export function appleAppSiteAssociation(teamId: string | undefined): Response {
  if (!teamId) return new Response("Not Found", { status: 404 });
  return Response.json(
    { webcredentials: { apps: [`${teamId}.${IOS_BUNDLE_ID}`] } },
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
