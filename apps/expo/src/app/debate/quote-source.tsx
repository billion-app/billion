import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import * as Clipboard from "expo-clipboard";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";

import type { SourceQuoteInput } from "@acme/validators";

import type { AppStringKey } from "~/i18n/app-strings";
import {
  setEvidenceDraft,
  useEvidenceDraft,
} from "~/components/debate/evidence/draft-store";
import {
  headingRows,
  joinReadLines,
  keptWords,
  leadingDropped,
  MAX_QUOTE_CHARS,
  MIN_QUOTE_CHARS,
  readLineSentences,
  textReaderLanguages,
} from "~/components/debate/evidence/evidence-view";
import {
  D,
  DebateSymbol,
  fadeIn,
  haptic,
  PressScale,
  SkeletonBlock,
  SYMBOL,
} from "~/components/debate/kit";
import { PartToggle } from "~/components/debate/PartToggle";
import { M, RetryButton, Segmented } from "~/components/debate/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";
import {
  isTextReaderAvailable,
  prepareScreenshot,
  readScreenshotText,
} from "../../../modules/text-reader/src";

type Mode = "paste" | "screenshot";

type Screenshot =
  | { status: "uploading"; uri: string }
  | { status: "saved"; uri: string; id: string }
  | { status: "failed"; uri: string; base64: string; error: AppStringKey };

