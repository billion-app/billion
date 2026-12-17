import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import {
  QuestionScreen,
  useDebatePage,
} from "~/components/debate/QuestionScreen";
import { trpc } from "~/utils/api";

/** A measure's disputed question, opened from the Trillion reader. */
export default function MeasureDebateRoute() {
  const { number, cruxId, electionDate } = useLocalSearchParams<{
    number: string;
    cruxId: string;
    electionDate?: string;
  }>();
  const page = useDebatePage();
  const query = useQuery({
    ...trpc.debate.forCrux.queryOptions({
      number,
      cruxId,
      limit: page.limit,
      ...(electionDate ? { electionDate } : {}),
    }),
    ...page.options,
  });
  return <QuestionScreen query={query} onShowMore={page.showMore} />;
}
