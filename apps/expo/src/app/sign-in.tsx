import { Stack } from "expo-router";

import { SignInSheet } from "~/components/account/SignInSheet";
import { D } from "~/components/debate/kit";

export default function SignInRoute() {
  return (
    <>
      <Stack.Screen options={{ contentStyle: { backgroundColor: D.card } }} />
      <SignInSheet />
    </>
  );
}
