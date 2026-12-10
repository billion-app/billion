import { createHash } from "node:crypto";

import type { CardTranslationLookup } from "./card-translation-status";
import type { TranslationLanguage } from "./content-translation";
import { collectSegments, hashSegments } from "./content-translation";
import { getSegmentTranslationsMany } from "./content-translation-store";

export interface TranslatableCard {
  id: string;
  type: "bill" | "government_content" | "court_case" | "general";
  title: string;
  headline?: string | null;
  description: string;
  featureTakeaway?: string | null;
}

const CARD_FIELDS = ["title", "headline", "description", "featureTakeaway"];

export function cardTranslationRequest(
  card: TranslatableCard,
  language: TranslationLanguage,
) {
  // Card requests must never replace a full reader's cache or active lease.
  // Editorial takeaways have their own scope so ordinary Browse cannot erase them.
  const scope = card.featureTakeaway ? "featured-card" : "card";
  const hex = createHash("sha256")
    .update(`billion:${scope}:${card.type}:${card.id}`)
    .digest("hex");
  return {
    contentId: `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`,
    contentType:
      card.type === "general" ? ("government_content" as const) : card.type,
    language,
    segments: collectSegments(card, CARD_FIELDS, "card"),
  };
}

export function applyCardTranslation<T extends TranslatableCard>(
  card: T,
  payload: Record<string, string> | null,
) {
  const complete =
    payload &&
    collectSegments(card, CARD_FIELDS, "card").every(
      ({ key }) => !!payload[key]?.trim(),
    );
  return {
    ...card,
    title: complete ? (payload["card.title"] ?? card.title) : card.title,
    ...(card.headline
      ? {
          headline: complete
            ? (payload["card.headline"] ?? card.headline)
            : card.headline,
        }
      : {}),
    description: complete
      ? (payload["card.description"] ?? card.description)
      : card.description,
    ...(card.featureTakeaway
      ? {
          featureTakeaway: complete
            ? payload["card.featureTakeaway"]
            : card.featureTakeaway,
        }
      : {}),
    translationState: complete ? ("translated" as const) : ("pending" as const),
  };
}

export async function localizeContentCards<T extends TranslatableCard>(
  cards: T[],
  language: "en" | TranslationLanguage = "en",
): Promise<
  (T & {
    translationState: "original" | "pending" | "translated" | "unavailable";
    translationLookup?: CardTranslationLookup;
  })[]
> {
  if (language === "en")
    return cards.map((card) => ({
      ...card,
      translationState: "original" as const,
    }));
  try {
    const requests = cards.map((card) =>
      cardTranslationRequest(card, language),
    );
    const payloads = await getSegmentTranslationsMany(requests);
    return cards.map((card, index) => {
      const translated = applyCardTranslation(card, payloads[index] ?? null);
      const request = requests[index];
      return {
        ...translated,
        ...(translated.translationState === "pending" && request
          ? {
              translationLookup: {
                contentId: request.contentId,
                sourceHash: hashSegments(request.segments),
                fields: (
                  [
                    "card.title",
                    "card.headline",
                    "card.description",
                    "card.featureTakeaway",
                  ] as const
                ).filter((field) =>
                  request.segments.some((segment) => segment.key === field),
                ),
              },
            }
          : {}),
      };
    });
  } catch (error) {
    console.error("Unable to translate content cards", error);
    return cards.map((card) => ({
      ...card,
      translationState: "unavailable" as const,
    }));
  }
}
