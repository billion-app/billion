import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { QuestionScreen } from "~/components/debate/QuestionScreen";
import { trpc } from "~/utils/api";

/** A measure's disputed question, opened from the Trillion reader. */
export default function MeasureDebateRoute() {
  const { number, cruxId, electionDate } = useLocalSearchParams<{
    number: string;
    cruxId: string;
    electionDate?: string;
  }>();
  const query = useQuery(
    trpc.debate.forCrux.queryOptions({
      number,
      cruxId,
      ...(electionDate ? { electionDate } : {}),
    }),
  );
  return <QuestionScreen query={query} />;
}
