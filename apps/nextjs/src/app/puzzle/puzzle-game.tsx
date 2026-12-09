"use client";

import { useEffect, useReducer, useState } from "react";
import { useMutation } from "@tanstack/react-query";

import type { RouterOutputs } from "@acme/api";
import type { PuzzleEvent, PuzzlePlay } from "@acme/validators";
import {
  outcomeSquares,
  playPuzzle,
  PUZZLE_START,
  puzzleOutcome,
  puzzleTry,
  restorePuzzlePlay,
} from "@acme/validators";

import type { ReaderLanguage } from "~/app/_lib/reader-language";
import { OpenInApp } from "~/app/_components/open-in-app";
import { readerText } from "~/app/_lib/reader-language";
import { useTRPC } from "~/trpc/react";

type Puzzle = RouterOutputs["puzzle"]["today"];
type Action = PuzzleEvent | { type: "restore"; play: PuzzlePlay };

const INK = "#F3F5F7";
const MUTED = "#8E8E93";
const FAINT = "#636366";
const TILE = "#1C1C1E";
const BUTTON = "#2C2C2E";
const ACCENT = "#FFD60A";

const storageKey = (date: string) => `billion.puzzle.${date}`;

function fill(text: string, values: Record<string, number>) {
  return text.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

/** Saved results are a convenience; a browser that refuses storage still plays. */
function readSaved(date: string): PuzzlePlay | null {
  try {
    const raw = window.localStorage.getItem(storageKey(date));
    return raw ? restorePuzzlePlay(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function PuzzleGame({
  puzzle,
  language,
}: {
  puzzle: Puzzle;
  language: ReaderLanguage;
}) {
  const t = (text: string) => readerText(language, text);
  const trpc = useTRPC();
  const check = useMutation(trpc.puzzle.check.mutationOptions());
  const [play, dispatch] = useReducer(
    (state: PuzzlePlay, action: Action) =>
      action.type === "restore"
        ? action.play
        : playPuzzle(state, action, puzzle.tries),
    PUZZLE_START,
  );
  const [notice, setNotice] = useState<"wrong" | "checkError" | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const saved = readSaved(puzzle.date);
    if (saved) dispatch({ type: "restore", play: saved });
  }, [puzzle.date]);

  useEffect(() => {
    if (play.phase !== "solved" && play.phase !== "missed") return;
    try {
      window.localStorage.setItem(
        storageKey(puzzle.date),
        JSON.stringify(play),
      );
    } catch {
      // Private browsing: the result just isn't remembered.
    }
  }, [play, puzzle.date]);

  const outcome = puzzleOutcome(play);
  const optionText = (id: string | null) =>
    puzzle.options.find((o) => o.id === id)?.text ?? null;
  const slotText =
    play.phase === "solved" || play.phase === "missed"
      ? optionText(play.answerId)
      : optionText(play.picked);
  const picked =
    play.phase === "choosing" || play.phase === "checking" ? play.picked : null;
  const canCheck = play.phase === "choosing" && picked !== null;

  const submit = async () => {
    if (play.phase !== "choosing" || play.picked === null || check.isPending)
      return;
    const choiceId = play.picked;
    setNotice(null);
    dispatch({ type: "submit" });
    try {
      const result = await check.mutateAsync({
        date: puzzle.date,
        choiceId,
        try: puzzleTry(play),
        language,
      });
      dispatch({ type: "checked", ...result });
      const last = play.wrong.length + 1 >= puzzle.tries;
      if (!result.correct && !last && result.answerId === undefined)
        setNotice("wrong");
    } catch {
      dispatch({ type: "failed" });
      setNotice("checkError");
    }
  };

  const share = async () => {
    if (!outcome) return;
    const text = outcome.solved
      ? fill(
          t("I found today’s missing step on try {n} of {tries}. Can you?"),
          {
            n: outcome.tries,
            tries: puzzle.tries,
          },
        )
      : t("Today’s missing step beat me. Can you find it?");
    const url = `${window.location.origin}/puzzle${language === "en" ? "" : `?lang=${language}`}`;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Dismissing the share sheet is not an error worth showing.
    }
  };

  return (
    <section>
      <h1 className="[font-family:inherit] text-[30px] leading-[35px] font-extrabold tracking-[-0.02em]">
        {t("The missing step")}
      </h1>
      <p className="mt-2 text-[16px] leading-[22px]" style={{ color: MUTED }}>
        {t(
          "An argument is missing a step. Pick the step that makes the last line follow.",
        )}
      </p>

      <ol className="mt-5 flex list-none flex-col p-0">
        <Step badge="1" text={puzzle.given} />
        <li className="grid grid-cols-[36px_1fr] items-start gap-x-[14px] py-[9px]">
          <Badge label="2" color={ACCENT} />
          <div
            className="flex min-h-[46px] items-center rounded-[12px] px-3 py-2"
            style={{
              border: `2px ${outcome ? "solid" : "dashed"} ${ACCENT}`,
              backgroundColor: outcome ? "rgba(255,214,10,0.08)" : undefined,
            }}
            aria-live="polite"
          >
            {slotText ? (
              <span
                key={`${play.phase}:${slotText}`}
                className="animate-in fade-in text-[17px] leading-[23px] font-semibold duration-200 motion-reduce:animate-none"
                style={{ color: outcome ? INK : ACCENT }}
              >
                {slotText}
              </span>
            ) : (
              <span
                className="w-full text-center text-[20px] font-bold"
                style={{ color: ACCENT }}
              >
                ?
              </span>
            )}
          </div>
        </li>
        <Step badge={t("So")} text={puzzle.conclusion} />
      </ol>

      {outcome ? (
        <div className="mt-6" aria-live="polite">
          <Squares squares={outcomeSquares(outcome, puzzle.tries)} />
          <p className="mt-3 text-[20px] leading-[26px] font-bold">
            {outcome.solved
              ? fill(t("You found it on try {n}."), { n: outcome.tries })
              : t("Here is the missing step.")}
          </p>
          {(play.phase === "solved" || play.phase === "missed") && play.why ? (
            <div
              className="mt-4 rounded-[14px] p-[14px]"
              style={{ backgroundColor: TILE }}
            >
              <p
                className="mb-1 text-[13px] font-semibold"
                style={{ color: MUTED }}
              >
                {t("Why it works")}
              </p>
              <p className="text-[16px] leading-[22px]">{play.why}</p>
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => void share()}
            className="mt-6 w-full rounded-full py-[15px] text-[17px] font-semibold"
            style={{ backgroundColor: INK, color: "#000" }}
          >
            {copied ? t("Copied") : t("Share your result")}
          </button>
          <p className="mt-3 text-center text-[13px]" style={{ color: FAINT }}>
            {t("A new puzzle comes at midnight, California time.")}
          </p>
          <OpenInApp
            href="billion://puzzle"
            fallback="/r?dest=app&p=share_web"
            className="mt-6 block text-center text-[15px] no-underline"
            style={{ color: INK }}
          >
            {t("Open in Billion")} ›
          </OpenInApp>
        </div>
      ) : (
        <>
          <div
            className="mt-6 flex flex-col gap-[10px]"
            role="radiogroup"
            aria-label={t("The missing step")}
          >
            {puzzle.options.map((option) => {
              const out = play.wrong.includes(option.id);
              const on = picked === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={out || play.phase !== "choosing"}
                  onClick={() =>
                    dispatch({ type: "pick", choiceId: option.id })
                  }
                  className="flex items-center gap-[10px] rounded-[14px] px-[14px] py-[13px] text-left text-[16px] leading-[22px] transition-transform duration-100 active:scale-[0.98] disabled:active:scale-100"
                  style={{
                    backgroundColor: TILE,
                    border: `1.5px solid ${on ? ACCENT : BUTTON}`,
                    opacity: out ? 0.5 : 1,
                    color: out ? MUTED : INK,
                    textDecoration: out ? "line-through" : undefined,
                  }}
                >
                  <span className="flex-1">{option.text}</span>
                  {out ? <span aria-hidden>✕</span> : null}
                </button>
              );
            })}
          </div>
          <div className="mt-5 flex items-center gap-3">
            <Squares
              squares={Array.from({ length: puzzle.tries }, (_, i) =>
                i < play.wrong.length ? "wrong" : "unused",
              )}
            />
            <span className="text-[14px]" style={{ color: MUTED }}>
              {fill(t("Try {n} of {tries}"), {
                n: puzzleTry(play),
                tries: puzzle.tries,
              })}
            </span>
          </div>
          {notice ? (
            <p
              className="mt-3 text-[15px] leading-[21px]"
              style={{ color: MUTED }}
              aria-live="polite"
            >
              {notice === "wrong"
                ? t("Not that one. The last line still doesn’t follow.")
                : t("Couldn’t check that. Your try wasn’t used.")}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!canCheck}
            aria-busy={play.phase === "checking"}
            className="mt-6 w-full rounded-full py-[15px] text-[17px] font-semibold disabled:opacity-40"
            style={{ backgroundColor: INK, color: "#000" }}
          >
            {play.phase === "checking"
              ? t("Checking")
              : canCheck
                ? t("Check")
                : t("Pick a step first")}
          </button>
        </>
      )}
    </section>
  );
}

function Badge({ label, color = FAINT }: { label: string; color?: string }) {
  return (
    <span
      className="flex h-9 min-w-9 items-center justify-center rounded-full px-1 text-[13px] font-bold"
      style={{ border: `2px solid ${color}`, color }}
      aria-hidden
    >
      {label}
    </span>
  );
}

function Step({ badge, text }: { badge: string; text: string }) {
  return (
    <li className="grid grid-cols-[36px_1fr] items-start gap-x-[14px] py-[9px]">
      <Badge label={badge} />
      <span className="text-[18px] leading-[24px] font-semibold">{text}</span>
    </li>
  );
}

function Squares({ squares }: { squares: ("solved" | "wrong" | "unused")[] }) {
  return (
    <span className="flex gap-[6px]" aria-hidden>
      {squares.map((square, index) => (
        <span
          key={index}
          className="flex h-[26px] w-[26px] items-center justify-center rounded-[6px] text-[12px] font-bold"
          style={{
            backgroundColor:
              square === "solved"
                ? ACCENT
                : square === "wrong"
                  ? FAINT
                  : BUTTON,
            color: TILE,
          }}
        >
          {square === "wrong" ? "✕" : ""}
        </span>
      ))}
    </span>
  );
}
