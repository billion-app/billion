import { Linking, Pressable, StyleSheet, Text, View } from "react-native";

import type { SourceQuote } from "@acme/validators";

import { D } from "../kit";

/**
 * A quoted source inside a post: the verbatim words, where they came from,
 * and what Billion could establish about them.
 */
export function SourceEvidence({ source }: { source: SourceQuote }) {
  return (
    <View style={styles.card}>
      <Text style={styles.quote}>“{source.text}”</Text>
      {source.url ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => source.url && void Linking.openURL(source.url)}
        >
          <Text style={styles.label}>{source.label} ›</Text>
        </Pressable>
      ) : (
        <Text style={styles.label}>{source.label}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: D.card,
    gap: 6,
  },
  quote: { color: D.text, fontSize: 15, lineHeight: 21 },
  label: { color: D.muted, fontSize: 13 },
});
