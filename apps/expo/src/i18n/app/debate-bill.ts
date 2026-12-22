/** A bill's debate: the row in the bill reader that leads into it, and the wording where a bill takes a measure's place. */
import type { Catalog } from "./types";

export const debateBillStrings = {
  "debate.bill.entry.arguing": {
    en: "People are arguing about this",
    es: "La gente está debatiendo esto",
    zh: "大家正在讨论这项法案",
  },
  "debate.bill.entry.count": {
    en: { one: "{count} argument", other: "{count} arguments" },
    es: { one: "{count} argumento", other: "{count} argumentos" },
    zh: { one: "{count} 个论点", other: "{count} 个论点" },
  },
  "debate.bill.entry.empty": {
    en: "No reader has argued about it yet.",
    es: "Ningún lector lo ha debatido todavía.",
    zh: "还没有读者讨论过。",
  },
  "debate.bill.emptyBody": {
    en: "Be the first. Tap the pencil to say Yes or No, and why.",
    es: "Sé el primero. Toca el lápiz para decir Sí o No, y por qué.",
    zh: "来做第一个吧。点铅笔，说说你赞成还是反对，以及原因。",
  },
  "debate.bill.entry.join": {
    en: "Join the debate",
    es: "Únete al debate",
    zh: "加入辩论",
  },
  "debate.bill.entry.start": {
    en: "Start the debate",
    es: "Empieza el debate",
    zh: "发起辩论",
  },
  "debate.bill.question": {
    en: "Is this bill a good idea?",
    es: "¿Es buena idea este proyecto de ley?",
    zh: "这项法案是个好主意吗？",
  },
  "debate.bill.yesMeans": {
    en: " argues for this bill. ",
    es: " defiende este proyecto de ley. ",
    zh: " 表示支持这项法案，",
  },
  "debate.bill.read": {
    en: "Read what the bill does",
    es: "Lee qué hace el proyecto de ley",
    zh: "看看这项法案做什么",
  },
  "debate.side.yesBill": {
    en: "Argues for the bill",
    es: "A favor del proyecto de ley",
    zh: "支持这项法案",
  },
  "debate.side.noBill": {
    en: "Argues against the bill",
    es: "En contra del proyecto de ley",
    zh: "反对这项法案",
  },
  "debate.compose.side.yesBill": {
    en: "For the bill",
    es: "A favor",
    zh: "支持法案",
  },
  "debate.compose.side.noBill": {
    en: "Against it",
    es: "En contra",
    zh: "反对法案",
  },
  "debate.bill.tab": {
    en: "Debate",
    es: "Debate",
    zh: "辩论",
  },
  "debate.bill.tabIntro": {
    en: "Readers argue for or against this bill here. First, Billion sums up what each side says.",
    es: "Aquí los lectores argumentan a favor o en contra de este proyecto de ley. Primero, Billion resume lo que dice cada lado.",
    zh: "读者在这里支持或反对这项法案。先看看 Billion 对双方观点的概括。",
  },
  "debate.bill.readers": {
    en: "What readers say",
    es: "Lo que dicen los lectores",
    zh: "读者怎么说",
  },
  "debate.summary.title": {
    en: "Billion’s summary",
    es: "Resumen de Billion",
    zh: "Billion 的概括",
  },
  "debate.summary.note": {
    en: "What each side says, written by Billion from the sources below. It is not a reader’s argument, and nobody votes on it.",
    es: "Lo que dice cada lado, escrito por Billion a partir de las fuentes de abajo. No es el argumento de un lector y nadie vota sobre él.",
    zh: "由 Billion 根据下方来源写成，概括双方的说法。这不是读者的论点，也不参与投票。",
  },
  "debate.summary.noteUncited": {
    en: "What each side says, written by Billion from the bill’s text. It lists no sources yet. It is not a reader’s argument, and nobody votes on it.",
    es: "Lo que dice cada lado, escrito por Billion a partir del texto del proyecto de ley. Todavía no indica fuentes. No es el argumento de un lector y nadie vota sobre él.",
    zh: "由 Billion 根据法案原文写成，概括双方的说法。目前还没有列出来源。这不是读者的论点，也不参与投票。",
  },
  "debate.summary.more": {
    en: "Every point, with sources",
    es: "Todos los puntos, con fuentes",
    zh: "查看全部观点和来源",
  },
  "debate.summary.moreArticle": {
    en: "Read all of it",
    es: "Leer todo",
    zh: "阅读全文",
  },
  "debate.summary.less": {
    en: "Show less",
    es: "Mostrar menos",
    zh: "收起",
  },
  "debate.bill.open": {
    en: "Read every argument and add yours",
    es: "Lee todos los argumentos y añade el tuyo",
    zh: "查看全部论点并发表你的看法",
  },
  "debate.bill.openEmpty": {
    en: "Be the first to argue",
    es: "Sé el primero en argumentar",
    zh: "来第一个发表论点",
  },
} satisfies Catalog;
