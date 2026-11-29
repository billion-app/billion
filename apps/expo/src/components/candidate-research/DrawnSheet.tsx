/** A native sheet with a large heading, for reading one thing at a time. */
import type { ReactNode } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BallotText as Text } from "~/components/ballot-evidence/BallotText";
import { Icon } from "~/components/ui/Icon";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, planes, sf } from "~/styles";

export function DrawnSheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={s.page} accessibilityViewIsModal>
        <ScrollView
          contentContainerStyle={[
            s.content,
            { paddingBottom: insets.bottom + 32 },
          ]}
        >
          <TouchableOpacity
            style={s.close}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("Close")}
            hitSlop={8}
          >
            <Icon name="close" size={18} color={P.inkOnNight} />
          </TouchableOpacity>
          <Text style={s.title} accessibilityRole="header">
            {title}
          </Text>
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: P.canvas },
  content: { paddingHorizontal: 22, paddingTop: 16, gap: 18 },
  close: {
    alignSelf: "flex-end",
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: planes.surface,
  },
  title: {
    ...sf.heavy,
    fontSize: 32,
    lineHeight: 37,
    letterSpacing: -1,
    color: P.inkOnNight,
  },
});
