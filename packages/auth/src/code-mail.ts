/**
 * Delivers six-digit email codes. Production sends through Resend; a local
 * dev server prints them; tests pass their own sender and read the code.
 */

export interface CodeMessage {
  to: string;
  code: string;
  /** Signing in with this email, or proving it before adding it to an account. */
  purpose: "sign-in" | "add-email";
  /** The request's Accept-Language header, when it sent one. */
  language: string | null;
}

export type SendCode = (message: CodeMessage) => Promise<void>;

const RESEND_EMAILS_URL = "https://api.resend.com/emails";

type Language = "en" | "es" | "zh";

const copy: Record<
  Language,
  {
    subject: (code: string) => string;
    lead: Record<CodeMessage["purpose"], string>;
    expiry: string;
    ignore: string;
  }
> = {
  en: {
    subject: (code) => `${code} is your Billion code`,
    lead: {
      "sign-in": "Enter this code in Billion to sign in:",
      "add-email":
        "Enter this code in Billion to add this email to your account:",
    },
    expiry: "It works for 10 minutes.",
    ignore: "If you didn't ask for it, you can ignore this email.",
  },
  es: {
    subject: (code) => `${code} es tu código de Billion`,
    lead: {
      "sign-in": "Escribe este código en Billion para iniciar sesión:",
      "add-email":
        "Escribe este código en Billion para añadir este correo a tu cuenta:",
    },
    expiry: "Sirve durante 10 minutos.",
    ignore: "Si no lo pediste, puedes ignorar este correo.",
  },
  zh: {
    subject: (code) => `${code} 是你的 Billion 验证码`,
    lead: {
      "sign-in": "在 Billion 中输入此验证码即可登录：",
      "add-email": "在 Billion 中输入此验证码，把这个邮箱添加到你的账户：",
    },
    expiry: "验证码 10 分钟内有效。",
    ignore: "如果这不是你本人的请求，可以忽略这封邮件。",
  },
};

function pickLanguage(header: string | null): Language {
  const first = header?.split(",")[0]?.trim().toLowerCase() ?? "";
  if (first.startsWith("es")) return "es";
  if (first.startsWith("zh")) return "zh";
  return "en";
}

export function codeEmail(message: CodeMessage) {
  const words = copy[pickLanguage(message.language)];
  const lines = [
    words.lead[message.purpose],
    "",
    message.code,
    "",
    words.expiry,
    words.ignore,
  ];
  return {
    subject: words.subject(message.code),
    text: lines.join("\n"),
    html: `<p>${words.lead[message.purpose]}</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${message.code}</p><p>${words.expiry}</p><p style="color:#666">${words.ignore}</p>`,
  };
}

export function resendCodeSender(config: {
  apiKey: string;
  from: string;
}): SendCode {
  return async (message) => {
    const email = codeEmail(message);
    const response = await fetch(RESEND_EMAILS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.from,
        to: [message.to],
        subject: email.subject,
        text: email.text,
        html: email.html,
      }),
    });
    if (!response.ok) {
      throw new Error(`Resend refused the code email: ${response.status}`);
    }
  };
}

// eslint-disable-next-line @typescript-eslint/require-await
export const consoleCodeSender: SendCode = async (message) => {
  console.info(
    `[dev] Billion ${message.purpose} code for ${message.to}: ${message.code}`,
  );
};
