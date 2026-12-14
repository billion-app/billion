import { appReleaseRouter } from "./router/app-release";
import { authRouter } from "./router/auth";
import { candidateBriefsRouter } from "./router/candidate-briefs";
import { candidateResearchEditorialRouter } from "./router/candidate-research-editorial";
import { civicRouter } from "./router/civic";
import { contentRouter } from "./router/content";
import { debateRouter } from "./router/debate";
import { feedbackRouter } from "./router/feedback";
import { legistarRouter } from "./router/legistar";
import { notificationsRouter } from "./router/notifications";
import { openStatesRouter } from "./router/open-states";
import { postRouter } from "./router/post";
import { puzzleRouter, skillsCheckRouter } from "./router/skills-check";
import { userRouter } from "./router/user";
import { videoRouter } from "./router/video";
import { createCallerFactory, createTRPCRouter } from "./trpc";

export const appRouter = createTRPCRouter({
  auth: authRouter,
  appRelease: appReleaseRouter,
  civic: civicRouter,
  candidateBriefs: candidateBriefsRouter,
  candidateResearchEditorial: candidateResearchEditorialRouter,
  legistar: legistarRouter,
  openStates: openStatesRouter,
  post: postRouter,
  puzzle: puzzleRouter,
  skillsCheck: skillsCheckRouter,
  content: contentRouter,
  debate: debateRouter,
  feedback: feedbackRouter,
  notifications: notificationsRouter,
  video: videoRouter,
  user: userRouter,
});

// export type definition of API
export type AppRouter = typeof appRouter;

/** Server-side caller — see `createCallerFactory`. */
export const createCaller = createCallerFactory(appRouter);
