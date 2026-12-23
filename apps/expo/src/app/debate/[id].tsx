import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import {
  QuestionScreen,
  useDebatePage,
} from "~/components/debate/QuestionScreen";
import { trpc } from "~/utils/api";

export default function DebateQuestionRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const page = useDebatePage();
  const query = useQuery({
    ...trpc.debate.get.queryOptions({ id, limit: page.limit }),
    ...page.options,
  });
  return <QuestionScreen query={query} onShowMore={page.showMore} />;
}
