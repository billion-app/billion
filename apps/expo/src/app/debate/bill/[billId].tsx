import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import {
  QuestionScreen,
  useDebatePage,
} from "~/components/debate/QuestionScreen";
import { trpc } from "~/utils/api";

/** Whether a bill is a good idea, opened from the bill's reader. */
export default function BillDebateRoute() {
  const { billId } = useLocalSearchParams<{ billId: string }>();
  const page = useDebatePage();
  const query = useQuery({
    ...trpc.debate.forBill.queryOptions({ billId, limit: page.limit }),
    ...page.options,
  });
  return <QuestionScreen query={query} onShowMore={page.showMore} />;
}
