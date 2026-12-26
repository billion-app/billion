import { useLocalSearchParams } from "expo-router";

import type { ResponseVerb } from "@acme/validators";
import { RESPONSE_VERBS } from "@acme/validators";

import type { ComposerTarget } from "~/components/debate/model/composer";
import { Composer } from "~/components/debate/Composer";

const isVerb = (value: string | undefined): value is ResponseVerb =>
  (RESPONSE_VERBS as readonly (string | undefined)[]).includes(value);

/**
 * Params: `mode` (argument | response | proof), `debateId`, and for a
 * response or proof `targetPostId`, optional `targetStepId` and `verb`.
 */
export default function ComposeRoute() {
  const params = useLocalSearchParams<{
    mode: string;
    debateId?: string;
    targetPostId?: string;
    targetStepId?: string;
    verb?: string;
  }>();
  const target: ComposerTarget =
    params.mode === "argument" || !params.targetPostId
      ? // No debate yet: the writer picks the question inside the composer.
        { mode: "argument", debateId: params.debateId ?? "" }
      : params.mode === "proof"
        ? {
            mode: "proof",
            debateId: params.debateId ?? "",
            postId: params.targetPostId,
          }
        : {
            mode: "response",
            debateId: params.debateId ?? "",
            postId: params.targetPostId,
            stepId: params.targetStepId ?? null,
          };
  return (
    <Composer
      target={target}
      verb={isVerb(params.verb) ? params.verb : undefined}
    />
  );
}
