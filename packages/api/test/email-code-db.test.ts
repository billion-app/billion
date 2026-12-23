import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import test from "node:test";

import type { CodeMessage } from "@acme/auth/code-mail";
import { eq, inArray, like } from "@acme/db";
import { rateLimit, session, user, verification } from "@acme/db/schema";

import type { AuthDevice } from "./auth-device";
import { authDevice, randomIp } from "./auth-device";
import { VirtualAuthenticator } from "./virtual-authenticator";

const ORIGIN = "http://localhost:3000";

void test(
  "email codes add a recovery email and bring a person back in",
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
    const { emailCodeLimitKey } = await import("@acme/auth/email-code");

    /** Nothing leaves the machine: the test reads codes from here. */
    const outbox: CodeMessage[] = [];
    const providers = {
      passkey: { rpID: "localhost", origins: [ORIGIN] },
      apple: null,
      emailCode: (message: CodeMessage) => {
        outbox.push(message);
        return Promise.resolve();
      },
      devPasswordLogin: false,
    };
    const auth = initAuth({
      baseUrl: ORIGIN,
      productionUrl: ORIGIN,
      secret: "email-code-test-secret-email-code-test-secret",
      providers,
    });

    const created = new Set<string>();
    const emails = new Set<string>();
    t.after(async () => {
      if (created.size > 0) {
        await db.delete(user).where(inArray(user.id, [...created]));
      }
      for (const email of emails) {
        await db
          .delete(rateLimit)
          .where(eq(rateLimit.key, emailCodeLimitKey(email)));
        await db
          .delete(verification)
          .where(like(verification.identifier, `%${email}`));
      }
    });

    const device = (ip = randomIp(), handler = auth.handler) =>
      authDevice(ORIGIN, handler, ip);
    const newEmail = () => {
      const email = `person-${randomInt(1e9)}@example.test`;
      emails.add(email);
      return email;
    };
    const codeFor = (email: string) => {
      const message = outbox.filter((sent) => sent.to === email).at(-1);
      assert.ok(message, `a code went to ${email}`);
      return message.code;
    };
    const sent = (email: string) =>
      outbox.filter((message) => message.to === email).length;
    const wrong = (code: string) =>
      String((Number(code) + 1) % 1_000_000).padStart(6, "0");

    const signUp = async (phone: AuthDevice) => {
      const name = `Recovering ${randomInt(1e9)}`;
      const key = new VirtualAuthenticator(ORIGIN);
      const options = await phone.call(
        `/passkey/generate-register-options?context=${encodeURIComponent(name)}`,
      );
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
      const passkeyId = (await phone.call("/passkey/list-user-passkeys"))
        .json as unknown as { id: string }[];
      return { id, key, passkeyId: passkeyId[0]?.id ?? "" };
    };

    const addEmail = async (phone: AuthDevice, email: string) => {
      const requested = await phone.call("/email-otp/request-email-change", {
        body: { newEmail: email },
      });
      assert.equal(requested.status, 200, JSON.stringify(requested.json));
      return phone.call("/email-otp/change-email", {
        body: { newEmail: email, otp: codeFor(email) },
      });
    };

    const askForCode = (phone: AuthDevice, email: string) =>
      phone.call("/email-otp/send-verification-otp", {
        body: { email, type: "sign-in" },
      });

    const owner = async (id: string) => {
      const [row] = await db
        .select({ email: user.email, verified: user.emailVerified })
        .from(user)
        .where(eq(user.id, id));
      return row;
    };

    await t.test(
      "a new passkey account adds an email with a code",
      async () => {
        const phone = device();
        const { id } = await signUp(phone);
        const email = newEmail();
        const requested = await phone.call("/email-otp/request-email-change", {
          body: { newEmail: email },
        });
        assert.equal(requested.status, 200);
        const message = outbox.at(-1);
        assert.equal(message?.to, email);
        assert.equal(message.purpose, "add-email");
        assert.match(message.code, /^\d{6}$/);

        const rejected = await phone.call("/email-otp/change-email", {
          body: { newEmail: email, otp: wrong(message.code) },
        });
        assert.equal(rejected.status, 400);
        assert.match((await owner(id))?.email ?? "", /@passkey\.invalid$/);

        const accepted = await phone.call("/email-otp/change-email", {
          body: { newEmail: email, otp: message.code },
        });
        assert.equal(accepted.status, 200, JSON.stringify(accepted.json));
        assert.deepEqual(await owner(id), { email, verified: true });
      },
    );

    await t.test(
      "a lost passkey: the email code signs in, then a new passkey goes on",
      async () => {
        const oldPhone = device();
        const { id } = await signUp(oldPhone);
        const email = newEmail();
        assert.equal((await addEmail(oldPhone, email)).status, 200);

        const newPhone = device();
        const asked = await askForCode(newPhone, email);
        assert.deepEqual(
          { status: asked.status, json: asked.json },
          { status: 200, json: { success: true } },
        );
        const message = outbox.at(-1);
        assert.equal(message?.purpose, "sign-in");
        const signedIn = await newPhone.call("/sign-in/email-otp", {
          body: { email, otp: codeFor(email) },
        });
        assert.equal(signedIn.status, 200, JSON.stringify(signedIn.json));
        assert.equal((signedIn.json.user as { id: string }).id, id);

        const used = await newPhone.call("/sign-in/email-otp", {
          body: { email, otp: codeFor(email) },
        });
        assert.equal(used.status, 400, "a code works once");

        const options = await newPhone.call(
          "/passkey/generate-register-options",
        );
        assert.equal(options.status, 200);
        const added = await newPhone.call("/passkey/verify-registration", {
          body: {
            response: new VirtualAuthenticator(ORIGIN).create(
              options.json as never,
            ),
            name: "New iPhone",
          },
        });
        assert.equal(added.status, 200, JSON.stringify(added.json));
        const passkeys = (await newPhone.call("/passkey/list-user-passkeys"))
          .json as unknown as unknown[];
        assert.equal(passkeys.length, 2);
      },
    );

    await t.test("nobody learns whether an email has an account", async () => {
      const phone = device();
      await signUp(phone);
      const known = newEmail();
      await addEmail(phone, known);
      const unknown = newEmail();

      const stranger = device();
      const forKnown = await askForCode(stranger, known);
      const forUnknown = await askForCode(stranger, unknown);
      assert.deepEqual(
        { status: forUnknown.status, json: forUnknown.json },
        { status: forKnown.status, json: forKnown.json },
      );
      assert.equal(sent(unknown), 0, "no email to an address with no account");

      const answers = async (email: string) => {
        const codes = [];
        for (let i = 0; i < 5; i++) {
          const result = await stranger.call("/sign-in/email-otp", {
            body: { email, otp: "000000" },
          });
          codes.push(`${result.status} ${String(result.json.code)}`);
        }
        return codes;
      };
      const knownAnswers = await answers(known);
      assert.deepEqual(knownAnswers, await answers(unknown));
      assert.deepEqual(knownAnswers, Array(5).fill("400 INVALID_OTP"));
    });

    await t.test(
      "after three wrong tries even the right code is refused",
      async () => {
        const phone = device();
        await signUp(phone);
        const email = newEmail();
        await addEmail(phone, email);
        const stranger = device();
        await askForCode(stranger, email);
        const code = codeFor(email);
        for (let i = 0; i < 3; i++) {
          await stranger.call("/sign-in/email-otp", {
            body: { email, otp: wrong(code) },
          });
        }
        const late = await stranger.call("/sign-in/email-otp", {
          body: { email, otp: code },
        });
        assert.equal(late.status, 400);
        assert.equal(late.json.code, "INVALID_OTP");
      },
    );

    await t.test("a code stops working after ten minutes", async () => {
      const phone = device();
      await signUp(phone);
      const email = newEmail();
      await addEmail(phone, email);
      await askForCode(phone, email);
      const [row] = await db
        .select({ expiresAt: verification.expiresAt })
        .from(verification)
        .where(eq(verification.identifier, `sign-in-otp-${email}`));
      assert.ok(row);
      const minutes = (row.expiresAt.getTime() - Date.now()) / 60_000;
      assert.ok(minutes > 9 && minutes <= 10, `expires in ${minutes} minutes`);

      await db
        .update(verification)
        .set({ expiresAt: new Date(Date.now() - 1000) })
        .where(eq(verification.identifier, `sign-in-otp-${email}`));
      const expired = await device().call("/sign-in/email-otp", {
        body: { email, otp: codeFor(email) },
      });
      assert.equal(expired.status, 400);
      assert.equal(expired.json.code, "INVALID_OTP");
    });

    await t.test(
      "an email already on another account gets no code",
      async () => {
        const first = device();
        await signUp(first);
        const email = newEmail();
        await addEmail(first, email);
        const before = sent(email);

        const second = device();
        const { id } = await signUp(second);
        const requested = await second.call("/email-otp/request-email-change", {
          body: { newEmail: email },
        });
        assert.equal(requested.status, 200);
        assert.equal(sent(email), before);
        assert.match((await owner(id))?.email ?? "", /@passkey\.invalid$/);
      },
    );

    await t.test("adding an email needs a recent sign-in", async () => {
      const phone = device();
      const { id } = await signUp(phone);
      await db
        .update(session)
        .set({ createdAt: new Date(Date.now() - 2 * 24 * 3600 * 1000) })
        .where(eq(session.userId, id));
      const result = await phone.call("/email-otp/request-email-change", {
        body: { newEmail: newEmail() },
      });
      assert.equal(result.status, 403);
      assert.equal(result.json.code, "SESSION_EXPIRED");
    });

    await t.test(
      "codes to one email are capped, whether or not it has an account",
      async () => {
        for (const email of [newEmail(), newEmail()]) {
          const statuses = [];
          for (let i = 0; i < 6; i++) {
            statuses.push((await askForCode(device(), email)).status);
          }
          assert.deepEqual(statuses, [200, 200, 200, 200, 200, 429]);
        }
        const phone = device();
        await signUp(phone);
        const email = newEmail();
        for (let i = 0; i < 5; i++) await askForCode(device(), email);
        const adding = await phone.call("/email-otp/request-email-change", {
          body: { newEmail: email },
        });
        assert.equal(adding.status, 429, "adding an email counts too");
        assert.equal(adding.json.code, "TOO_MANY_CODES");
      },
    );

    await t.test("codes from one IP are capped", async () => {
      const limited = initAuth({
        baseUrl: ORIGIN,
        productionUrl: ORIGIN,
        secret: "email-code-test-secret-email-code-test-secret",
        providers,
        rateLimit: true,
      });
      const ip = randomIp();
      t.after(() => db.delete(rateLimit).where(like(rateLimit.key, `%${ip}%`)));
      const crowd = device(ip, limited.handler);
      const statuses = [];
      for (let i = 0; i < 11; i++) {
        statuses.push((await askForCode(crowd, newEmail())).status);
      }
      assert.deepEqual(statuses, [...Array<number>(10).fill(200), 429]);
      const elsewhere = await askForCode(
        device(randomIp(), limited.handler),
        newEmail(),
      );
      assert.equal(elsewhere.status, 200);
    });

    await t.test(
      "a passkey account's placeholder address gets no mail",
      async () => {
        const phone = device();
        const { id } = await signUp(phone);
        const placeholder = (await owner(id))?.email ?? "";
        emails.add(placeholder);
        const before = outbox.length;
        const asked = await askForCode(device(), placeholder);
        assert.equal(asked.status, 200);
        assert.equal(outbox.length, before);
      },
    );

    await t.test("other code types are refused", async () => {
      const result = await device().call("/email-otp/send-verification-otp", {
        body: { email: newEmail(), type: "forget-password" },
      });
      assert.equal(result.status, 400);
      const reset = await device().call("/email-otp/reset-password", {
        body: { email: newEmail(), otp: "000000", password: "x".repeat(12) },
      });
      assert.equal(reset.status, 404);
    });

    await t.test(
      "a verified email counts as a way in, so the only passkey can go",
      async () => {
        const phone = device();
        const { passkeyId } = await signUp(phone);
        const alone = await phone.call("/passkey/remove", {
          body: { id: passkeyId },
        });
        assert.equal(alone.status, 400, "the only way in stays");
        await addEmail(phone, newEmail());
        const removed = await phone.call("/passkey/remove", {
          body: { id: passkeyId },
        });
        assert.equal(removed.status, 200, JSON.stringify(removed.json));
      },
    );
  },
);
