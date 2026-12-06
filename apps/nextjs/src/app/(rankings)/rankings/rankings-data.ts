import "server-only";

import { cache } from "react";

import type { RankingSlug } from "@acme/api/rankings";
import { createCaller } from "@acme/api";
import { db } from "@acme/db/client";

import { auth } from "~/auth/server";

const caller = createCaller({ authApi: auth.api, session: null, db });

export const getRanking = cache((ranking: RankingSlug) =>
  caller.content.getRanking({ ranking }),
);
