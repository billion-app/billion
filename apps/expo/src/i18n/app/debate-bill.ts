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
    en: "Is this bill a good idea? No one has argued about it yet.",
    es: "¿Es buena idea este proyecto de ley? Nadie lo ha debatido todavía.",
    zh: "这项法案是个好主意吗？还没有人讨论过。",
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
} satisfies Catalog;
