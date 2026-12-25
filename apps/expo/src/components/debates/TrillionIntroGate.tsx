/**
 * The welcome: the cover, choosing questions, one worked example and, for a
 * reader without an account, an offer to sign in. Nothing here is required.
 */
import { useState } from "react";
import { Modal } from "react-native";
import { useQuery } from "@tanstack/react-query";

import type { MenuQuestion } from "./SideMenu";
import { useRequireSignIn } from "~/components/account/SignInRequest";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";
import { D } from "../debate/kit";
import { JoinPreview } from "./JoinPreview";
import { PickQuestions } from "./PickQuestions";
import { StepFrame } from "./StepFrame";
import { TrillionCover } from "./TrillionCover";
import { TrillionIntro } from "./TrillionIntro";

/** As many as fit on a phone without scrolling. */
const PICKS = 5;

export function TrillionIntroGate({
  questions,
  onDone,
}: {
  questions: MenuQuestion[];
  onDone: () => void;
}) {
  const [step, setStep] = useState<"cover" | "pick" | "example" | "join">(
    "cover",
  );
  const { t } = useAppTranslation();
  const requireSignIn = useRequireSignIn();
  const signedIn = useQuery(trpc.debate.viewer.queryOptions()).data?.signedIn;
  const signIn = () => {
    onDone();
    // The sheet can't open over this modal, so it waits for it to leave.
    setTimeout(
      () => requireSignIn(t("debate.signIn.write"), () => undefined),
      450,
    );
  };
  const screen = () => {
    if (step === "cover")
      return (
        <TrillionCover
          onContinue={() => setStep(questions.length ? "pick" : "example")}
          onSignIn={signedIn === false ? signIn : undefined}
        />
      );
    if (step === "pick")
      return (
        <StepFrame
          key="pick"
          title={t("trillionWelcome.pickTitle")}
          action={t("trillionWelcome.continue")}
          onAction={() => setStep("example")}
          skip={t("trillionWelcome.skip")}
          onSkip={() => setStep("example")}
          accent={D.yes}
          testID="trillion-pick"
        >
          <PickQuestions questions={questions.slice(0, PICKS)} />
        </StepFrame>
      );
    if (step === "example")
      return (
        <TrillionIntro
          onContinue={() => (signedIn === false ? setStep("join") : onDone())}
        />
      );
    return (
      <StepFrame
        key="join"
        title={t("trillionWelcome.joinTitle")}
        action={t("debate.signIn.button")}
        onAction={signIn}
        skip={t("trillionWelcome.later")}
        onSkip={onDone}
        accent="#FFD60A"
        testID="trillion-join"
      >
        <JoinPreview />
      </StepFrame>
    );
  };
  return (
    <Modal visible animationType="fade" onRequestClose={onDone}>
      {screen()}
    </Modal>
  );
}
