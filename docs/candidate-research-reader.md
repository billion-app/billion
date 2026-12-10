# Candidate research reader

The native reader follows a candidate from a race roster into a brief, individual
campaign promises, campaign finance, and source passages. Elections → Candidate
research opens the catalog. A race is a reviewed candidate list, not an
address-matched ballot; the reader must still confirm it against the official ballot.

## The roster list

The [catalog](../apps/expo/src/components/candidate-research/CandidateCatalog.tsx)
shows everyone on the roster in one list, grouped by kind of job and then by
race, so the people who want the same job sit together. Each kind of job opens
with a plain sentence about what it does. Statewide races appear as portraits,
using the official voter guide's photos and the credited ones in
[candidate-photos](../apps/expo/src/utils/candidate-photos.ts). Other candidates
have names only. A state district is a circled number beside its race; courts and
local offices keep their published names as headings.

[candidate-roster](../apps/expo/src/utils/candidate-roster.ts) reads every API
page before grouping, and starts over if the roster snapshot changes between
pages. The list refreshes every five minutes. Search (every typed word, ignoring
accents) and the office tabs filter on the device, and the `q` and
`officeFamily` route parameters hold them. Reviewed research is marked beside a
person. Its absence is stated once at the top rather than on each row. The
sheet behind that statement carries the source, retrieval time, scope and counts.

## Reading and evidence

The [reader](../apps/expo/src/components/candidate-research/ResearchScreen.tsx)
uses `/candidate-research?race=<release UUID>&person=<candidate ID>`. The `tab`
parameter selects `brief`, `money`, or `sources`. A promise has its own stack
entry, `/candidate-promise`, with the same race/person and a `promise` claim ID;
`read=analysis` selects its deeper explanation. Links and reloads retain identity.
Comparison includes every roster member, including withdrawals and evidence gaps.

The California guide's ordinary candidate-detail route resolves published research on the server. The resolver first requires a unique entry in the current official statement guide, then matches the expected certified office, election date and statewide jurisdiction to a unique released roster member. It returns the canonical candidate identity and release UUID, rather than constructing an identity from a display name. Unknown or ambiguous identities retain the official-source profile.

When that resolution succeeds, candidate detail shows the same Brief, Money and Sources body as the research route beneath the real candidate header. Promise, donor and comparison links retain the released race identity. Loading, request failure and unpublished coverage are separate states. Expiry removes the research locally, and polling rechecks revocation. A statement-source checkmark does not certify the statement's claims.

A recorded action uses a document/timeline treatment. A campaign promise uses a
separate card. Interpretation is attributed to Billion and labeled AI-assisted
when appropriate. The promise's short reading explains the proposal, authority,
and unresolved requirements. The short cards answer “What could change,” “Who has to agree,” and “What we still don’t know”; the deeper reading places potential benefits and
costs together, then affected people, perspectives, decisions, alternatives, and
unknowns. All substantive points reference evidence in the reviewed revision.

Evidence opens in a native modal sheet with a persistent Done control, separate
scroll area, drag dismissal, original passage, locator, and source URL. The
reviewed explanation of what a source establishes is separate from its quotation.
Text emphasis is exact, limited to four phrases per point, and covered by review.

Necessary terms use the shared inline definition component. Optional
`research.terms` contains the meanings supplied with that revision. These
explanations are part of its approval digest; the UI never invents definitions or
rewrites published prose while displaying it. Omitting terms leaves older
revisions unchanged. The source template version advances when its draft wording
or definitions change, so a source refresh creates drafts for fresh review.

Finance separates donor **type**, a documented **lobbying role**, and documented
**interest areas**. Unknown interests remain explicit. Positions belong in donor
details with sources. Colors are navigation aids, not a judgment or party label.
No category is inferred from a person's name, religion, or nationality. Amounts
use integer cents and primary-record citations; receipts reconcile to their
breakdown. Candidate loans and contributions are separate, refunds are outflows,
and outside support/opposition spending is never added to campaign receipts.
The data describes reviewed reporting periods, not lifetime totals or a claim of
influence. Unavailable amounts remain unavailable rather than becoming zero.

## Published data path

The California [author and compiler](../apps/scraper/src/candidate-research/california-ai.ts)
separate cited research from document coverage. The private author response contains
claims and terms; trusted code fills each chapter's `missingEvidence` field from
the compiled document and immutable collection gaps. These disclosures describe
what the brief presents, without asserting that unseen archives lack an answer.
Original collection notes remain in the review packet. Candidate-source roles
bound prose citations; roster and finance evidence cannot become filler claims.
A finance-only brief can contain no prose or headline while retaining reconciled
financial records. It still requires a real author invocation and independent
review of the final compiled bytes, including every disclosure. Old responses
cannot be adapted or reattested under a new compiler version.

