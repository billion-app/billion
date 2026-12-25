/**
 * The same words typed on another keyboard must read the same to every check.
 * Phones curl quotes, join dashes and leave odd spaces; tests written on a
 * laptop don't, which is how a flagged insult once posted unflagged (#706).
 */
import assert from "node:assert/strict";
import test from "node:test";
import fc from "fast-check";

import { splitSentences } from "@acme/validators";

import { recordingModel } from "../recording-model.fixture";
import { llmAdvisoryModel } from "./ai";
import { isAbusive } from "./content-check";
import { quoteFoundIn } from "./quote-match";
import { hasPrivateInfo } from "./rules";

// The same words every time on a pull request; new ones nightly (fuzz.yml).
const nightly = process.env.DEBATE_FUZZ_SEED;
fc.configureGlobal({
  seed: Number(nightly ?? 706),
  numRuns: nightly ? 20_000 : 300,
});

const typedAs = {
  "'": ["'", "‘", "’"],
  '"': ['"', "“", "”"],
  "-": ["-", "–", "—", "‑"],
  " ": [" ", "\u00a0", "\n"],
} as const;

/** The text as some keyboard might have entered it, character for character. */
const retyped = (text: string) =>
  fc
    .tuple(
      ...[...text].map((c) =>
        c in typedAs
          ? fc.constantFrom(...typedAs[c as keyof typeof typedAs])
          : fc.constant(c),
      ),
    )
    .map((characters) => characters.join(""));

const word = fc.constantFrom(
  "can't",
  "you're",
  "Jordan's",
  '"free"',
  "50-year",
  "the",
  "reserve",
  "pays",
  "only",
  "$4.7",
  "billion",
  "schools",
  "—",
  "so",
);
const sentence = fc
  .array(word, { minLength: 1, maxLength: 20 })
  .map((words) => words.join(" "));

void test("a problem the model names is kept however the writer typed it", () =>
  fc.assert(
    fc.asyncProperty(
      sentence
        .chain((plain) => {
          const words = plain.split(" ");
          return fc.record({
            typed: retyped(plain),
            run: fc
              .tuple(fc.nat(words.length - 1), fc.nat(words.length - 1))
              .map(([a, b]) =>
                words.slice(Math.min(a, b), Math.max(a, b) + 1).join(" "),
              ),
          });
        })
        .chain(({ typed, run }) =>
          fc.record({ typed: fc.constant(typed), named: retyped(run) }),
        ),
      async ({ typed, named }) => {
        const { problems } = await llmAdvisoryModel(
          recordingModel({
            reading: "",
            problems: [
              {
                fallacy: "ad_hominem",
                words: named,
                line: "It names a person.",
              },
            ],
            moveToStep: null,
          }),
        ).check({
          question: "Is it good?",
          verb: "argument",
          body: typed,
          steps: [],
        });
        assert.equal(problems.length, 1);
        assert.ok(typed.includes(problems[0]?.words ?? "missing"));
      },
    ),
  ));

void test("an insult or a threat is refused however it is typed", () =>
  fc.assert(
    fc.property(
      fc
        .constantFrom(
          "you're a dumb idiot",
          "you are such a moron",
          "i'll find you",
          "kill yourself",
        )
        .chain((plain) =>
          fc.record({
            typed: retyped(plain),
            shout: fc.boolean(),
            before: sentence,
            after: sentence,
          }),
        ),
      ({ typed, shout, before, after }) => {
        const text = `${before}. ${shout ? typed.toUpperCase() : typed}. ${after}`;
        assert.ok(isAbusive(text), text);
      },
    ),
  ));

void test("a phone number is refused however it is grouped", () =>
  fc.assert(
    fc.property(
      fc.stringMatching(/^[2-9]\d{9}$/),
      fc.constantFrom(" ", "-", ".", ""),
      fc.boolean(),
      sentence,
      (digits, gap, brackets, before) => {
        const area = digits.slice(0, 3);
        const number = [
          brackets ? `(${area})` : area,
          digits.slice(3, 6),
          digits.slice(6),
        ].join(gap);
        return fc.assert(
          fc.property(retyped(number), (typed) => {
            const text = `${before}. Call ${typed}`;
            assert.ok(hasPrivateInfo(text), text);
          }),
          { numRuns: 5 },
        );
      },
    ),
  ));

void test("words copied from a page are found on it however they were copied", () =>
  fc.assert(
    fc.property(
      sentence.chain((page) =>
        fc.record({ page: fc.constant(page), quote: retyped(page) }),
      ),
      fc.lorem({ mode: "sentences", maxCount: 3 }),
      ({ page, quote }, around) => {
        // A quote of nothing but dashes has no words to look for.
        fc.pre(/\w/.test(quote));
        assert.ok(quoteFoundIn(`${around} ${page} ${around}`, quote, "exact"));
      },
    ),
  ));

void test("splitting a post into sentences loses none of its words", () =>
  fc.assert(
    fc.property(fc.string({ unit: "grapheme" }), sentence, (odd, plain) => {
      const text = `${plain}. ${odd}! ${plain}`;
      const squeeze = (s: string) => s.replace(/\s/g, "");
      assert.equal(squeeze(splitSentences(text).join("")), squeeze(text));
    }),
  ));
