/**
 * The owner's local model (Ollama on big-mac, the one the scraper uses), for
 * the debate's advisory calls and skills-check grading (owner, Dec 9): a post
 * costs nothing extra in model fees.
 *
 * The production API runs on Vercel and reaches big-mac only through a
 * protected tunnel, so the base URL and any headers the tunnel needs come
 * from the environment. Null when no base URL is set; callers then skip the
 * advisory calls silently.
 */
import type { LanguageModel } from "ai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { wrapLanguageModel } from "ai";

export const DEFAULT_LOCAL_MODEL = "billion-scraper:latest";

/** `DEBATE_LOCAL_LLM_HEADERS` is a JSON object of string headers, such as a tunnel's access token. */
export function parseExtraHeaders(
  raw: string | undefined,
): Record<string, string> {
  if (!raw?.trim()) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      !Array.isArray(parsed) &&
      Object.values(parsed).every((v) => typeof v === "string")
    )
      return parsed as Record<string, string>;
  } catch {
    // Reported below; a bad value must not take the API down.
  }
  console.warn(
    "[local-model] DEBATE_LOCAL_LLM_HEADERS is not a JSON object of strings; ignoring it",
  );
  return {};
}

function resolveLocalModel(): LanguageModel | null {
  const baseURL = process.env.DEBATE_LOCAL_LLM_BASE_URL?.trim().replace(
    /\/$/,
    "",
  );
  if (!baseURL) return null;
  const apiKey = process.env.DEBATE_LOCAL_LLM_API_KEY?.trim() ?? "";
  const provider = createOpenAICompatible({
    name: "local",
    baseURL,
    // Ollama requires the header for OpenAI compatibility but ignores its value.
    apiKey: apiKey.length > 0 ? apiKey : "ollama",
    headers: parseExtraHeaders(process.env.DEBATE_LOCAL_LLM_HEADERS),
    supportsStructuredOutputs: true,
  });
  const configured = process.env.DEBATE_LOCAL_LLM_MODEL?.trim() ?? "";
  const modelId = configured.length > 0 ? configured : DEFAULT_LOCAL_MODEL;
  return wrapLanguageModel({
    model: provider(modelId),
    middleware: {
      specificationVersion: "v3",
      // Thinking models spend their budget reasoning before short advice.
      transformParams: ({ params }) =>
        Promise.resolve({
          ...params,
          providerOptions: {
            ...params.providerOptions,
            local: { think: false, reasoningEffort: "none" },
          },
        }),
    },
  });
}

/** The local model, or null when `DEBATE_LOCAL_LLM_BASE_URL` is unset. */
export const localModel: LanguageModel | null = resolveLocalModel();
