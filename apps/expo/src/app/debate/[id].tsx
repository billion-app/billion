import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { QuestionScreen } from "~/components/debate/QuestionScreen";
import { trpc } from "~/utils/api";

export default function DebateQuestionRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useQuery(trpc.debate.get.queryOptions({ id }));
  return <QuestionScreen query={query} />;
}