const LINK = /^https?:\/\/[^\s/$.?#][^\s]*\.[^\s]+/i;

function uploadError(error: unknown): AppStringKey {
  const code = error instanceof TRPCClientError ? error.message : "";
  if (code === "SCREENSHOT_CAP") return "quoteSource.uploadCap";
  if (code === "SCREENSHOT_TOO_LARGE") return "quoteSource.uploadTooLarge";
  return "quoteSource.uploadFailed";
}

/**
 * "Quote a source": a link plus the exact words, pasted or
 * read from a screenshot on the device. The person confirms or trims what
 * was read; Billion checks the words against the page when they post.
 * Done hands the source back to the composer through the draft store.
 */
export default function QuoteSourceSheet() {
  const { draftKey = "", debateId } = useLocalSearchParams<{
    draftKey?: string;
    debateId?: string;
  }>();
  const router = useRouter();
  const { t, language } = useAppTranslation();
  const existing = useEvidenceDraft(draftKey);
  const canRead = isTextReaderAvailable();

  // The switch always shows a chosen side; pasting is where most people start.
  const [mode, setMode] = useState<Mode>(
    existing?.input.via === "screenshot" ? "screenshot" : "paste",
  );
  const [url, setUrl] = useState(existing?.input.url ?? "");
  const [text, setText] = useState(existing?.input.text ?? "");
  const [passageLabel, setPassageLabel] = useState<string | null>(null);
  const [screenshot, setScreenshot] = useState<Screenshot | null>(
    existing?.input.screenshotId && existing.preview.imageUri
      ? {
          status: "saved",
          uri: existing.preview.imageUri,
          id: existing.input.screenshotId,
        }
      : null,
  );
  // The preview takes the picture's own shape, so no empty bands show beside it.
  const [shotAspect, setShotAspect] = useState<number | null>(null);
  const [reading, setReading] = useState(false);
  const [readNothing, setReadNothing] = useState(false);
  const [read, setRead] = useState<string[] | null>(null);
  const [dropped, setDropped] = useState<ReadonlySet<number>>(new Set());
  // Headings above the first kept sentence fold into one row until opened,
  // so the words being quoted are what shows first.
  const [headings, setHeadings] = useState<ReadonlySet<number>>(new Set());
  const [showHeadings, setShowHeadings] = useState(false);

  const upload = useMutation(trpc.debate.uploadScreenshot.mutationOptions());
  const sentences =
    mode === "screenshot" && read && read.length > 1 ? read : null;
  const folded =
    sentences && !showHeadings
      ? leadingDropped(
          sentences.length,
          new Set([...dropped].filter((i) => headings.has(i))),
        )
      : 0;

  const trimmedUrl = url.trim();
  const linkValid = LINK.test(trimmedUrl);
  const words = text.trim();
  const wordsProblem: AppStringKey | null =
    words.length === 0
      ? null
      : words.length < MIN_QUOTE_CHARS
        ? "quoteSource.wordsTooShort"
        : words.length > MAX_QUOTE_CHARS
          ? "quoteSource.wordsTooLong"
          : null;
  const linkProblem: AppStringKey | null =
    trimmedUrl && !linkValid ? "quoteSource.linkInvalid" : null;
  const ready =
    words.length >= MIN_QUOTE_CHARS &&
    words.length <= MAX_QUOTE_CHARS &&
    !linkProblem &&
    linkValid &&
    (mode === "paste" || screenshot?.status === "saved") &&
    !reading;

  const sendUpload = (uri: string, base64: string) => {
    setScreenshot({ status: "uploading", uri });
    upload.mutate(
      { contentType: "image/jpeg", data: base64 },
      {
        onSuccess: ({ id }) => setScreenshot({ status: "saved", uri, id }),
        onError: (error) => {
          haptic.error();
          setScreenshot({
            status: "failed",
            uri,
            base64,
            error: uploadError(error),
          });
        },
      },
    );
  };

  const pickScreenshot = async () => {
    haptic.tap();
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 1,
    });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;
    setMode("screenshot");
    setReadNothing(false);
    setReading(true);
    try {
      const prepared = await prepareScreenshot(asset.uri);
      sendUpload(prepared.uri, prepared.base64);
      const lines = await readScreenshotText(
        prepared.uri,
        textReaderLanguages(language),
      );
      const joined = joinReadLines(lines);
      const rows = joined ? readLineSentences(lines) : null;
      const unticked =
        rows && rows.length > 1 ? headingRows(rows) : new Set<number>();
      setText(rows ? keptWords(rows, unticked) : joined);
      setRead(rows);
      setDropped(unticked);
      setHeadings(unticked);
      setShowHeadings(false);
      setReadNothing(!joined);
    } catch {
      setReadNothing(true);
    } finally {
      setReading(false);
    }
  };

  const pasteInto = async (set: (value: string) => void) => {
    const value = await Clipboard.getStringAsync();
    if (value) {
      haptic.tap();
      set(value.trim());
    }
  };

  const done = () => {
    if (!ready) {
      haptic.warning();
      return;
    }
    const input: SourceQuoteInput =
      mode === "screenshot" && screenshot?.status === "saved"
        ? {
            via: "screenshot",
            text: words,
            screenshotId: screenshot.id,
            url: trimmedUrl,
          }
        : { via: "pasted", text: words, url: trimmedUrl };
    setEvidenceDraft(draftKey, {
      input,
      preview: {
        text: words,
        label:
          passageLabel ??
          (trimmedUrl
            ? new URL(trimmedUrl).hostname.replace(/^www\./, "")
            : ""),
        ...(mode === "screenshot" && screenshot
          ? { imageUri: screenshot.uri }
          : {}),
      },
    });
    haptic.tap();
    router.back();
  };

  return (
    // The ScrollView is the sheet's root: a native form sheet lays a nested
    // scroll view over the header above it.
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      stickyHeaderIndices={[0]}
    >
      {/* Sticky headers hand their style to a wrapper and replace it with
          flex: 1, so the row lives on an inner view. */}
      <View style={styles.headerBar}>
        <View style={styles.header}>
          <HeaderButton
            label={t("quoteSource.cancel")}
            onPress={() => router.back()}
          />
          <Text style={styles.title} accessibilityRole="header">
            {t("quoteSource.title")}
          </Text>
          <PressScale
            onPress={done}
            style={[styles.donePill, !ready && styles.donePillOff]}
            accessibilityRole="button"
            accessibilityLabel={t("quoteSource.done")}
            accessibilityState={{ disabled: !ready }}
            accessibilityHint={
              linkValid ? undefined : t("quoteSource.linkNeeded")
            }
          >
            <Text style={styles.doneText}>{t("quoteSource.done")}</Text>
          </PressScale>
        </View>
        <LinearGradient
          pointerEvents="none"
          colors={[D.sheet, "rgba(18,18,19,0)"]}
          style={styles.headerFade}
        />
      </View>
      <View style={styles.content}>
        <Text style={styles.intro}>{t("quoteSource.intro")}</Text>

        <Segmented
          options={[
            {
              value: "paste" as const,
              label: t("quoteSource.pasteText"),
              symbol: "doc.on.clipboard",
            },
            ...(canRead
              ? [
                  {
                    value: "screenshot" as const,
                    label: t("quoteSource.addScreenshot"),
                    symbol: "photo.on.rectangle" as const,
                  },
                ]
              : []),
          ]}
          value={mode}
          onChange={(next) => {
            if (next === "screenshot" && !screenshot) void pickScreenshot();
            else setMode(next);
          }}
        />
        {!canRead ? <Hint text={t("quoteSource.noOcr")} /> : null}

        {mode === "screenshot" && screenshot ? (
          <Animated.View entering={fadeIn} style={styles.shotBlock}>
            <View
              style={[
                styles.shot,
                // Full width until the picture loads: with no width yet the
                // image never lays out, so it never reports its shape.
                shotAspect ? { aspectRatio: shotAspect } : { width: "100%" },
              ]}
            >
              <Image
                source={{ uri: screenshot.uri }}
                style={StyleSheet.absoluteFill}
                contentFit="contain"
                onLoad={(event) =>
                  setShotAspect(event.source.width / event.source.height)
                }
                accessibilityLabel={t("quoteSource.screenshotA11y")}
              />
            </View>
            <View style={styles.shotRow}>
              {screenshot.status === "uploading" ? (
                <Status text={t("quoteSource.uploading")} busy />
              ) : screenshot.status === "failed" ? (
                <View style={styles.failedBlock}>
                  <View style={styles.retry}>
                    <DebateSymbol
                      name={SYMBOL.error}
                      color={D.muted}
                      size={14}
                    />
                    <Text style={styles.hint}>{t(screenshot.error)}</Text>
                  </View>
                  <RetryButton
                    onPress={() =>
                      sendUpload(screenshot.uri, screenshot.base64)
                    }
                  />
                </View>
              ) : (
                <View />
              )}
              <SmallButton
                label={t("quoteSource.chooseAnother")}
                onPress={() => void pickScreenshot()}
              />
            </View>
          </Animated.View>
        ) : null}

        <Field label={t("quoteSource.link")}>
          <View style={styles.inputRow}>
            <TextInput
              value={url}
              onChangeText={(value) => {
                setUrl(value);
                setPassageLabel(null);
              }}
              placeholder={t("quoteSource.linkPlaceholder")}
              placeholderTextColor={D.faint}
              style={[styles.input, styles.inputFlex]}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              textContentType="URL"
              accessibilityLabel={t("quoteSource.link")}
            />
            <SmallButton
              label={t("quoteSource.pasteLink")}
              onPress={() =>
                void pasteInto((value) => {
                  setUrl(value);
                  setPassageLabel(null);
                })
              }
            />
          </View>
          {linkProblem ? (
            <Hint text={t(linkProblem)} />
          ) : !trimmedUrl ? (
            <Hint text={t("quoteSource.linkNeeded")} needed />
          ) : null}
        </Field>

        <Animated.View entering={fadeIn}>
          <Field label={t("quoteSource.words")}>
            {mode === "screenshot" && (reading || words) ? (
              <View style={styles.ocrNote}>
                <DebateSymbol
                  name="text.viewfinder"
                  color={D.muted}
                  size={14}
                />
                <Text style={styles.hint}>
                  {reading
                    ? t("quoteSource.reading")
                    : sentences
                      ? t("quoteSource.ocrPick")
                      : `${t("quoteSource.ocrNote")} ${t("quoteSource.ocrTrim")}`}
                </Text>
              </View>
            ) : null}
            {sentences && !reading ? (
              <View>
                {folded > 0 ? (
                  <PressScale
                    onPress={() => {
                      haptic.tap();
                      setShowHeadings(true);
                    }}
                    scaleTo={0.98}
                    style={styles.folded}
                    accessibilityRole="button"
                    accessibilityHint={t("quoteSource.headingsHint")}
                  >
                    <Text style={styles.foldedText}>
                      {t("quoteSource.headings", { count: folded })}
                    </Text>
                    <DebateSymbol
                      name="chevron.down"
                      color={D.muted}
                      size={12}
                    />
                  </PressScale>
                ) : null}
                {sentences.map((sentence, i) =>
                  i < folded ? null : (
                    <PartToggle
                      key={`${i}:${sentence}`}
                      text={sentence}
                      on={!dropped.has(i)}
                      compact
                      onPress={() => {
                        haptic.tap();
                        const next = new Set(dropped);
                        if (!next.delete(i)) next.add(i);
                        setDropped(next);
                        setText(keptWords(sentences, next));
                      }}
                    />
                  ),
                )}
              </View>
            ) : null}
            {reading ? (
              <View style={styles.readingBlock}>
                <SkeletonBlock width="100%" />
                <SkeletonBlock width="85%" />
                <SkeletonBlock width="60%" />
              </View>
            ) : (
              <TextInput
                // A fresh field per mode: iOS keeps a multiline field's old
                // height when its text is replaced, clipping the last line.
                key={mode}
                value={text}
                onChangeText={setText}
                multiline
                placeholder={t("quoteSource.wordsPlaceholder")}
                placeholderTextColor={D.faint}
                style={[styles.input, styles.words]}
                textAlignVertical="top"
                accessibilityLabel={t("quoteSource.words")}
                accessibilityHint={
                  mode === "screenshot" ? t("quoteSource.ocrNote") : undefined
                }
              />
            )}
            {readNothing && !reading ? (
              <Hint text={t("quoteSource.readNothing")} />
            ) : null}
            <View style={styles.wordsFooter}>
              {mode === "paste" ? (
                <SmallButton
                  label={t("quoteSource.pasteWords")}
                  onPress={() => void pasteInto(setText)}
                />
              ) : (
                <View />
              )}
              <Text
                style={[
                  styles.count,
                  words.length > MAX_QUOTE_CHARS && styles.countOver,
                ]}
              >
                {t("quoteSource.wordsCount", {
                  count: words.length,
                  max: MAX_QUOTE_CHARS,
                })}
              </Text>
            </View>
            {wordsProblem ? <Hint text={t(wordsProblem)} /> : null}
          </Field>
          <Text style={styles.checkNote}>{t("quoteSource.checkNote")}</Text>
        </Animated.View>

        {debateId ? (
          <MeasurePassages
            debateId={debateId}
            onPick={(passage) => {
              haptic.tap();
              setMode("paste");
              setUrl(passage.url);
              setText(passage.text.replace(/\s+/g, " ").trim());
              setPassageLabel(passage.label);
            }}
          />
        ) : null}
      </View>
    </ScrollView>
  );
}

