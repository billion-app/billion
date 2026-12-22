import type { Catalog } from "./types";

export const courtTimelineStrings = {
  "courtTimeline.intro": {
    en: "This case is still going on. Here's what has happened so far.",
    es: "Este caso sigue en curso. Esto es lo que ha pasado hasta ahora.",
    zh: "这个案件还在审理中。以下是目前发生的事。",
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
  "courtTimeline.openFiling": {
    en: "Open this filing",
    es: "Abrir este documento",
    zh: "打开这份文件",
  },
  "courtTimeline.openDocket": {
    en: "Open the court's docket",
    es: "Abrir el expediente del tribunal",
    zh: "打开法院的案卷",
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