The optional `research` fields extend the existing
[candidate brief schema](../packages/validators/src/candidate-brief.ts) without
changing old revision digests. Promise details and finance use the
[research contracts](../packages/validators/src/candidate-research.ts). The entire
revision, including classification, emphasis, sources, and limitations, is bound
to the independent editor's approval digest.

The [race reader](../packages/api/src/lib/candidate-race-release.ts) validates a
versioned official roster manifest, exact member/revision mapping, approved
policy version, independent approvals, current source hashes, and withdrawals.
Source checks expire in at most 24 hours. The
[store](../packages/api/src/lib/candidate-race-store.ts) inserts a full-race
snapshot only after those checks. Source changes or fetch failures must revoke
that snapshot before rereview. An unchanged successful source check retains the release URL and renews freshness
only after validating the exact approved revisions. Changed evidence requires new review.

The [tRPC procedures](../packages/api/src/router/candidate-briefs.ts) recheck the
whole race in a repeatable-read transaction. A revoked, expired, or incomplete
successor cannot revive an older snapshot. The catalog returns up to 100 current
races; the exact-ID lookup ranks snapshots before filtering so repeated releases
do not evict another race. Mobile polls while open and removes an expired result
locally. There is no provider lookup, paid generation, or publication write on a
reader request. Expo imports API types and calls tRPC, never the database client.

## Collected drafts and publication

The [source adapters and authenticated workbench](candidate-research-collection.md)
collect the complete CA-17 House and Lieutenant Governor rosters, candidate positions and office powers. CA-17 includes reconciled FEC finances; the statewide race links to official California filings with an explicit finance gap. Real data remains a visibly unpublished draft until
independent editorial approval. Source refresh and revocation are implemented;
the supervisor job must be deployed to run them in production.

Publication defaults to **unapproved**. The server reads the latest persisted
policy decision before looking up releases, within the same transaction. Only a
provisioned publisher can approve or revoke policy through the authenticated API.
Development fictional examples remain gated by `__DEV__`; production URL
parameters cannot enable them. Draft previews require an editor session.

The [approved pilot policy](candidate-brief-publication.md#approved-policy-for-the-2026-pilot) permits independent AI content review and trusted operator publication. Policy ownership and reviewer identities remain distinct from app login access.

The pilot does not provide comprehensive candidate histories, automatic interest
classification, nationwide matching or local finance ingestion. Physical-device
VoiceOver and real-reader acceptance remain release checks. No fictional records
are production seeds and no real editorial approval was performed during development.

## Trusted operator workflow

Apply migration `0024_blushing_sharon_ventura.sql` through the normal
[migration procedure](data-layer.md#migrations) before activating the API. It adds
the release snapshot table; `0025_tranquil_ego.sql` adds the collection and editorial tables. No shared database was migrated during development.

The CLI is for trusted server operators with database access; it is not an
editorial authorization API. It does not prove the identity of an actor supplied
in JSON, so do not expose it to end users. Follow
[candidate publication policy](candidate-brief-publication.md) before any approval.

```sh
# Schema validation only; does not access the database.
pnpm --filter @acme/api candidate-research draft /path/to/brief.json
pnpm --filter @acme/api candidate-research release /path/to/manifest.json
```

After verifying the selected database host (root `.env.local` can override `.env`),
append `--write` to stage a draft, append a review event, create a race release, or
revoke it. The command prints host, port, and database without credentials. A
release write refuses to proceed while policy is unapproved. Review JSON contains
`revisionId`, `actorId`, `action` (`approve`/`withdraw`), `policyVersion`, and
`reason`. Revoke JSON contains `releaseId` and `reason`. Corrections use successor
revisions and fresh independent approvals; old approvals cannot carry over.

## Verification

[Evidence and run instructions](evidence/443-native/README.md) distinguish native
and web captures from fixtures, integration checks, and remaining human gates.

To verify final California state-certified and San José coverage, use an approved
renewed snapshot and its independently fetched source audit and companion archive.
This command reads the public API; it does not generate or publish research.

```sh
node scripts/verify-california-research.mjs \
  --base-url https://www.billion-news.app \
  --expected-roster /absolute/path/to/approved-renewed-487-snapshot.json \
  --policy-version ca-california-candidate-research-2026-10-30-v2 \
  --source-audit /tmp/california-final487-http-audit.json \
  --fresh-source-archive /tmp/california-final487-http-fresh-sources.json \
  --out /tmp/california-public-final487-verification.json
```

Final-scope verification requires both source files. The snapshot's observed
source text, raw hashes and retrieval timestamps must match them. Only the two
independently acknowledged source-specific authority projections can reconcile
those exact audit differences. Other failures, missing sources, stale or future
retrieval times, and substantive changes fail verification. Preserve the original
audit, including its failures. Run a new independent audit and companion fetch
when the evidence ages; an earlier pass does not renew source freshness.
