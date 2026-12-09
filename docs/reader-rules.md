# Reader rules for new records

Billion's readers may know nothing about government, and some read with
difficulty. Every new bill and case should arrive already written and pictured
for them. These rules say what the writers are told, what is checked, and what
the app does on its own.

## Words

[`reader-rules.ts`](../apps/scraper/src/utils/ai/reader-rules.ts) holds the
rules that the bill brief and court brief writers receive; card summaries take
the plain-start and everyday-word rules.

- Everyday words, short sentences, one idea in each. A sentence has 20 words or
  fewer; a longer one holds two ideas and is split. Official words have plain
  replacements in
  [`plain-words.ts`](../apps/scraper/src/utils/ai/plain-words.ts).
- Start with who or what changes, not "This bill" or the official title.
- Every sentence says who acts. Shortening a sentence must never swap who does
  what to whom: a company that must give inspectors access does not "give the
  company access".
- Each person, group or office keeps one name everywhere: the plainest accurate
  one, even where the bill uses an official term, which goes in the glossary.
  Calling the same people "monitors" in the headline and "evaluators" in the
  answers makes a reader think there are two groups.
- Lead with the biggest change for people, not the largest number. A new power
  or rule comes before the penalty that enforces it.
- No sentence about legal status, such as "It is a proposal only." The app
  already shows whether a record is law, and "would" carries it in the words.
- Amounts are digits with their unit, in the sentence that explains them.
- Group names are five ordinary words or fewer.

Each bill brief field has a word limit in `BRIEF_WORDS`
([`bill-brief.ts`](../packages/validators/src/bill-brief.ts)), well under what
a reader skims in one look: 25 for the summary and each before or after line, 50
for the opening paragraph, 15 for a group's takeaway. The writer's field
descriptions, its prompt and the check all read that one table.

A bill brief is regenerated once when it still uses an official word, when a
field runs past its limit, when a sentence runs past 25 words, when a sentence
opens on its verb ("Would face the same ban."), when a sentence only states
legal status, when an answer bolds more than 8 words, or when one role goes by
two names such as "monitors" and "evaluators". The second draft is kept even if
it still fails a check: nothing rejects a summary for breaking these rules.

Repairs then run without the model:

- An answer that still bolds a list loses that bold.
- A group takeaway that still opens on its verb gets "They" or "It" from the
  group's name.
- A role that still has two names takes the bill's own word when the bill
  clearly has one (AB 1 says "evaluator" 92 times). A word the bill uses as a
  noun of its own, such as AB 1's "auditors", is a separate group and is never
  renamed.
- A sentence claiming the bill is silent on something its text covers is cut.
  A one-sentence "before" that is only that claim becomes "Today's rule on this
  is not covered here."

A loaded word the bill itself uses, such as "dangerous" in an AI safety bill,
is the bill's word and is not flagged. Court briefs and
card summaries get the rules as instructions only. Quotes, source titles and
official documents are never rewritten.

## Pictures

A record uses its own picture first. Without one, it can use a ready-made
drawing from the shared
[visual library](../packages/validators/src/visual-library.ts), drawn by hand in
[`SubjectArt`](../apps/expo/src/components/viz/SubjectArt.tsx).

- The writer picks one drawing for what the record mostly changes, or none.
- The choice is dropped unless the record's own words mention that subject.
- A drawing never suggests guilt, a side or an outcome. A criminal case never
  gets the prison drawing.
- When a brief has no choice, the app matches the bill's title and description.
  Court cases are never matched this way; they show their two parties.
- Two equally likely subjects mean no drawing.

To add a drawing, add its key, "use when" line and words to the library, then
its art and three backdrops to `SubjectArt`. The type checker requires both.

## What the app shows

- A card leads with the plain summary
  ([card-words](../apps/expo/src/utils/card-words.ts)). A summary that says
  "would" about a law that has passed is not used, and the official title leads
  instead.
- The record's page always names the official title. Browse rows, saved rows
  and Home's “Also today” rows show it only when two rows in the list share the
  same summary, with the bill number in front.
- Progress is said one way everywhere: "2 of 4 steps done", "It is law",
  "Vetoed (rejected)".

## Law status

- A record's current status decides whether it is law, on lists and on its page.
  A brief written while the bill was a proposal then reads as law, and the page
  says the text was written before it passed
  ([`briefWithRecordStatus`](../packages/validators/src/bill-brief.ts)). The
  words are not changed.
- A bill laid before a governor is not law until it is signed
  ([`deriveBillLifecycle`](../packages/validators/src/bill-status.ts)).

## Reaching readers

Rules change only new or refreshed writing. Stored summaries keep their words
until a paid refresh against the selected database. Cards receive a brief's
drawing from the API, so that needs the API deployed.
