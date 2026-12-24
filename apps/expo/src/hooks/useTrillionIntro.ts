import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "billion.trillion-intro.v2";

/** Whether to show the welcome: once, the first time Debates is opened. */
export function useTrillionIntro(): [boolean, () => void] {
  const [show, setShow] = useState(false);
  useEffect(() => {
    void AsyncStorage.getItem(KEY)
      .then((seen) => setShow(seen === null))
      // A storage failure must not get in the way of reading.
      .catch(() => setShow(false));
  }, []);
  const finish = () => {
    setShow(false);
    void AsyncStorage.setItem(KEY, "seen").catch(() => {
      /* seeing it again beats an error */
    });
  };
  return [show, finish];
}
