import { Text, View } from "react-native";

import { BillLinks } from "~/components/gossip/bill-links";
import { GossipScreen, Portrait } from "~/components/gossip/parts";
import { s } from "~/components/gossip/theme";

/** The plain-words page, keeping the bill's own words apart from ours. */
export default function GossipBill() {
  return (
    <GossipScreen title="What it says">
      <View style={{ padding: 16, gap: 14 }}>
        <Text style={s.role}>A real bill · H.R. 8294</Text>
        <Text style={[s.title, { fontSize: 28 }]}>
          An extra tax on very high incomes
        </Text>
        <Portrait who="beyer" />
        <Text style={s.quizTitle}>In plain words</Text>
        {[
          "A single person pays 10% more on income over $1 million a year.",
          "A married couple filing together pays it on income over $2 million.",
          "It is not law. The last step we found: sent to a House committee on April 15, 2026.",
        ].map((line) => (
          <Text key={line} style={s.leadText}>
            • {line}
          </Text>
        ))}
        <Text style={s.quizTitle}>The bill's own words</Text>
        <Text style={s.leadText}>
          “…there is hereby imposed (in addition to any other tax imposed by
          this subtitle) a tax equal to 10 percent of so much of the modified
          adjusted gross income of the taxpayer as exceeds $2,000,000.”
        </Text>
        <Text style={s.caption}>
          Section 2. It then swaps in $1,000,000 for people not filing jointly.
          Source: govinfo.gov, BILLS-119hr8294ih.
        </Text>
        <Text style={s.quizTitle}>What it doesn't say</Text>
        <Text style={s.leadText}>What the money would be spent on.</Text>
        <BillLinks onPlainPage />
      </View>
    </GossipScreen>
  );
}
