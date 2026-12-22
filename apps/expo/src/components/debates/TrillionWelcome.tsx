import { useEffect, useRef, useState } from "react";
import { Modal, Platform } from "react-native";
import { usePathname, useRouter } from "expo-router";

import type { WelcomeStage } from "~/utils/trillion-welcome";
import { useOnboarding } from "~/hooks/useOnboarding";
import { whenSplashHidden } from "~/utils/splash-gate";
import { loadWelcomeStage, saveWelcomeStage } from "~/utils/trillion-welcome";
import { TrillionIntro } from "./TrillionIntro";
import { TrillionSpotlight } from "./TrillionSpotlight";

export function TrillionWelcome() {
  const { completed, isLoading } = useOnboarding();
  const pathname = usePathname();
  const router = useRouter();
  const [stage, setStage] = useState<WelcomeStage | null>(null);
  const asked = useRef(false);

  // The first answer the store gives is what was on disk at launch.
  useEffect(() => {
    if (Platform.OS === "web" || isLoading || asked.current) return;
    asked.current = true;
    void Promise.all([loadWelcomeStage(completed), whenSplashHidden()]).then(
      ([next]) => setStage(next),
    );
  }, [completed, isLoading]);

  // Only over Home, so a link or an alert that opened another screen is left
  // alone until the reader gets there.
  if (pathname !== "/" || stage === null || stage === "done") return null;

  const advance = (next: WelcomeStage) => {
    setStage(next);
    void saveWelcomeStage(next);
  };
  const finish = () => advance("done");

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={() => advance(stage === "intro" ? "spotlight" : "done")}
    >
      {stage === "intro" ? (
        <TrillionIntro onContinue={() => advance("spotlight")} />
      ) : (
        <TrillionSpotlight
          onTry={() => {
            finish();
            router.push("/puzzle");
          }}
          onOpenTab={() => {
            finish();
            router.navigate("/debates");
          }}
          onLater={finish}
        />
      )}
    </Modal>
  );
}
