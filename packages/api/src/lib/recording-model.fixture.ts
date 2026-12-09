import { MockLanguageModelV3 } from "ai/test";

/** A model that answers `output` and records every prompt it was sent. */
export function recordingModel(output: unknown) {
  return new MockLanguageModelV3({
    doGenerate: () =>
      Promise.resolve({
        content: [{ type: "text", text: JSON.stringify(output) }],
        finishReason: { unified: "stop", raw: "stop" },
        usage: {
          inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 1, text: 1, reasoning: 0 },
        },
        warnings: [],
      }),
  });
}

/** The system text and each user message's text, from the model's first call. */
export function sentTo(model: ReturnType<typeof recordingModel>) {
  const prompt = model.doGenerateCalls[0]?.prompt ?? [];
  return {
    system: prompt.flatMap((m) => (m.role === "system" ? [m.content] : [])),
    user: prompt.flatMap((m) =>
      m.role === "user"
        ? [m.content.map((p) => (p.type === "text" ? p.text : "")).join("")]
        : [],
    ),
  };
}
