import { randomInt } from "node:crypto";

type Handler = (request: Request) => Promise<Response>;

/** One device talking to Better Auth: its own cookies and IP, as the app keeps them. */
export function authDevice(origin: string, handler: Handler, ip = randomIp()) {
  const cookies = new Map<string, string>();
  const call = async (
    path: string,
    init: { method?: string; body?: unknown } = {},
  ) => {
    const headers = new Headers({ origin, "x-forwarded-for": ip });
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
      new Request(`${origin}/api/auth${path}`, {
        method: init.method ?? (init.body === undefined ? "GET" : "POST"),
        headers,
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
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
  return { call, cookies, ip };
}

export type AuthDevice = ReturnType<typeof authDevice>;

export function randomIp() {
  return `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;
}
