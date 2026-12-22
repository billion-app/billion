import type { Fallacy } from "@acme/validators";

import type { Catalog } from "./types";

export const debateFlagStrings = {
  "debate.fallacy.missing_the_point": {
    en: "Missing the point",
    es: "Fuera de lugar",
    zh: "偏离要点",
  },
  "debate.fallacy.hasty_generalization": {
    en: "Hasty generalization",
    es: "Generalización apresurada",
    zh: "以偏概全",
  },
  "debate.fallacy.ad_hominem": {
    en: "Ad hominem",
    es: "Ad hominem",
    zh: "人身攻击",
  },
  "debate.fallacy.appeal_to_motive": {
    en: "Appeal to motive",
    es: "Apelación al motivo",
    zh: "诉诸动机",
  },
  "debate.fallacy.strawman": {
    en: "Strawman",
    es: "Hombre de paja",
    zh: "稻草人谬误",
  },
  "debate.fallacy.whataboutism": {
    en: "Whataboutism",
    es: "Y tú más",
    zh: "比烂",
  },
  "debate.fallacy.appeal_to_popularity": {
    en: "Appeal to popularity",
    es: "Apelación a la mayoría",
    zh: "诉诸群众",
  },
  "debate.fallacy.leap_in_logic": {
    en: "Leap in logic",
    es: "Salto lógico",
    zh: "逻辑跳跃",
  },
  "debate.fallacy.loaded_language": {
    en: "Loaded language",
    es: "Lenguaje cargado",
    zh: "情绪化用语",
  },
  "debate.fallacy.appeal_to_ridicule": {
    en: "Appeal to ridicule",
    es: "Apelación al ridículo",
    zh: "诉诸嘲笑",
  },

  "debate.flag.answer": {
    en: "Answer",
    es: "Responder",
    zh: "回应",
  },
  "debate.flag.answerA11y": {
    en: "Answer the {name} flag",
    es: "Responder a la marca de {name}",
    zh: "回应“{name}”标记",
  },
  "debate.flag.answeredCount": {
    en: {
      one: "{count} answered · Review",
      other: "{count} answered · Review",
    },
    es: {
      one: "{count} respondida · Revisar",
      other: "{count} respondidas · Revisar",
    },
    zh: { one: "已回应 {count} 条 · 查看", other: "已回应 {count} 条 · 查看" },
  },
  "debate.flag.nOfM": {
    en: "{n} of {total}",
    es: "{n} de {total}",
    zh: "第 {n} 条，共 {total} 条",
  },
  "debate.flag.placeholder": {
    en: "Why is this fine? Readers will see it.",
    es: "¿Por qué está bien? Los lectores lo verán.",
    zh: "为什么这样没问题？读者会看到。",
  },
  "debate.flag.fieldA11y": {
    en: "Your answer to the {name} flag. Readers will see it.",
    es: "Tu respuesta a la marca de {name}. Los lectores la verán.",
    zh: "你对“{name}”标记的回应，读者会看到。",
  },
  "debate.flag.tooShort": {
    en: "Say a little more so readers can follow.",
    es: "Explica un poco más para que los lectores te entiendan.",
    zh: "再多说几句，让读者看得懂。",
  },
  "debate.flag.edit": {
    en: "Edit these words",
    es: "Editar estas palabras",
    zh: "修改这几个字",
  },
  "debate.flag.next": {
    en: "Next problem ›",
    es: "Siguiente problema ›",
    zh: "下一个问题 ›",
  },
  "debate.flag.done": {
    en: "Done",
    es: "Listo",
    zh: "完成",
  },
  "debate.flag.cancel": {
    en: "Cancel",
    es: "Cancelar",
    zh: "取消",
  },
  "debate.flag.cancelA11y": {
    en: "Drops this answer and goes back to the list of problems",
    es: "Descarta esta respuesta y vuelve a la lista de problemas",
    zh: "放弃这条回应，回到问题列表",
  },
  "debate.flag.left": {
    en: { one: "{count} left", other: "{count} left" },
    es: { one: "falta {count}", other: "faltan {count}" },
    zh: { one: "还剩 {count} 个", other: "还剩 {count} 个" },
  },
  "debate.flag.postLeftA11y": {
    en: {
      one: "Post. {count} problem left to fix or answer",
      other: "Post. {count} problems left to fix or answer",
    },
    es: {
      one: "Publicar. Falta {count} problema por corregir o responder",
      other: "Publicar. Faltan {count} problemas por corregir o responder",
    },
    zh: {
      one: "发布。还有 {count} 个问题需要修改或回应",
      other: "发布。还有 {count} 个问题需要修改或回应",
    },
  },
  "debate.flag.postLeftHint": {
    en: "Opens the first problem",
    es: "Abre el primer problema",
    zh: "打开第一个问题",
  },
  "debate.flag.fold": {
    en: {
      one: "Billion flagged {count} · {name} answered",
      other: "Billion flagged {count} · {name} answered",
    },
    es: {
      one: "Billion marcó {count} · {name} respondió",
      other: "Billion marcó {count} · {name} respondió",
    },
    zh: {
      one: "Billion 标记了 {count} 处 · {name} 已回应",
      other: "Billion 标记了 {count} 处 · {name} 已回应",
    },
  },
  "debate.flag.foldYou": {
    en: {
      one: "Billion flagged {count} · You answered",
      other: "Billion flagged {count} · You answered",
    },
    es: {
      one: "Billion marcó {count} · Respondiste",
      other: "Billion marcó {count} · Respondiste",
    },
    zh: {
      one: "Billion 标记了 {count} 处 · 你已回应",
      other: "Billion 标记了 {count} 处 · 你已回应",
    },
  },
  "debate.flag.said": {
    en: "{name}:",
    es: "{name}:",
    zh: "{name}：",
  },
  "debate.problem.flagged": {
    en: "Billion found a problem. Edit those words, or answer it.",
    es: "Billion encontró un problema. Edita esas palabras o respóndelo.",
    zh: "Billion 发现了问题。请修改那几个字，或回应它。",
  },
  "debate.problem.checkCap": {
    en: "Billion can’t check any more new posts from you this hour. Try again later.",
    es: "Billion no puede revisar más publicaciones nuevas tuyas esta hora. Inténtalo más tarde.",
    zh: "这一小时内 Billion 无法再检查你的新发言，请稍后再试。",
  },
  "debate.compose.betterStep": {
    en: "This seems to answer step {n}.",
    es: "Esto parece responder al paso {n}.",
    zh: "这似乎是在回应第 {n} 步。",
  },
  "debate.request.respond": {
    en: "Respond",
    es: "Responder",
    zh: "回应",
  },
} as const satisfies Catalog;

export const FALLACY_NAME: Record<
  Fallacy,
  `debate.fallacy.${Fallacy}` & keyof typeof debateFlagStrings
> = {
  missing_the_point: "debate.fallacy.missing_the_point",
  hasty_generalization: "debate.fallacy.hasty_generalization",
  ad_hominem: "debate.fallacy.ad_hominem",
  appeal_to_motive: "debate.fallacy.appeal_to_motive",
  strawman: "debate.fallacy.strawman",
  whataboutism: "debate.fallacy.whataboutism",
  appeal_to_popularity: "debate.fallacy.appeal_to_popularity",
  leap_in_logic: "debate.fallacy.leap_in_logic",
  loaded_language: "debate.fallacy.loaded_language",
  appeal_to_ridicule: "debate.fallacy.appeal_to_ridicule",
};
