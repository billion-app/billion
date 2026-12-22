import type { Catalog } from "./types";

export const courtTimelineStrings = {
  "courtTimeline.introOngoing": {
    en: "This case is still going on. Here's what has happened so far.",
    es: "Este caso sigue en curso. Esto es lo que ha pasado hasta ahora.",
    zh: "这个案件还在审理中。以下是目前发生的事。",
  },
  "courtTimeline.introEnded": {
    en: "This case has ended. Here's what happened.",
    es: "Este caso terminó. Esto es lo que pasó.",
    zh: "这个案件已经结束。以下是发生的事。",
  },
  "courtTimeline.note": {
    en: "Each step is the court's public notice that something was filed. Billion has not read the documents.",
    es: "Cada paso es el aviso público del tribunal de que se presentó algo. Billion no ha leído los documentos.",
    zh: "每一步都是法院的公开通知，说明有文件被提交。Billion 没有读过这些文件。",
  },
  "courtTimeline.empty": {
    en: "The court has not posted a step we can show yet.",
    es: "El tribunal aún no ha publicado un paso que podamos mostrar.",
    zh: "法院还没有发布我们可以展示的步骤。",
  },
  "courtTimeline.showSmaller": {
    en: {
      one: "Show {count} smaller step",
      other: "Show {count} smaller steps",
    },
    es: {
      one: "Mostrar {count} paso menor",
      other: "Mostrar {count} pasos menores",
    },
    zh: {
      one: "显示 {count} 个次要步骤",
      other: "显示 {count} 个次要步骤",
    },
  },
  "courtTimeline.hideSmaller": {
    en: "Hide smaller steps",
    es: "Ocultar pasos menores",
    zh: "隐藏次要步骤",
  },
  "courtTimeline.courtsName": {
    en: "The court calls it: {name}",
    es: "El tribunal lo llama: {name}",
    zh: "法院的叫法：{name}",
  },
  "courtTimeline.openDocket": {
    en: "See the court's own record",
    es: "Ver el registro del propio tribunal",
    zh: "查看法院自己的记录",
  },
  "courtTimeline.openDocketNote": {
    en: "The court's site asks for a PACER account and may charge a small fee.",
    es: "El sitio del tribunal pide una cuenta de PACER y puede cobrar una tarifa pequeña.",
    zh: "法院的网站需要 PACER 账户，可能会收取少量费用。",
  },
  "courtParties.withOthers": {
    en: "{name} and others",
    es: "{name} y otros",
    zh: "{name}等",
  },
  "courtParties.suesOne": {
    en: "{first} is taking {second} to court.",
    es: "{first} lleva a {second} a los tribunales.",
    zh: "{first}把{second}告上了法院。",
  },
  "courtParties.suesMany": {
    en: "{first} are taking {second} to court.",
    es: "{first} llevan a {second} a los tribunales.",
    zh: "{first}把{second}告上了法院。",
  },
  "courtParties.appeal": {
    en: "{first} and {second} are on opposite sides of this appeal.",
    es: "{first} y {second} están en lados opuestos de esta apelación.",
    zh: "{first}和{second}在这场上诉中是对立的双方。",
  },
  "courtParties.criminal": {
    en: "The U.S. government charged {defendant} with a crime.",
    es: "El gobierno de EE. UU. acusó a {defendant} de un delito.",
    zh: "美国政府指控{defendant}犯罪。",
  },
  "courtParties.inRe": {
    en: "This case is about {subject}.",
    es: "Este caso trata de {subject}.",
    zh: "这个案件涉及{subject}。",
  },
  "courtPending.title": {
    en: "The plain-language summary is not ready yet.",
    es: "El resumen en lenguaje sencillo aún no está listo.",
    zh: "通俗易懂的摘要还没有准备好。",
  },
  "courtPending.body": {
    en: "Billion has not finished explaining this court record in plain words. The court's own text is still there to read.",
    es: "Billion aún no termina de explicar este registro judicial en palabras sencillas. El texto del tribunal sigue disponible para leer.",
    zh: "Billion 还没有用通俗的话讲完这份法院记录。你仍然可以阅读法院的原文。",
  },
  "courtPending.read": {
    en: "Read the original",
    es: "Leer el original",
    zh: "阅读原文",
  },
} satisfies Catalog;
