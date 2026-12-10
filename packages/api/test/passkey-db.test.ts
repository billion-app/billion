import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import test from "node:test";

import { eq, inArray, like } from "@acme/db";
import { passkey, rateLimit, session, user } from "@acme/db/schema";

import { VirtualAuthenticator } from "./virtual-authenticator";

const ORIGIN = "http://localhost:3000";

void test(
  "passkeys make, open, extend and close an account",
  { skip: !process.env.DEBATE_TEST_DATABASE_URL },
  async (t) => {
    const databaseUrl = process.env.DEBATE_TEST_DATABASE_URL;
    assert.ok(databaseUrl);
    const target = new URL(databaseUrl);
    assert.ok(["localhost", "127.0.0.1"].includes(target.hostname));
    assert.match(target.pathname, /_test$/);
    process.env.POSTGRES_URL = target.toString();
    const { db } = await import("@acme/db/client");
    const { initAuth } = await import("@acme/auth");

    const auth = initAuth({
      baseUrl: ORIGIN,
      productionUrl: ORIGIN,
      secret: "passkey-test-secret-passkey-test-secret-0123",
      providers: {
        passkey: { rpID: "localhost", origins: [ORIGIN] },
        apple: null,
        discord: null,
        devPasswordLogin: true,
      },
    });

    const created = new Set<string>();
    t.after(async () => {
      if (created.size > 0) {
        await db.delete(user).where(inArray(user.id, [...created]));
      }
    });

    /** One device: its own cookies, as the app keeps them. */
    const device = (ip = randomIp(), handler = auth.handler) => {
      const cookies = new Map<string, string>();
      const call = async (
        path: string,
        init: { method?: string; body?: unknown } = {},
      ) => {
        const headers = new Headers({
          origin: ORIGIN,
          "x-forwarded-for": ip,
        });
        if (cookies.size > 0) {
          headers.set(
            "cookie",
            [...cookies].map(([k, v]) => `${k}=${v}`).join("; "),
          );
        }
        if (init.body !== undefined) {
          headers.set("content-type", "application/json");
        }
        const response = await handler(
          new Request(`${ORIGIN}/api/auth${path}`, {
            method: init.method ?? (init.body === undefined ? "GET" : "POST"),
            headers,
            body:
              init.body === undefined ? undefined : JSON.stringify(init.body),
          }),
        );
        for (const line of response.headers.getSetCookie()) {
          const [pair = ""] = line.split(";");
          const at = pair.indexOf("=");
          const name = pair.slice(0, at);
          const value = pair.slice(at + 1);
          if (!value || /max-age=0/i.test(line)) cookies.delete(name);
          else cookies.set(name, value);
        }
        const text = await response.text();
        const json = response.headers
          .get("content-type")
          ?.includes("application/json")
          ? (JSON.parse(text) as Record<string, unknown>)
          : {};
        return { status: response.status, json };
      };
      return { call, cookies };
    };

    const signUp = async (
      phone: ReturnType<typeof device>,
      key: VirtualAuthenticator,
      name: string,
    ) => {
      const options = await phone.call(
        `/passkey/generate-register-options?context=${encodeURIComponent(name)}`,
      );
      assert.equal(options.status, 200);
      const verified = await phone.call("/passkey/verify-registration", {
        body: {
          response: key.create(options.json as never),
          name: "Test iPhone",
          createSession: true,
        },
      });
      assert.equal(verified.status, 200, JSON.stringify(verified.json));
      const id = (verified.json.user as { id: string }).id;
      created.add(id);
      return id;
    };

    const signIn = async (
      phone: ReturnType<typeof device>,
      key: VirtualAuthenticator,
    ) => {
      const options = await phone.call(
        "/passkey/generate-authenticate-options",
      );
      assert.equal(options.status, 200);
      return phone.call("/passkey/verify-authentication", {
        body: { response: key.get(options.json as never) },
      });
    };

    const usersNamed = (name: string) =>
      db.select({ id: user.id }).from(user).where(eq(user.name, name));

    const whoAmI = async (phone: ReturnType<typeof device>) => {
      const result = await phone.call("/get-session");
      return (result.json as { user?: { id: string } } | null)?.user?.id;
    };

    await t.test(
      "sign-up makes the account only once the passkey verifies",
      async () => {
        const name = `Priya Sharma ${randomInt(1e9)}`;
        const phone = device();
        const key = new VirtualAuthenticator(ORIGIN);
        const options = await phone.call(
          `/passkey/generate-register-options?context=${encodeURIComponent(name)}`,
        );
        assert.equal(options.status, 200);
        assert.equal((options.json.rp as { id: string }).id, "localhost");
        assert.equal((options.json.user as { name: string }).name, name);
        assert.deepEqual(await usersNamed(name), []);

        const verified = await phone.call("/passkey/verify-registration", {
          body: {
            response: key.create(options.json as never),
            name: "Test iPhone",
            createSession: true,
          },
        });
        assert.equal(verified.status, 200, JSON.stringify(verified.json));
        const id = (verified.json.user as { id: string }).id;
        created.add(id);

        const [row] = await db.select().from(user).where(eq(user.id, id));
        assert.ok(row);
        assert.equal(row.name, name);
        assert.match(row.email, /@passkey\.invalid$/);
        const keys = await db
          .select()
          .from(passkey)
          .where(eq(passkey.userId, id));
        assert.equal(keys.length, 1);
        assert.equal(keys[0]?.name, "Test iPhone");
        assert.equal(await whoAmI(phone), id);
      },
    );

    await t.test(
      "an abandoned or refused sign-up leaves no account",
      async () => {
        const abandoned = `Abandoned ${randomInt(1e9)}`;
        const phone = device();
        const options = await phone.call(
          `/passkey/generate-register-options?context=${encodeURIComponent(abandoned)}`,
        );
        assert.equal(options.status, 200);
        assert.deepEqual(await usersNamed(abandoned), []);

        const noSession = `No session ${randomInt(1e9)}`;
        const other = device();
        const otherOptions = await other.call(
          `/passkey/generate-register-options?context=${encodeURIComponent(noSession)}`,
        );
        const refused = await other.call("/passkey/verify-registration", {
          body: {
            response: new VirtualAuthenticator(ORIGIN).create(
              otherOptions.json as never,
            ),
          },
        });
        assert.equal(refused.status, 400);
        assert.deepEqual(await usersNamed(noSession), []);

        const nameless = await device().call(
          "/passkey/generate-register-options",
        );
        assert.equal(nameless.status, 400);
      },
    );

    await t.test(
      "a sign-up that fails after making the user rolls it back",
      async () => {
        const key = new VirtualAuthenticator(ORIGIN);
        await signUp(device(), key, `First ${randomInt(1e9)}`);
        const name = `Duplicate ${randomInt(1e9)}`;
        const phone = device();
        const options = await phone.call(
          `/passkey/generate-register-options?context=${encodeURIComponent(name)}`,
        );
        // The user row is written before the passkey; the passkey insert then
        // fails on the credential id another account already holds.
        const result = await phone.call("/passkey/verify-registration", {
          body: {
            response: key.create(options.json as never, {
              credentialId: key.credentials[0]?.id,
            }),
            createSession: true,
          },
        });
        assert.notEqual(result.status, 200);
        assert.deepEqual(await usersNamed(name), []);
        assert.equal(await whoAmI(phone), undefined);
      },
    );

    await t.test(
      "a passkey made for another site or origin is refused",
      async () => {
        for (const override of [
          { origin: "https://billion-news.example" },
          { rpId: "billion-news.example" },
        ]) {
          const name = `Phished ${randomInt(1e9)}`;
          const phone = device();
          const options = await phone.call(
            `/passkey/generate-register-options?context=${encodeURIComponent(name)}`,
          );
          const result = await phone.call("/passkey/verify-registration", {
            body: {
              response: new VirtualAuthenticator(ORIGIN).create(
                options.json as never,
                override,
              ),
              createSession: true,
            },
          });
          assert.equal(result.status, 400, JSON.stringify(override));
          assert.deepEqual(await usersNamed(name), []);
        }

        const key = new VirtualAuthenticator(ORIGIN);
        await signUp(device(), key, `Real ${randomInt(1e9)}`);
        for (const override of [
          { origin: "https://billion-news.example" },
          { rpId: "billion-news.example" },
        ]) {
          const phone = device();
          const options = await phone.call(
            "/passkey/generate-authenticate-options",
          );
          const result = await phone.call("/passkey/verify-authentication", {
            body: { response: key.get(options.json as never, override) },
          });
          assert.notEqual(result.status, 200, JSON.stringify(override));
          assert.equal(await whoAmI(phone), undefined);
        }
      },
    );

    await t.test("sign out, then sign back in with the passkey", async () => {
      const phone = device();
      const key = new VirtualAuthenticator(ORIGIN);
      const id = await signUp(phone, key, `Returning ${randomInt(1e9)}`);
      assert.equal((await phone.call("/sign-out", { body: {} })).status, 200);
      assert.equal(await whoAmI(phone), undefined);

      const result = await signIn(phone, key);
      assert.equal(result.status, 200, JSON.stringify(result.json));
      assert.equal(await whoAmI(phone), id);
    });

    await t.test(
      "add a second passkey, remove one, never the last",
      async () => {
        const phone = device();
        const first = new VirtualAuthenticator(ORIGIN);
        const id = await signUp(phone, first, `Two Keys ${randomInt(1e9)}`);

        const second = new VirtualAuthenticator(ORIGIN);
        const options = await phone.call(
          `/passkey/generate-register-options?name=${encodeURIComponent("Two Keys")}`,
        );
        assert.equal(options.status, 200);
        const added = await phone.call("/passkey/verify-registration", {
          body: {
            response: second.create(options.json as never),
            name: "iPad",
          },
        });
        assert.equal(added.status, 200, JSON.stringify(added.json));

        const listed = await phone.call("/passkey/list-user-passkeys");
        const keys = listed.json as unknown as { id: string; name: string }[];
        assert.deepEqual(keys.map((k) => k.name).sort(), [
          "Test iPhone",
          "iPad",
        ]);
        assert.ok((await signIn(device(), second)).status === 200);

        const [ipad, iphone] = [
          keys.find((k) => k.name === "iPad"),
          keys.find((k) => k.name === "Test iPhone"),
        ];
        assert.ok(ipad && iphone);
        const removed = await phone.call("/passkey/remove", {
          body: { id: ipad.id },
        });
        assert.equal(removed.status, 200);
        const last = await phone.call("/passkey/remove", {
          body: { id: iphone.id },
        });
        assert.equal(last.status, 400);
        assert.equal(last.json.code, "LAST_SIGN_IN_METHOD");
        assert.equal(
          (
            await phone.call("/passkey/delete-passkey", {
              body: { id: iphone.id },
            })
          ).status,
          404,
        );
        const left = await db
          .select()
          .from(passkey)
          .where(eq(passkey.userId, id));
        assert.deepEqual(
          left.map((k) => k.id),
          [iphone.id],
        );
        assert.notEqual((await signIn(device(), second)).status, 200);
      },
    );

    await t.test("a passkey can't land on someone else's account", async () => {
      const victim = device();
      const victimId = await signUp(
        victim,
        new VirtualAuthenticator(ORIGIN),
        `Victim ${randomInt(1e9)}`,
      );
      const attacker = device();
      const attackerId = await signUp(
        attacker,
        new VirtualAuthenticator(ORIGIN),
        `Attacker ${randomInt(1e9)}`,
      );

      // A signed-in device asking to sign up registers for its own account.
      const name = `Planted ${randomInt(1e9)}`;
      const options = await attacker.call(
        `/passkey/generate-register-options?context=${encodeURIComponent(name)}`,
      );
      const own = await attacker.call("/passkey/verify-registration", {
        body: {
          response: new VirtualAuthenticator(ORIGIN).create(
            options.json as never,
          ),
          createSession: true,
        },
      });
      assert.equal(own.status, 200, JSON.stringify(own.json));
      assert.equal(own.json.userId, attackerId);
      assert.deepEqual(await usersNamed(name), []);

      // A sign-up challenge finished on a device that is signed in.
      const signUpChallenge = device();
      const signUpOptions = await signUpChallenge.call(
        `/passkey/generate-register-options?context=${encodeURIComponent(name)}`,
      );
      for (const [k, v] of victim.cookies) {
        if (k.includes("session")) signUpChallenge.cookies.set(k, v);
      }
      const hijack = await signUpChallenge.call(
        "/passkey/verify-registration",
        {
          body: {
            response: new VirtualAuthenticator(ORIGIN).create(
              signUpOptions.json as never,
            ),
            createSession: true,
          },
        },
      );
      assert.equal(hijack.status, 401);
      assert.deepEqual(await usersNamed(name), []);

      // The victim's challenge, verified with the attacker's session.
      const victimOptions = await victim.call(
        "/passkey/generate-register-options",
      );
      const stolen = device();
      stolen.cookies.set(
        "better-auth.better-auth-passkey",
        victim.cookies.get("better-auth.better-auth-passkey") ?? "",
      );
      for (const [k, v] of attacker.cookies) {
        if (k.includes("session")) stolen.cookies.set(k, v);
      }
      const planted = await stolen.call("/passkey/verify-registration", {
        body: {
          response: new VirtualAuthenticator(ORIGIN).create(
            victimOptions.json as never,
          ),
        },
      });
      assert.equal(planted.status, 401);
      const victimKeys = await db
        .select()
        .from(passkey)
        .where(eq(passkey.userId, victimId));
      assert.equal(victimKeys.length, 1);

      // Removing another person's passkey finds nothing.
      const removed = await attacker.call("/passkey/remove", {
        body: { id: victimKeys[0]?.id },
      });
      assert.equal(removed.status, 404);
    });

    await t.test("adding a passkey needs a recent sign-in", async () => {
      const phone = device();
      const id = await signUp(
        phone,
        new VirtualAuthenticator(ORIGIN),
        `Stale ${randomInt(1e9)}`,
      );
      await db
        .update(session)
        .set({ createdAt: new Date(Date.now() - 2 * 24 * 3600 * 1000) })
        .where(eq(session.userId, id));
      const result = await phone.call("/passkey/generate-register-options");
      assert.equal(result.status, 403);
      assert.equal(result.json.code, "SESSION_EXPIRED");
    });

    await t.test("an email account may remove its only passkey", async () => {
      const phone = device();
      const signedUp = await phone.call("/sign-up/email", {
        body: {
          name: "Dev Person",
          email: `dev-${randomInt(1e9)}@example.test`,
          password: "correct horse battery",
        },
      });
      assert.equal(signedUp.status, 200);
      created.add((signedUp.json.user as { id: string }).id);
      const options = await phone.call("/passkey/generate-register-options");
      const added = await phone.call("/passkey/verify-registration", {
        body: {
          response: new VirtualAuthenticator(ORIGIN).create(
            options.json as never,
          ),
        },
      });
      assert.equal(added.status, 200, JSON.stringify(added.json));
      const removed = await phone.call("/passkey/remove", {
        body: { id: added.json.id },
      });
      assert.equal(removed.status, 200);
    });

    await t.test("deleting the account deletes its passkeys", async () => {
      const phone = device();
      const id = await signUp(
        phone,
        new VirtualAuthenticator(ORIGIN),
        `Leaving ${randomInt(1e9)}`,
      );
      const deleted = await phone.call("/delete-user", { body: {} });
      assert.equal(deleted.status, 200, JSON.stringify(deleted.json));
      assert.deepEqual(await db.select().from(user).where(eq(user.id, id)), []);
      assert.deepEqual(
        await db.select().from(passkey).where(eq(passkey.userId, id)),
        [],
      );
    });

    await t.test("sign-up is rate limited per IP", async () => {
      const limited = initAuth({
        baseUrl: ORIGIN,
        productionUrl: ORIGIN,
        secret: "passkey-test-secret-passkey-test-secret-0123",
        providers: {
          passkey: { rpID: "localhost", origins: [ORIGIN] },
          apple: null,
          discord: null,
          devPasswordLogin: false,
        },
        rateLimit: true,
      });
      const ip = randomIp();
      t.after(() => db.delete(rateLimit).where(like(rateLimit.key, `%${ip}%`)));
      const crowd = device(ip, limited.handler);
      const statuses: number[] = [];
      for (let i = 0; i < 31; i++) {
        statuses.push(
          (await crowd.call("/passkey/generate-register-options?context=Crowd"))
            .status,
        );
      }
      assert.deepEqual(statuses.slice(0, 30), Array<number>(30).fill(200));
      assert.equal(statuses[30], 429);
      const elsewhere = await device(randomIp(), limited.handler).call(
        "/passkey/generate-register-options?context=Elsewhere",
      );
      assert.equal(elsewhere.status, 200);
    });
  },
);

function randomIp() {
  return `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;
}
