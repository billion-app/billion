import { useEffect, useEffectEvent, useRef } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";

import { useRecordPosition } from "~/components/debate/actions";
import { DebateHow } from "~/components/debate/DebateHow";
import { markDebateHowSeen } from "~/utils/debate-how-seen";

const HOLDS = { agree: true, disagree: false } as const;

/**
 * How a debate's signals work. Opened by a reader's first Agree or Disagree
 * (with `postId` and `holds`), it records that tap once it closes, however it
 * is closed; opened from the Debates tab, it only explains.
 */
export default function DebateHowScreen() {
  const { postId, holds } = useLocalSearchParams<{
    postId?: string;
    holds?: keyof typeof HOLDS;
  }>();
  const router = useRouter();
  const record = useRecordPosition();
  const tap =
    postId && holds && holds in HOLDS ? { postId, holds: HOLDS[holds] } : null;

  const settle = useEffectEvent(() => {
    markDebateHowSeen();
    if (tap) record(tap.postId, tap.holds);
  });
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // Strict Mode unmounts and remounts at once; only a real close records.
      setTimeout(() => {
        if (!mounted.current) settle();
      }, 0);
    };
  }, []);

  return <DebateHow firstTap={tap !== null} onDone={() => router.back()} />;
}
