/** The two welcome screens: the cover, then one worked example. */
import { useState } from "react";
import { Modal } from "react-native";
import { useQuery } from "@tanstack/react-query";

import { useRequireSignIn } from "~/components/account/SignInRequest";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";
import { TrillionCover } from "./TrillionCover";
import { TrillionIntro } from "./TrillionIntro";

export function TrillionIntroGate({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<"cover" | "example">("cover");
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
  return (
    <Modal visible animationType="fade" onRequestClose={onDone}>
      {step === "cover" ? (
        <TrillionCover
          onContinue={() => setStep("example")}
          onSignIn={signedIn === false ? signIn : undefined}
        />
      ) : (
        <TrillionIntro onContinue={onDone} />
      )}
    </Modal>
  );
}
