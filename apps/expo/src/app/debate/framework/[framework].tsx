import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { Framework } from "@acme/validators";
import { FRAMEWORKS } from "@acme/validators";

import {
  QuestionScreen,
  useDebatePage,
} from "~/components/debate/QuestionScreen";
import { trpc } from "~/utils/api";

const isFramework = (value: string): value is Framework =>
  (FRAMEWORKS as readonly string[]).includes(value);

/** A way of reasoning's own debate, where disagreement with it happens once. */
export default function FrameworkDebateRoute() {
  const params = useLocalSearchParams<{ framework: string }>();
  const framework = isFramework(params.framework)
    ? params.framework
    : "consequences";
  const page = useDebatePage();
  const query = useQuery({
    ...trpc.debate.forFramework.queryOptions({ framework, limit: page.limit }),
    ...page.options,
  });
  return (
    <QuestionScreen
      query={query}
      framework={framework}
      onShowMore={page.showMore}
    />
  );
}
