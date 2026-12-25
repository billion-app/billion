import { StyleSheet } from "react-native";
import { useRouter } from "expo-router";

import { Text } from "~/components/Themed";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";

const TERMS = "\u2063T\u2063";
const RULES = "\u2063R\u2063";

/**
 * "By continuing you agree to the Terms and Community Rules", shown wherever
 * an account can be made. Both links open the Terms, which start with the
 * community rules.
 */
export function AgreeLine() {
  const { t } = useAppTranslation();
  const router = useRouter();
  const open = () => router.push("/settings/terms");
  const pieces = t("account.agree", { terms: TERMS, rules: RULES }).split(
    new RegExp(`(${TERMS}|${RULES})`),
  );
  return (
    <Text style={s.line}>
      {pieces.map((piece, i) =>
        piece === TERMS || piece === RULES ? (
          <Text
            key={piece}
            style={s.link}
            accessibilityRole="link"
            onPress={open}
          >
            {t(piece === TERMS ? "account.agree.terms" : "account.agree.rules")}
          </Text>
        ) : (
          <Text key={`${i}`} style={s.words}>
            {piece}
          </Text>
        ),
      )}
    </Text>
  );
}

const s = StyleSheet.create({
  line: {
    ...sf.regular,
    fontSize: 13,
    lineHeight: 18,
    color: P.quiet,
    textAlign: "center",
    marginTop: 6,
    paddingHorizontal: 28,
  },
  words: { color: P.quiet },
  link: { color: P.quiet, textDecorationLine: "underline" },
});
