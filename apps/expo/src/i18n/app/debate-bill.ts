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
    en: "Readers argue for or against this bill here. Billion starts each side with what the bill’s supporters and opponents say.",
    es: "Aquí los lectores argumentan a favor o en contra de este proyecto de ley. Billion abre cada lado con lo que dicen quienes lo apoyan y quienes se oponen.",
    zh: "读者在这里支持或反对这项法案。Billion 先为每一方写下支持者和反对者的说法。",
  },
  "debate.bill.readers": {
    en: "What readers say",
    es: "Lo que dicen los lectores",
    zh: "读者怎么说",
  },
  "debate.billion.byline": {
    en: "Written by Billion from sources",
    es: "Escrito por Billion a partir de fuentes",
    zh: "由 Billion 根据来源写成",
  },
  "debate.billion.bylineUncited": {
    en: "Written by Billion. No sources listed yet.",
    es: "Escrito por Billion. Aún no indica fuentes.",
    zh: "由 Billion 写成，尚未列出来源。",
  },
  "debate.billion.example": {
    en: "For example:",
    es: "Por ejemplo:",
    zh: "例如：",
  },
  "debate.billion.more": {
    en: {
      one: "{count} more point, examples and sources",
      other: "{count} more points, examples and sources",
    },
    es: {
      one: "{count} punto más, ejemplos y fuentes",
      other: "{count} puntos más, ejemplos y fuentes",
    },
    zh: {
      one: "还有 {count} 点、例子和来源",
      other: "还有 {count} 点、例子和来源",
    },
  },
  "debate.billion.moreOne": {
    en: "Example and sources",
    es: "Ejemplo y fuentes",
    zh: "例子和来源",
  },
  "debate.billion.less": {
    en: "Show less",
    es: "Mostrar menos",
    zh: "收起",
  },
  "debate.billion.caseFor": {
    en: "The case for it",
    es: "Argumentos a favor",
    zh: "支持的理由",
  },
  "debate.billion.caseAgainst": {
    en: "The case against it",
    es: "Argumentos en contra",
    zh: "反对的理由",
  },
  "debate.billion.sources": {
    en: "Sources",
    es: "Fuentes",
    zh: "来源",
  },
  "debate.billion.argueBack": {
    en: "Make your own point",
    es: "Da tu propio argumento",
    zh: "发表你的论点",
  },
  "debate.billion.argueBackHint": {
    en: "Posts your own argument in this debate, not a reply to Billion.",
    es: "Publica tu propio argumento en este debate, no una respuesta a Billion.",
    zh: "在这场辩论里发表你自己的论点，而不是回复 Billion。",
  },
  "debate.billion.a11yOpen": {
    en: "Shows every point and its sources.",
    es: "Muestra todos los puntos y sus fuentes.",
    zh: "显示全部观点和来源。",
  },
  "debate.billion.a11yClose": {
    en: "Shows only the first point.",
    es: "Muestra solo el primer punto.",
    zh: "只显示第一个观点。",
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
