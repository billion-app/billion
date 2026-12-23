import type { StyleProp, TextStyle } from "react-native";
import { StyleSheet } from "react-native";

import type { InlineDefinition } from "./DefinedText";
import { BillReaderPalette as R, sf, BillReaderType as T } from "~/styles";
import { DefinedText } from "./DefinedText";

export function ReaderText({
  text,
  terms = [],
  style,
  emphasize = true,
}: {
  text: string;
  terms?: readonly InlineDefinition[];
  style?: StyleProp<TextStyle>;
  emphasize?: boolean;
}) {
  return (
    <DefinedText
      text={text.replaceAll("**", "")}
      emphasis={
        emphasize
          ? Array.from(text.matchAll(/\*\*([^*]+)\*\*/g), (m) => m[1] ?? "")
          : []
      }
      emphasisStyle={s.inlineEmphasis}
      termStyle={s.definitionTerm}
      terms={terms.map((term) => ({
        ...term,
        plain: term.plain.replaceAll("**", ""),
      }))}
      accent={R.link}
      style={[s.prose, style]}
    />
  );
}

const s = StyleSheet.create({
  prose: { ...T.body, color: R.reading },
  inlineEmphasis: { ...sf.bold, color: R.text },
  definitionTerm: {
    color: R.reading,
    textDecorationLine: "underline",
    textDecorationStyle: "dotted",
    textDecorationColor: R.muted,
  },
});
