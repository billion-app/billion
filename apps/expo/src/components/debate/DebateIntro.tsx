/**
 * The first visit to a debate: four black pages, each one picture and one
 * large line. The pictures are the debate's own pieces, so what a reader is
 * shown is what they will meet. Seen once per device.
 */
import type { ReactNode } from "react";
import { useRef, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { AppStringKey } from "~/i18n/app-strings";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { preferenceStorage } from "~/utils/client-storage";
import { Cast, ProofDemo, Ribbons, TestDemo } from "./IntroDemos";
import { D } from "./parts";

const SEEN = "billion.debate-intro-seen";

export function useDebateIntro() {
  const [show, setShow] = useState(() => !preferenceStorage.getItem(SEEN));
  return {
    show,
    done: () => {
      preferenceStorage.setItem(SEEN, "1");
      setShow(false);
    },
  };
}

export function DebateIntro({ onDone }: { onDone: () => void }) {
  const { t } = useAppTranslation();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pages = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);
  const art = Math.min(width, height * 0.5);

  const slides: {
    title: AppStringKey;
    note: AppStringKey;
    art: (active: boolean) => ReactNode;
  }[] = [
    {
      title: "debate.intro.case",
      note: "debate.intro.caseNote",
      art: (active) => (
        <Ribbons width={art} words={t("debate.intro.ribbon")} active={active} />
      ),
    },
    {
      title: "debate.intro.you",
      note: "debate.intro.youNote",
      art: (active) => <Cast size={art * 0.34} active={active} />,
    },
    {
      title: "debate.intro.test",
      note: "debate.intro.testNote",
      art: (active) => <TestDemo active={active} />,
    },
    {
      title: "debate.intro.proof",
      note: "debate.intro.proofNote",
      art: (active) => <ProofDemo active={active} />,
    },
  ];
  const last = page === slides.length - 1;

  const next = () => {
    if (last) return onDone();
    pages.current?.scrollTo({ x: width * (page + 1) });
    setPage(page + 1);
  };

  return (
    <Modal visible animationType="fade" onRequestClose={onDone}>
      <View style={[s.screen, { paddingTop: insets.top }]}>
        <Pressable
          style={s.skip}
          onPress={onDone}
          hitSlop={10}
          accessibilityRole="button"
          testID="debate-intro-skip"
        >
          <Text style={s.skipText}>{t("debate.intro.skip")}</Text>
        </Pressable>
        <ScrollView
          ref={pages}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(event) =>
            setPage(Math.round(event.nativeEvent.contentOffset.x / width))
          }
        >
          {slides.map((slide, index) => (
            <View key={slide.title} style={[s.page, { width }]}>
              {/* Each demo plays only while its page is in view. */}
              <View style={s.art}>
                {Math.abs(index - page) <= 1 ? slide.art(index === page) : null}
              </View>
              <Text style={s.title} accessibilityRole="header">
                {t(slide.title)}
              </Text>
              <Text style={s.note}>{t(slide.note)}</Text>
            </View>
          ))}
        </ScrollView>
        <View
          style={[s.foot, { paddingBottom: Math.max(insets.bottom, 16) + 4 }]}
        >
          <View style={s.dots}>
            {slides.map((slide, index) => (
              <View
                key={slide.title}
                style={[s.dot, index === page && s.dotOn]}
              />
            ))}
          </View>
          <Pressable
            style={({ pressed }) => [s.button, pressed && { opacity: 0.7 }]}
            onPress={next}
            accessibilityRole="button"
            testID="debate-intro-next"
          >
            <Text style={s.buttonText}>
              {t(last ? "debate.intro.start" : "debate.intro.next")}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000000" },
  skip: { alignSelf: "flex-end", paddingHorizontal: 20, paddingVertical: 12 },
  skipText: { ...sf.medium, fontSize: 15, color: D.soft },
  page: { alignItems: "center" },
  art: {
    flex: 1,
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  title: {
    ...sf.bold,
    fontSize: 34,
    lineHeight: 39,
    letterSpacing: -0.8,
    color: D.name,
    textAlign: "center",
    paddingHorizontal: 28,
    paddingTop: 20,
  },
  note: {
    ...sf.medium,
    fontSize: 17,
    lineHeight: 23,
    color: D.soft,
    textAlign: "center",
    paddingHorizontal: 36,
    paddingTop: 10,
    minHeight: 80,
  },
  foot: { paddingHorizontal: 20, paddingTop: 8, gap: 20 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 7 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: D.edge },
  dotOn: { width: 22, backgroundColor: D.name },
  button: {
    height: 54,
    borderRadius: 27,
    backgroundColor: D.name,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { ...sf.bold, fontSize: 17, color: "#000000" },
});
