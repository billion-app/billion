import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth, getSession } from "~/auth/server";
import { SignOutButton } from "./auth-button-tracked";
import { EmailCodeSignIn } from "./email-code-sign-in";

export async function AuthShowcase() {
  const session = await getSession();

  if (!session) return <EmailCodeSignIn />;

  const signOutAction = async () => {
    "use server";
    await auth.api.signOut({
      headers: await headers(),
    });
    redirect("/");
  };

  return (
    <div className="flex flex-col items-center justify-center gap-4">
      <p className="text-center text-2xl">
        <span>Logged in as {session.user.name}</span>
      </p>

      <form>
        <SignOutButton formAction={signOutAction} />
      </form>
    </div>
  );
}
