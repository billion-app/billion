# Debate maps on bills

Status: **built, switched off.** Every bill can have a debate that readers write
into, but a deployment shows none of it unless `DEBATES=on`. Read
[before switching it on](#before-switching-it-on) first.

This is the first public-writing form of [the Trillion](trillion-design.md),
whose generated, read-only graphs cover California propositions. The two do not
share storage yet.

## Why it is not a comment thread

Threads bury the thing being answered, repeat the same point many times, and put
the most popular voice on top. A debate map changes all three:

- **A claim is one statement** of at most 280 characters. It is joined to the
  question or to another claim by a link that says what it does there: argues
  yes or no, backs up, or challenges. A challenge also says what it disputes:
  the claim, the step to it, its source, or something it takes for granted.
- **A claim can be used more than once.** The composer offers claims that
  already say what the writer is typing, so an idea is argued in one place. A
  link made by someone other than the claim's writer is marked as such.
- **Nothing counts supporters.** There are no likes, votes, follower counts or
  headcounts. A reader's own answer and positions are private.

## First visit

A reader's first debate opens with four pages
([`DebateIntro.tsx`](../apps/expo/src/components/debate/DebateIntro.tsx)): the
question, your name and mascot, testing reasons, and showing proof. It can be
skipped and is remembered on the device.

## Pictures

A reader's picture is one of twelve characters drawn in the app, chosen while
joining or changed later from **Your thinking**. Only the chosen name is stored
(`debate_profile.mascot`); readers cannot upload photos, which the published
privacy policy and the app's data inventory do not cover. A profile with no
choice wears the character its display name draws. The list lives in
`DEBATE_MASCOTS` in the validators and the drawings in the app's `Mascot.tsx`.

## On the home page

When debates are on, Home shows a sideways row of short cards from
`debate.highlights`: the most contested debates first, each by its most
challenged reason, cut to one line over the bill's picture or drawing.
`controversy` in `lib/debate.ts` ranks by reasons on both answers, then
challenges; likes and poll votes do not enter it. Several accounts working
together could still push a debate up. Writers the reader blocked and claims
they reported are skipped, and no headcounts are shown.

Above the row, **Your turn** lists challenges to the reader's own claims that
still stand (`debate.yourTurn`, `waitingOn`), and claims someone asked the
reader to prove. A row leaves when the challenge
is answered, the proof is added, the request is taken back or the claim is given
up. The list also heads "Your thinking". There are no push notifications,
streaks or invented activity.

## What a post in the list shows

A name, the words, and the moves. The only standing written beside them is that
challenges are unanswered or still disputed; a crossed-out claim says it was
given up. Quotes, where else a claim is used and who added it there are on the
claim's own page, and a chart is folded to its title until tapped.

## Citations

A claim cites the bill by picking one of its sentences (`debate.passages`), which
is then checked word for word, or by linking a page, with or without quoted
words. In the list either shows as one small pill. Readers cannot upload files.

## What the question page leaves out

The page does not ask the reader for their own answer to the bill: it was a
private control that changed nothing visible. The API still stores answers, so
the clash that compares a belief with an answer cannot arise from the app until
there is somewhere to give one. The map is opened from the bottom bar.

## Common ground and concessions

A debate should narrow to what people actually disagree on, so two kinds of
agreement are public:

- **Both sides back this** marks a reason, argued for one answer, that a writer
  who argued only the opposite answer has backed with a claim of their own
  (`commonGround` in `lib/debate.ts`). It uses public links only, never anyone's
  private agree or disagree, and counts nobody. Giving the backing up removes the
  mark. It shows where **unanswered** or **still disputed** would, and loses to
  them.
- **Given up after Sam replied** names the reply that changed the writer's mind,
  which is also what the writer's "minds changed" record counts. Persuading is
  the one thing credited by name.

## Conditions

**Add a condition** says when a claim holds: “only if small companies get longer
to comply.” It is neither a challenge nor backing, so it changes no standing and
counts towards no record or clash. It is a claim of its own, listed under
**Conditions** on the claim it narrows, and can be challenged like any other.
Writers may add one to their own claim.

## Assumptions and proof

Hidden assumptions and missing evidence are where arguments online tend to go
wrong, so a reply can point at either:

- **Challenge this** can aim at an assumption (`assumes`): what the claim takes
  for granted. Like any
  challenge, it stands until answered or the claim is given up. A writer can
  also state one up front with **This assumes…**, which adds a reusable
  [belief](#clashes) the claim rests on.
- **Ask for proof** is not a challenge. It shows **Proof asked** where the
  citation would be, without a count, and changes no standing, order or record,
  so one tap cannot weaken a claim. It can be taken back, and is offered only on
  a reader's point that has no quote, link or comparison (`hasProof`).
- **Add proof** lets the writer attach a quote or link to such a claim, once, so
  evidence others have answered cannot change under them. Bill quotes get the
  same word-for-word check as new claims. Challenges can then dispute the source.

Requests live in `debate_proof_request` (migration `0036`). Each asked claim is listed once
in the writer's **Your turn**, without saying who asked or how many.

## Charts and polls

A claim can carry one extra. A **comparison** is exactly two numbers and must
name an https source, which is shown as unchecked. A **poll** has two to four choices;
a reader sees shares only after choosing, never counts. Neither changes a
claim's standing, order or a writer's record. The shapes are validated by
`DebateAttachmentSchema` in
[`debate.ts`](../packages/validators/src/debate.ts), and votes live in
`debate_poll_vote` (migration `0036`).

## What decides the order

The rules live in [`lib/debate.ts`](../packages/api/src/lib/debate.ts) and are
tested beside it.

A claim's standing is read from the shape of the map. It is the grounded reading
of an argument graph: a claim stands when each challenge to it has itself been
knocked out, and is knocked out while any challenge stands. A circle of
challenges is "still disputed". The app says "This shows what has been answered,
not what is true", and that limit is real: a wrong reply still counts as a reply
until someone challenges it.

Claims are then listed by:

1. Their own standing. Those that met challenges and answered them come first;
   given-up claims come last. A newly challenged claim is not pushed below
   untested ones, or a hollow challenge would bury it.
2. Whether they rest on a quote found word for word in the bill.
3. Only between level claims, the writer's record.
4. Age, newest first.

On the question page the two answers take turns, and which opens is fixed per
bill.

## The record

A writer's record is shown as separate facts, never one score:

| Quality    | What is counted                                                                 |
| ---------- | ------------------------------------------------------------------------------- |
| Experience | Challenges to their claims that have been answered                              |
| Credible   | Quotes checked against bill text; writers who gave up a claim because of theirs |
| Consistent | Claims given up openly; positions recorded, and how many clash unexplained      |

Consistency says nothing until a reader has five positions. Changing your mind
openly is not a penalty.

## Clashes

The reader's own page shows two kinds of clash:

- holding a claim and also holding a challenge to it;
- holding a belief, and a point resting on it that argues one answer, while
  answering the bill the other way.

The reader can drop one side or explain the difference. Because the number of
unexplained clashes is public, **nobody else can create one**: each claim must be
one the reader chose to hold, and a challenge or a lean counts only when the
claim's own writer made that link. Other readers never see which positions
clash.

## Moves and limits

Writing requires a signed-in reader who has chosen a name and accepted the rules.
Each account can add four claims a minute and forty a day, and keep one open
challenge per claim. Nobody can challenge their own claim; they give it up
instead, optionally crediting what changed their mind.

Quotes without a source link must appear in the bill's stored text. Quotes with
a link are labelled as unchecked; Billion never fetches the link.

Readers can report, block and delete. Five different reporters hide a claim for
everyone. Blocking and reporting change only what that reader sees, not any
claim's standing. Deleting an account erases the words of its claims and its
private positions.

## Reviewing reports

People whose sign-in email is listed in `DEBATE_MODERATORS` (comma separated)
see **Review reports** under Account on "Your thinking". It opens a list of
reported claims with who wrote them, the bill, the reasons given and how many
reports came in. Nobody else gets the row, and the server refuses everyone else
(`not_moderator`) however the request is made. Emails are matched after the
sign-in code proves the reader holds them.

- **To review** holds claims with reports no moderator has read yet, including
  claims the five-report rule already hid.
- **Keep it up** or **Put it back** shows the claim again. **Hide it** or
  **Keep it hidden** takes it out of view. **Hide everything by** a writer hides
  all of their claims, each of which can then be put back one at a time.
- **Hidden** lists everything out of view, so any call can be undone.

Every choice sets `debate_claim.reviewed_at`. Only reports newer than that count
toward the five, so a claim a moderator kept is not hidden again by reports they
already read. Hiding never rewrites the writer's words. The same actions are
available from the command line (see below), which also sets `reviewed_at`.

## Where the code is

| Part                        | File                                                                                                               |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Tables                      | `Debate*` in [`schema.ts`](../packages/db/src/schema.ts), migrations `0036`, `0037`                                |
| Rules and database reads    | [`lib/debate.ts`](../packages/api/src/lib/debate.ts), [`debate-store.ts`](../packages/api/src/lib/debate-store.ts) |
| API                         | [`router/debate.ts`](../packages/api/src/router/debate.ts)                                                         |
| Email-code sign-in          | [`auth`](../packages/auth/src/index.ts), [`sign-in-code.ts`](../apps/nextjs/src/auth/sign-in-code.ts)              |
| Question and claim pages    | [`debate.tsx`](../apps/expo/src/app/debate.tsx)                                                                    |
| Clashes, record and account | [`debate-thinking.tsx`](../apps/expo/src/app/debate-thinking.tsx)                                                  |
| Moderator screen            | [`debate-reports.tsx`](../apps/expo/src/app/debate-reports.tsx)                                                    |
| Map drawing                 | [`debate-map.ts`](../apps/expo/src/utils/debate-map.ts)                                                            |

Bills open their debate from a bar over the reader. The bill's own page is
otherwise unchanged.

## Try it locally

Use a disposable database. Apply the migrations and seed it as described in
[Contributing](../CONTRIBUTING.md), then add `DEBATES=on` to the root `.env` and
point Expo at your local API. Without a Resend key, the development server prints
each sign-in code in its own log. To try the moderator screen, also set
`DEBATE_MODERATORS` to the email you sign in with.

## Before switching it on

None of these is done.

- **Privacy policy and terms.** The published text says the app has no usable
  account sign-in. Debates collect an email address, a public name, public
  writing and private positions. The text, the
  [data inventory](legal/data-inventory.md), the App Store privacy answers and
  `app.config.base.json` all need updating by whoever owns them. Terms also need
  rules for user content.
- **Other flows that notice a session.** Once people can sign in, push
  registration stores the account id with the device, feedback email includes the
  account email, and onboarding choices are saved to the account.
- **Moderation.** Moderators named in `DEBATE_MODERATORS` review reports in the
  app (see [Reviewing reports](#reviewing-reports)). An operator can do the same
  from the command line
  ([`moderate-debates.ts`](../packages/db/moderate-debates.ts)):
  `pnpm --filter @acme/db moderate list` shows reported claims, newest report
  first, and `hide`, `restore` and `hide-writer` act on them. Hiding sets
  `debate_claim.hidden_at` and never rewrites the words, so it can always be
  undone. There is no automated check beyond length and links, and nothing tells
  a moderator that a report arrived. App Store review expects a content filter
  and a way to act on reports, so someone must open that list regularly. The
  screen lists claims that have reports; claims hidden by hand with
  `hide-writer` that nobody reported appear under Hidden only.
- **Abuse.** Several accounts working together can still inflate a record or keep
  a claim marked unanswered. Better Auth's sign-in rate limit is held in memory,
  so it is weak across serverless instances.
- **Email.** Set `RESEND_API_KEY` and a verified `SIGN_IN_FROM_EMAIL`.
- **Scale.** A bill's map loads in one request and records are computed on read.
  Both need paging or caching before large debates.
- **Translation.** Interface text is in all three languages; readers' claims are
  shown as written.
- **Other branches.** If another branch merges a migration first, regenerate
  `0036` on top of it. `0037` adds only `reviewed_at` and can stay.
- **Web.** The website has no debate pages.