interface Passage {
  text: string;
  label: string;
  url: string;
}

/** A measure debate's own documents, which Billion already holds. Hidden for other debates. */
function MeasurePassages({
  debateId,
  onPick,
}: {
  debateId: string;
  onPick: (passage: Passage) => void;
}) {
  const { t } = useAppTranslation();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(id);
  }, [query]);
  const cited = useQuery(trpc.debate.sourcePassages.queryOptions({ debateId }));
  const search = useQuery({
    ...trpc.debate.sourcePassages.queryOptions({ debateId, q: debounced }),
    enabled: debounced.length > 1,
  });
  const shown = debounced.length > 1 ? search : cited;
  const passages = useMemo(() => shown.data ?? [], [shown.data]);

  if (cited.isSuccess && cited.data.length === 0) return null;
  return (
    <View style={styles.measure}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {t("quoteSource.measureDocs")}
      </Text>
      <Text style={styles.hint}>{t("quoteSource.measureDocsHint")}</Text>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t("quoteSource.searchDocs")}
        placeholderTextColor={D.faint}
        style={styles.input}
        returnKeyType="search"
        accessibilityLabel={t("quoteSource.searchDocs")}
      />
      {shown.isPending && (debounced.length > 1 || cited.isPending) ? (
        <View style={styles.readingBlock}>
          <SkeletonBlock width="100%" height={56} radius={10} />
          <SkeletonBlock width="100%" height={56} radius={10} />
        </View>
      ) : shown.isError ? (
        <View style={styles.failedBlock}>
          <View style={styles.retry}>
            <DebateSymbol name={SYMBOL.error} color={D.muted} size={14} />
            <Text style={styles.hint}>{t("quoteSource.passagesFailed")}</Text>
          </View>
          <RetryButton onPress={() => void shown.refetch()} />
        </View>
      ) : passages.length === 0 ? (
        <Hint text={t("quoteSource.noPassages")} />
      ) : (
        passages.map((passage) => (
          <PressScale
            key={`${passage.url}:${passage.text}`}
            accessibilityRole="button"
            accessibilityLabel={t("quoteSource.usePassageA11y", {
              label: passage.label,
            })}
            onPress={() => onPick(passage)}
            style={styles.passage}
          >
            <Text style={styles.passageText} numberOfLines={4}>
              “{passage.text.replace(/\s+/g, " ").trim()}”
            </Text>
            <Text style={styles.passageLabel}>{passage.label}</Text>
          </PressScale>
        ))
      )}
    </View>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

