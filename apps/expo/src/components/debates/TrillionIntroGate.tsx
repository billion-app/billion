/** The two welcome screens: the cover, then one worked example. */
import { useState } from "react";
import { Modal } from "react-native";

import { TrillionCover } from "./TrillionCover";
import { TrillionIntro } from "./TrillionIntro";

export function TrillionIntroGate({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<"cover" | "example">("cover");
  return (
    <Modal visible animationType="fade" onRequestClose={onDone}>
      {step === "cover" ? (
        <TrillionCover onContinue={() => setStep("example")} />
      ) : (
        <TrillionIntro onContinue={onDone} />
      )}
    </Modal>
  );
}
