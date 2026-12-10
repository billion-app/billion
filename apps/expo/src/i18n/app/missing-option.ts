/** The "Something missing? Tell Billion" row at the end of the debate's fixed lists. */
import type { Catalog } from "./types";

export const missingOptionStrings = {
  "debate.missing.row": {
    en: "Something missing? Tell Billion",
    es: "¿Falta algo? Díselo a Billion",
    zh: "少了什么？告诉 Billion",
  },
  "debate.missing.placeholder": {
    en: "What option should be here?",
    es: "¿Qué opción debería estar aquí?",
    zh: "这里应该有什么选项？",
  },
  "debate.missing.send": {
    en: "Send",
    es: "Enviar",
    zh: "发送",
  },
  "debate.missing.sending": {
    en: "Sending",
    es: "Enviando",
    zh: "发送中",
  },
  "debate.missing.retry": {
    en: "Try again",
    es: "Reintentar",
    zh: "重试",
  },
  "debate.missing.cancel": {
    en: "Cancel",
    es: "Cancelar",
    zh: "取消",
  },
  "debate.missing.thanks": {
    en: "Thanks. Billion will read this.",
    es: "Gracias. Billion lo leerá.",
    zh: "谢谢。Billion 会看的。",
  },
  "debate.missing.failed": {
    en: "That didn’t send. Try again.",
    es: "No se envió. Inténtalo de nuevo.",
    zh: "没有发出去。请重试。",
  },
  "debate.missing.offline": {
    en: "You’re offline. Try again when you’re back.",
    es: "No tienes conexión. Inténtalo cuando vuelvas.",
    zh: "你已离线。恢复连接后请重试。",
  },
} satisfies Catalog;
