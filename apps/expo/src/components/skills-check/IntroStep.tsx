/** "Five skills to unlock challenges": what the check covers, then Start. */
import { Fragment } from "react";
import { Text, View } from "react-native";
import Animated from "react-native-reanimated";

import type { Lesson } from "./flow";
import { enterRow, SkeletonBlock } from "~/components/debate/kit";
import { spoken } from "~/components/debate/model/format";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { s } from "./parts";

export function IntroBody({ lessons }: { lessons: readonly Lesson[] | null }) {
  const { t } = useAppTranslation();
  const skills = lessons?.filter((lesson) => lesson.id === lesson.skill);
  return (
    <View style={{ gap: 20 }}>
      <Text style={s.h1} accessibilityRole="header">
        {t("skillsCheck.intro.title")}
      </Text>
      <View
        style={s.list}
        accessible={!skills}
        accessibilityLabel={skills ? undefined : t("skillsCheck.loading")}
      >
        {skills
          ? skills.map((lesson, i) => (
              <Fragment key={lesson.id}>
                {i > 0 ? <View style={s.hairline} /> : null}
                <Animated.View
                  entering={enterRow}
                  style={s.listRow}
                  accessible
                  accessibilityLabel={spoken(
                    String(i + 1),
                    lesson.title,
                    lesson.gloss,
                  )}
                >
                  <Text style={[s.muted, { width: 22, fontWeight: "600" }]}>
                    {i + 1}
                  </Text>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={s.body}>{lesson.title}</Text>
                    <Text style={s.small}>{lesson.gloss}</Text>
                  </View>
                </Animated.View>
              </Fragment>
            ))
          : [0, 1, 2, 3, 4].map((i) => (
              <Fragment key={i}>
                {i > 0 ? <View style={s.hairline} /> : null}
                <View style={s.listRow}>
                  <SkeletonBlock width={12} height={15} />
                  <View style={{ flex: 1, gap: 6 }}>
                    <SkeletonBlock width="55%" height={15} />
                    <SkeletonBlock width="85%" height={12} />
                  </View>
                </View>
              </Fragment>
            ))}
      </View>
      <Text style={s.small}>{t("skillsCheck.intro.private")}</Text>
    </View>
  );
}
