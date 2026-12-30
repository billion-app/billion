/**
 * Written answers typed but not yet sent, kept on the device for each sitting
 * so leaving the check doesn't lose them. Sent answers live on the server.
 */
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

import type { Draft, FlowEvent, FlowState } from "./flow";

const keyOf = (attemptId: string) => `billion.skills-check.unsent.${attemptId}`;

function parse(raw: string | null): Record<string, Draft> {
  try {
    const value: unknown = raw ? JSON.parse(raw) : null;
    return value && typeof value === "object"
      ? (value as Record<string, Draft>)
      : {};
  } catch {
    return {};
  }
}

export function useUnsentAnswers(
  state: FlowState,
  send: (event: FlowEvent) => void,
) {
  const { sitting, drafts, saved } = state;
  const attemptId = sitting?.attemptId;
  // Nothing is written until the sitting's kept answers are back, so an
  // empty first save can't wipe them.
  const [restoredFor, setRestoredFor] = useState<string | null>(null);

  useEffect(() => {
    if (!attemptId || restoredFor === attemptId) return;
    let live = true;
    void AsyncStorage.getItem(keyOf(attemptId))
      .catch(() => null)
      .then((raw) => {
        if (!live) return;
        for (const [questionId, draft] of Object.entries(parse(raw))) {
          if (typeof draft.text === "string")
            send({ type: "write", questionId, text: draft.text });
          if (draft.framework)
            send({ type: "frame", questionId, framework: draft.framework });
        }
        setRestoredFor(attemptId);
      });
    return () => {
      live = false;
    };
  }, [attemptId, restoredFor, send]);

  useEffect(() => {
    if (!sitting) return;
    if (restoredFor !== sitting.attemptId) return;
    const unsent: Record<string, Draft> = {};
    for (const question of sitting.questions) {
      if (question.type !== "written") continue;
      const draft = drafts[question.id];
      const kept = saved[question.id];
      if (
        draft &&
        ((draft.text ?? "") !== (kept?.text ?? "") ||
          draft.framework !== kept?.framework)
      )
        unsent[question.id] = draft;
    }
    void AsyncStorage.setItem(
      keyOf(sitting.attemptId),
      JSON.stringify(unsent),
    ).catch(() => undefined);
  }, [sitting, restoredFor, drafts, saved]);
}
