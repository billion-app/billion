/** Billion's fallacy flags: the names, the composer's flag and reason, and the folded flag under a post. */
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

  "debate.flag.never": {
    en: "Billion checks reasoning, never sides.",
    es: "Billion revisa el razonamiento, nunca el bando.",
    zh: "Billion 只检查推理，从不站队。",
  },
  "debate.flag.checking": {
    en: "Checking your edit…",
    es: "Revisando tu cambio…",
    zh: "正在检查你的修改…",
  },
  "debate.flag.edit": {
    en: "Edit my words",
    es: "Editar mis palabras",
    zh: "修改我的话",
  },
  "debate.flag.answer": {
    en: "Say why it’s wrong",
    es: "Decir por qué está mal",
    zh: "说明为什么不对",
  },
  "debate.flag.reasonLabel": {
    en: "Why is Billion’s flag wrong?",
    es: "¿Por qué se equivoca la marca de Billion?",
    zh: "为什么 Billion 的标记不对？",
  },
  "debate.flag.reasonPlaceholder": {
    en: "One sentence is enough",
    es: "Basta con una frase",
    zh: "一句话就够了",
  },
  "debate.flag.reasonHint": {
    en: "Readers will see Billion’s flag and your answer, folded under your post.",
    es: "Los lectores verán la marca de Billion y tu respuesta, plegadas bajo tu publicación.",
    zh: "读者会在你的发言下看到 Billion 的标记和你的回答，默认折叠。",
  },
  "debate.flag.composeA11y": {
    en: "Billion flagged this: {name}. {line}",
    es: "Billion marcó esto: {name}. {line}",
    zh: "Billion 标记了这条：{name}。{line}",
  },
  "debate.flag.row": {
    en: "Billion flagged: {name}",
    es: "Billion marcó: {name}",
    zh: "Billion 标记：{name}",
  },
  "debate.flag.answerBy": {
    en: "{name} answered",
    es: "{name} respondió",
    zh: "{name} 的回答",
  },
  "debate.flag.youAnswered": {
    en: "You answered",
    es: "Respondiste",
    zh: "你的回答",
  },
  "debate.flag.showA11y": {
    en: "Show Billion’s flag and the answer",
    es: "Mostrar la marca de Billion y la respuesta",
    zh: "显示 Billion 的标记和回答",
  },
  "debate.flag.hideA11y": {
    en: "Hide Billion’s flag and the answer",
    es: "Ocultar la marca de Billion y la respuesta",
    zh: "隐藏 Billion 的标记和回答",
  },
  "debate.problem.flagged": {
    en: "Billion flagged this. Edit it, or say why the flag is wrong.",
    es: "Billion marcó esto. Edítalo o di por qué la marca está mal.",
    zh: "Billion 标记了这条。请修改，或说明为什么标记不对。",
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