/** `needed` marks the one thing standing between you and Done. */
function Hint({ text, needed }: { text: string; needed?: boolean }) {
  if (needed)
    return (
      <View style={styles.needed} accessibilityLiveRegion="polite">
        <DebateSymbol
          name="link"
          size={14}
          weight="semibold"
          color={D.accent}
        />
        <Text style={styles.neededText}>{text}</Text>
      </View>
    );
  return (
    <Text style={styles.hint} accessibilityLiveRegion="polite">
      {text}
    </Text>
  );
}

function Status({ text, busy }: { text: string; busy?: boolean }) {
  return (
    <View style={styles.retry} accessibilityLiveRegion="polite">
      {busy ? <ActivityIndicator size="small" color={D.muted} /> : null}
      <Text style={styles.hint}>{text}</Text>
    </View>
  );
}

function SmallButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <PressScale
      accessibilityRole="button"
      onPress={onPress}
      style={styles.small}
      hitSlop={6}
    >
      <Text style={styles.smallText}>{label}</Text>
    </PressScale>
  );
}

function HeaderButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={10}>
      <Text style={styles.headerButton}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  headerBar: { backgroundColor: D.sheet },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: M,
    paddingTop: Platform.OS === "ios" ? 18 : 14,
    paddingBottom: 10,
    marginBottom: 8,
    backgroundColor: D.sheet,
  },
  title: {
    flexShrink: 1,
    color: D.text,
    fontSize: 17,
    fontWeight: "600",
    textAlign: "center",
  },
  headerButton: { color: D.text, fontSize: 17 },
  headerFade: {
    position: "absolute",
    left: 0,
    right: 0,
    top: "100%",
    height: 16,
  },
  scroll: { flex: 1, backgroundColor: D.sheet },
  scrollContent: { paddingBottom: 48 },
  content: { paddingHorizontal: M, gap: 18 },
  intro: { color: D.muted, fontSize: 15, lineHeight: 21 },
  folded: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 40,
    paddingHorizontal: 12,
    marginBottom: 6,
  },
  foldedText: { color: D.muted, fontSize: 15 },
  field: { gap: 8 },
  label: { color: D.text, fontSize: 15, fontWeight: "600" },
  inputRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  input: {
    backgroundColor: D.card,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: D.text,
    fontSize: 16,
  },
  inputFlex: { flex: 1 },
  words: { minHeight: 120, lineHeight: 22 },
  wordsFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  count: { color: D.faint, fontSize: 12 },
  countOver: { color: D.text },
  hint: { flexShrink: 1, color: D.muted, fontSize: 13, lineHeight: 18 },
  needed: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  neededText: {
    flex: 1,
    color: D.accent,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
  },
  checkNote: { color: D.faint, fontSize: 13, lineHeight: 18, marginTop: 10 },
  donePill: {
    minWidth: 64,
    height: 34,
    paddingHorizontal: 16,
    borderRadius: 17,
    backgroundColor: D.text,
    alignItems: "center",
    justifyContent: "center",
  },
  donePillOff: { opacity: 0.35 },
  doneText: { color: "#000", fontSize: 15, fontWeight: "700" },
  small: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: D.button,
  },
  smallText: { color: D.text, fontSize: 14, fontWeight: "500" },
  shotBlock: { gap: 8 },
  shot: {
    height: 220,
    maxWidth: "100%",
    alignSelf: "center",
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#3A3A3C",
    overflow: "hidden",
    backgroundColor: D.bg,
  },
  shotRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  retry: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  failedBlock: { gap: 10, alignItems: "flex-start", flexShrink: 1 },
  ocrNote: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  readingBlock: { gap: 8, paddingVertical: 4 },
  measure: { gap: 10, marginTop: 8 },
  sectionTitle: { color: D.text, fontSize: 17, fontWeight: "600" },
  passage: {
    gap: 6,
    padding: 12,
    borderRadius: 12,
    backgroundColor: D.card,
  },
  passageText: { color: D.text, fontSize: 15, lineHeight: 21 },
  passageLabel: { color: D.muted, fontSize: 13 },
});
