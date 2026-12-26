/** Small pieces the Trillion pages share: the reader's face and the buttons. */
import { Pressable, StyleSheet, Text } from "react-native";

import type { RouterOutputs } from "~/utils/api";
import { ProfileFace } from "~/components/DigestProfileMark";
import { D } from "../debate/kit";
import { Mascot } from "../debate/Mascot";

type Viewer = RouterOutputs["debate"]["viewer"];
export type Me = Extract<Viewer, { signedIn: true }>;

export function MyFace({ me, size }: { me: Me | null; size: number }) {
  return me ? (
    <Mascot name={me.name} mascot={me.mascot} size={size} />
  ) : (
    <ProfileFace initials={null} size={size} />
  );
}

/** Threads has two buttons: solid white to act, outlined for the rest. */
export function Button({
  label,
  onPress,
  solid,
  grow,
  testID,
}: {
  label: string;
  onPress: () => void;
  solid?: boolean;
  grow?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        solid ? s.solid : s.outline,
        grow && s.grow,
        pressed && s.pressed,
      ]}
      accessibilityRole="button"
      testID={testID}
    >
      <Text style={[s.text, solid && s.solidText]} maxFontSizeMultiplier={1.4}>
        {label}
      </Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  button: {
    minHeight: 36,
    minWidth: 96,
    borderRadius: 10,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  solid: { backgroundColor: D.text },
  outline: { borderWidth: 1, borderColor: D.hair },
  grow: { flex: 1 },
  pressed: { opacity: 0.6 },
  text: { color: D.text, fontSize: 15, fontWeight: "600" },
  solidText: { color: "#000000" },
});
