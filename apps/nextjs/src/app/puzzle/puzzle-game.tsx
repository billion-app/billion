"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";

import type { RouterOutputs } from "@acme/api";
import type {
  PuzzleDays,
  PuzzleEvent,
  PuzzlePlay,
  PuzzleStreak,
} from "@acme/validators";
import {
  outcomeSquares,
  playPuzzle,
  PUZZLE_START,
  puzzleOutcome,
  puzzlePlayFromServer,
  puzzleStreak,
  puzzleTry,
  restorePuzzleDays,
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
const SECONDARY = "#AEAEB2";
const TILE = "#1C1C1E";
const BUTTON = "#2C2C2E";
const ACCENT = "#FFD60A";

const storageKey = (date: string) => `billion.puzzle.${date}`;

const DAYS_KEY = "billion.puzzle.days";

function readDays(): PuzzleDays {
  try {
    const raw = window.localStorage.getItem(DAYS_KEY);
    return raw ? restorePuzzleDays(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

function fill(text: string, values: Record<string, number | string>) {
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
  const mine = useQuery(trpc.puzzle.mine.queryOptions({ language }));
  const [play, dispatch] = useReducer(
    (state: PuzzlePlay, action: Action) =>
      action.type === "restore"
        ? action.play
        : playPuzzle(state, action, puzzle.tries),
    PUZZLE_START,
  );
  const [notice, setNotice] = useState<"wrong" | "checkError" | null>(null);
  const [copied, setCopied] = useState(false);
  const [wrongTries, setWrongTries] = useState(0);
  const [days, setDays] = useState<PuzzleDays | null>(null);
  const [serverStreak, setServerStreak] = useState<PuzzleStreak | null>(null);
  const restored = useRef(false);

  // Signed in: the server holds the day and the streak. Signed out (or the
  // server unreachable): this browser does.
  const signedIn = mine.data != null;
  const ready = !mine.isPending;

  const settled = mine.isSuccess || mine.isError;
  useEffect(() => {
    if (restored.current || !settled) return;
    restored.current = true;
    // Storage is read after the effect, so what it finds arrives as an update
    // rather than a synchronous state change inside the effect.
    void Promise.resolve().then(() => {
      if (mine.data) {
        dispatch({ type: "restore", play: puzzlePlayFromServer(mine.data) });
        setServerStreak(mine.data.streak);
        return;
      }
      const saved = readSaved(puzzle.date);
      if (saved) dispatch({ type: "restore", play: saved });
      setDays(readDays());
    });
  }, [settled, mine.data, puzzle.date]);

  /** A signed-out day's end is kept in this browser, with the days so far. */
  const keepLocally = (finished: PuzzlePlay) => {
    const result = puzzleOutcome(finished);
    if (!result) return;
    try {
      window.localStorage.setItem(
        storageKey(puzzle.date),
        JSON.stringify(finished),
      );
      const next = {
        ...readDays(),
        [puzzle.date]: result.solved ? result.tries : 0,
      };
      window.localStorage.setItem(DAYS_KEY, JSON.stringify(next));
      setDays(next);
    } catch {
      // Private browsing: the result just isn't remembered.
    }
  };

  const streak: PuzzleStreak | null = signedIn
    ? serverStreak
    : days
      ? puzzleStreak(days, puzzle.date)
      : null;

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
      const { streak: next, ...graded } = result;
      if (next) setServerStreak(next);
      const checked = { type: "checked", ...graded } as const;
      dispatch(checked);
      if (!next)
        keepLocally(
          playPuzzle(
            playPuzzle(play, { type: "submit" }, puzzle.tries),
            checked,
            puzzle.tries,
          ),
        );
      const last = play.wrong.length + 1 >= puzzle.tries;
      if (!result.correct && !last && result.answerId === undefined) {
        setNotice("wrong");
        setWrongTries((n) => n + 1);
      }
    } catch {
      dispatch({ type: "failed" });
      setNotice("checkError");
    }
  };

  const share = async () => {
    if (!outcome) return;
    const marks = outcomeSquares(outcome, puzzle.tries)
      .filter((square) => square !== "unused")
      .map((square) => (square === "solved" ? "✓" : "✗"))
      .join(" ");
    const base = outcome.solved
      ? fill(
          t(
            "Billion puzzle No. {number} {marks} Found the missing step on try {n} of {tries}. Can you?",
          ),
          {
            number: puzzle.number,
            marks,
            n: outcome.tries,
            tries: puzzle.tries,
          },
        )
      : fill(
          t(
            "Billion puzzle No. {number} {marks} The missing step beat me. Can you find it?",
          ),
          { number: puzzle.number, marks },
        );
    const text =
      streak && streak.current >= 2
        ? `${base} ${fill(t("{n}-day streak"), { n: streak.current })}.`
        : base;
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
      <style>{`@media (prefers-reduced-motion: no-preference) { .puzzle-shake { animation: puzzle-shake 280ms ease-out; } } @keyframes puzzle-shake { 20% { transform: translateX(-7px); } 40% { transform: translateX(6px); } 60% { transform: translateX(-4px); } 80% { transform: translateX(3px); } }`}</style>
      <p className="text-[13px] font-semibold" style={{ color: MUTED }}>
        {fill(t("No. {n}"), { n: puzzle.number })}
      </p>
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
            key={wrongTries}
            className={`flex min-h-[46px] items-center rounded-[12px] px-3 py-2${wrongTries > 0 ? "puzzle-shake" : ""}`}
            style={{
              border: `2px ${outcome ? "solid" : "dashed"} ${ACCENT}`,
              backgroundColor: outcome ? "rgba(255,214,10,0.08)" : undefined,
            }}
            aria-live="polite"
          >
            {slotText ? (
              <span
                key={slotText}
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
          <p className="text-[22px] leading-[28px] font-bold">
            {outcome.solved
              ? fill(t("You found it on try {n}."), { n: outcome.tries })
              : t("Here is the missing step.")}
          </p>
          <div className="mt-[14px]">
            <Squares squares={outcomeSquares(outcome, puzzle.tries)} />
          </div>
          <StreakLine streak={streak} solved={outcome.solved} t={t} />
          <button
            type="button"
            onClick={() => void share()}
            className="mt-5 w-full rounded-full py-[15px] text-[17px] font-semibold"
            style={{ backgroundColor: INK, color: "#000" }}
          >
            {copied ? t("Copied") : t("Share your result")}
          </button>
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
          {play.phase === "solved" || play.phase === "missed" ? (
            <Notes
              notes={play.notes}
              answerId={play.answerId}
              puzzle={puzzle}
              label={t("Each step")}
            />
          ) : null}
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
      ) : !ready ? (
        <p className="mt-6 text-[15px]" style={{ color: MUTED }} aria-busy>
          …
        </p>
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

function StreakLine({
  streak,
  solved,
  t,
}: {
  streak: PuzzleStreak | null;
  solved: boolean;
  t: (text: string) => string;
}) {
  if (!streak) return null;
  const text =
    streak.current > 0
      ? streak.best > streak.current
        ? `${fill(t("{n}-day streak"), { n: streak.current })} · ${fill(t("Best: {n}"), { n: streak.best })}`
        : fill(t("{n}-day streak"), { n: streak.current })
      : solved || streak.best === 0
        ? t("Solve a puzzle to start a streak.")
        : fill(t("Best: {n}"), { n: streak.best });
  return (
    <p
      className="mt-[14px] flex items-center gap-2 text-[17px] font-bold"
      aria-live="polite"
    >
      {streak.current > 0 ? <Flame /> : null}
      {text}
    </p>
  );
}

/** The app's streak flame (SF Symbols' flame.fill), so both read the same. */
function Flame() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill={ACCENT}
      className="shrink-0"
    >
      <path d="M12.6 1.5c.4 3.2-1.3 5.1-2.9 6.9C8.2 10.1 6.5 12.1 6.5 15c0 3.9 2.6 7 5.5 7s5.5-3.1 5.5-7c0-2.3-1-4-2.3-5.5-.2 1.3-.8 2.2-1.8 2.7.5-3.4-.5-7.3-2.8-10.7z" />
    </svg>
  );
}

function Notes({
  notes,
  answerId,
  puzzle,
  label,
}: {
  notes: readonly { id: string; text: string }[];
  answerId: string | null;
  puzzle: Puzzle;
  label: string;
}) {
  if (notes.length === 0) return null;
  return (
    <details className="group mt-2">
      <summary
        className="flex cursor-pointer list-none items-center justify-between py-[14px] text-[16px] font-semibold [&::-webkit-details-marker]:hidden"
        style={{ color: SECONDARY }}
      >
        {label}
        <span
          aria-hidden
          className="text-[14px] transition-transform group-open:rotate-180"
          style={{ color: MUTED }}
        >
          ⌄
        </span>
      </summary>
      <ul className="m-0 flex list-none flex-col gap-3 p-0 pb-2">
        {notes.map((note) => (
          <li key={note.id} className="grid grid-cols-[14px_1fr] gap-x-[10px]">
            <span
              aria-hidden
              className="text-center text-[13px] leading-[21px] font-bold"
              style={{ color: note.id === answerId ? ACCENT : FAINT }}
            >
              {note.id === answerId ? "✓" : "✕"}
            </span>
            <span>
              <span className="block text-[15px] leading-[21px] font-semibold">
                {puzzle.options.find((o) => o.id === note.id)?.text}
              </span>
              <span
                className="block text-[15px] leading-[21px]"
                style={{ color: MUTED }}
              >
                {note.text}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </details>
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
          className="flex h-[26px] w-[26px] items-center justify-center rounded-[7px] text-[13px] font-bold"
          style={{
            backgroundColor:
              square === "solved"
                ? ACCENT
                : square === "wrong"
                  ? SECONDARY
                  : undefined,
            border: square === "unused" ? `2px solid ${FAINT}` : undefined,
            color: "#000",
          }}
        >
          {square === "solved" ? "✓" : square === "wrong" ? "✕" : ""}
        </span>
      ))}
    </span>
  );
}
