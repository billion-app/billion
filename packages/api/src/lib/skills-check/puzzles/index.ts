import type { Puzzle } from "../bank";
import { SET_1 } from "./set-1";
import { SET_2 } from "./set-2";
import { SET_3 } from "./set-3";
import { SET_4 } from "./set-4";

/** Puzzles stay out of graded sittings, since anyone can try them without an account. */
export const PUZZLES: readonly Puzzle[] = [
  ...SET_1,
  ...SET_2,
  ...SET_3,
  ...SET_4,
];
