/** Visual summaries on Home and Elections: rings, stage bars and the chart. */
import type { Catalog } from "./types";

export const homeVisualStrings = {
  "homeVisual.rings": {
    en: "How close to law?",
    es: "¿Qué tan cerca de ser ley?",
    zh: "离成为法律还有多远？",
  },
  "homeVisual.local": {
    en: "Today’s local news",
    es: "Noticias locales de hoy",
    zh: "今日本地要闻",
  },
  "homeVisual.chart": {
    en: "Where these bills are",
    es: "Dónde están estos proyectos",
    zh: "这些法案进展到哪一步",
  },
  "homeVisual.chartNote": {
    en: {
      one: "{count} bill on this screen",
      other: "{count} bills on this screen",
    },
    es: {
      one: "{count} proyecto en esta pantalla",
      other: "{count} proyectos en esta pantalla",
    },
    zh: "本页显示 {count} 项法案",
  },
  "homeVisual.bucket.early": {
    en: "Not past any step yet",
    es: "Aún sin pasar ningún paso",
    zh: "尚未通过任何步骤",
  },
  "homeVisual.bucket.committee": {
    en: "Passed committee",
    es: "Pasó la comisión",
    zh: "已通过委员会",
  },
  "homeVisual.bucket.oneChamber": {
    en: "Passed House or Senate",
    es: "Pasó la Cámara o el Senado",
    zh: "已通过众议院或参议院",
  },
  "homeVisual.bucket.both": {
    en: "Passed House and Senate",
    es: "Pasó la Cámara y el Senado",
    zh: "已通过众议院和参议院",
  },
  // The same two rows when the chart's bills come from an Assembly state, or
  // from both kinds of legislature.
  "homeVisual.bucket.oneChamber.assembly": {
    en: "Passed Assembly or Senate",
    es: "Pasó la Asamblea o el Senado",
    zh: "已通过众议会或参议院",
  },
  "homeVisual.bucket.both.assembly": {
    en: "Passed Assembly and Senate",
    es: "Pasó la Asamblea y el Senado",
    zh: "已通过众议会和参议院",
  },
  "homeVisual.bucket.oneChamber.mixed": {
    en: "Passed House, Assembly or Senate",
    es: "Pasó la Cámara, la Asamblea o el Senado",
    zh: "已通过众议院、众议会或参议院",
  },
  "homeVisual.bucket.both.mixed": {
    en: "Passed Senate and House or Assembly",
    es: "Pasó el Senado y la Cámara o la Asamblea",
    zh: "已通过参议院和众议院（或众议会）",
  },
  "homeVisual.bucket.decided": {
    en: "Signed or rejected",
    es: "Firmado o rechazado",
    zh: "已签署或被否决",
  },
  "homeVisual.stage.committee": {
    en: "Committee",
    es: "Comisión",
    zh: "委员会",
  },
  "homeVisual.stage.house": { en: "House", es: "Cámara", zh: "众议院" },
  "homeVisual.stage.assembly": {
    en: "Assembly",
    es: "Asamblea",
    zh: "众议会",
  },
  "homeVisual.stage.senate": { en: "Senate", es: "Senado", zh: "参议院" },
  "homeVisual.stage.president": {
    en: "President",
    es: "Presidente",
    zh: "总统",
  },
  "homeVisual.stage.governor": {
    en: "Governor",
    es: "Gobernador",
    zh: "州长",
  },
  "journey.introduced": {
    en: "Introduced",
    es: "Presentado",
    zh: "已提出",
  },
  "journey.cleared": {
    en: "Done",
    es: "Listo",
    zh: "已完成",
  },
  "journey.next": {
    en: "Next step",
    es: "Siguiente paso",
    zh: "下一步",
  },
  "journey.notYet": {
    en: "Not yet",
    es: "Aún no",
    zh: "尚未",
  },
  "journey.vetoed": {
    en: "Vetoed",
    es: "Vetado",
    zh: "已否决",
  },
  "journey.becomesLaw": {
    en: "Becomes law",
    es: "Se convierte en ley",
    zh: "成为法律",
  },
  "journey.isLaw": {
    en: "It is law",
    es: "Es ley",
    zh: "已是法律",
  },
  "journey.ofSteps": {
    en: "of {total} steps cleared",
    es: "de {total} pasos superados",
    zh: "/ {total} 步已完成",
  },
  "courtGlance.asked": {
    en: "The question",
    es: "La pregunta",
    zh: "争议问题",
  },
  "courtGlance.did": {
    en: "What the court did",
    es: "Qué hizo el tribunal",
    zh: "法院做了什么",
  },
  "courtGlance.who": {
    en: "Who feels it",
    es: "A quién afecta",
    zh: "谁受影响",
  },
  "courtGlance.open": { en: "Still open", es: "Sigue abierto", zh: "尚未解决" },
  "courtGlance.kind": {
    en: "What kind of action",
    es: "Qué tipo de actuación",
    zh: "这是哪类裁定",
  },
  "courtGlance.more": { en: "More", es: "Más", zh: "展开" },
  "courtGlance.less": { en: "Less", es: "Menos", zh: "收起" },
  "homeVisual.stepsCleared": {
    en: "{done} of {total} steps cleared",
    es: "{done} de {total} pasos superados",
    zh: "已完成 {done}/{total} 步",
  },
  "ring.open": {
    en: "Opens this bill’s steps",
    es: "Abre los pasos de este proyecto",
    zh: "查看此法案的各个步骤",
  },
  "ring.hint": {
    en: "Tap or pull a piece of the ring to see that step",
    es: "Toca o jala un pedazo del anillo para ver ese paso",
    zh: "点按或向外拉一段圆环，查看该步骤",
  },
  "ring.close": {
    en: "Close",
    es: "Cerrar",
    zh: "关闭",
  },
  "ring.read": {
    en: "Read the bill",
    es: "Leer el proyecto",
    zh: "阅读法案",
  },
  "ring.stepOf": {
    en: "Step {step} of {total}",
    es: "Paso {step} de {total}",
    zh: "第 {step} 步，共 {total} 步",
  },
  "ring.title.committee": {
    en: "Committee review",
    es: "Revisión en comisión",
    zh: "委员会审议",
  },
  "ring.title.house": {
    en: "House vote",
    es: "Voto en la Cámara",
    zh: "众议院表决",
  },
  "ring.title.assembly": {
    en: "Assembly vote",
    es: "Voto en la Asamblea",
    zh: "众议会表决",
  },
  "ring.title.senate": {
    en: "Senate vote",
    es: "Voto en el Senado",
    zh: "参议院表决",
  },
  "ring.title.president": {
    en: "The President decides",
    es: "Decide el presidente",
    zh: "总统决定",
  },
  "ring.title.governor": {
    en: "The governor decides",
    es: "Decide el gobernador",
    zh: "州长决定",
  },
  "ring.means.committee": {
    en: "A small group of lawmakers studies the bill and decides whether it goes further.",
    es: "Un grupo pequeño de legisladores estudia el proyecto y decide si sigue adelante.",
    zh: "少数议员研究法案，决定是否继续推进。",
  },
  "ring.means.house": {
    en: "One of the two groups of lawmakers debates the bill and votes. Some states call it the Assembly.",
    es: "Uno de los dos grupos de legisladores debate el proyecto y vota. Algunos estados lo llaman Asamblea.",
    zh: "两院之一对法案进行辩论和表决。部分州称之为 Assembly。",
  },
  "ring.means.assembly": {
    en: "The Assembly, one of the two groups of lawmakers, debates the bill and votes.",
    es: "La Asamblea, uno de los dos grupos de legisladores, debate el proyecto y vota.",
    zh: "众议会是两院之一，对法案进行辩论和表决。",
  },
  "ring.means.senate": {
    en: "The Senate, one of the two groups of lawmakers, debates the bill and votes.",
    es: "El Senado, uno de los dos grupos de legisladores, debate el proyecto y vota.",
    zh: "参议院是两院之一，对法案进行辩论和表决。",
  },
  "ring.means.president": {
    en: "The President signs the bill or vetoes (rejects) it.",
    es: "El presidente firma el proyecto o lo veta (lo rechaza).",
    zh: "总统签署或否决该法案。",
  },
  "ring.means.governor": {
    en: "The governor signs the bill or vetoes (rejects) it.",
    es: "El gobernador firma el proyecto o lo veta (lo rechaza).",
    zh: "州长签署或否决该法案。",
  },
  "ring.left": {
    en: {
      one: "{count} step left to become law",
      other: "{count} steps left to become law",
    },
    es: {
      one: "Falta {count} paso para ser ley",
      other: "Faltan {count} pasos para ser ley",
    },
    zh: "距成为法律还差 {count} 步",
  },
  "ring.vetoed": {
    en: "Vetoed, so it is not law",
    es: "Vetado: no es ley",
    zh: "已被否决，未成为法律",
  },
  "ring.stopped": {
    en: "It stopped before becoming law",
    es: "Se detuvo antes de ser ley",
    zh: "未成为法律即已终止",
  },
  "caughtUp.title": {
    en: "You’re all caught up",
    es: "Ya estás al día",
    zh: "已经看到最新内容",
  },
  "caughtUp.body": {
    en: "That’s the latest for now.",
    es: "Esto es lo último por ahora.",
    zh: "目前的最新消息就这些。",
  },
  "caughtUp.top": {
    en: "Back to top",
    es: "Volver arriba",
    zh: "回到顶部",
  },
  "caughtUp.older": {
    en: "Show older stories",
    es: "Ver noticias anteriores",
    zh: "查看更早的内容",
  },
  "progress.start": {
    en: "Just started",
    es: "Recién empieza",
    zh: "刚刚起步",
  },
  "progress.steps": {
    en: "{done} of {total} steps done",
    es: "{done} de {total} pasos listos",
    zh: "已完成 {done}/{total} 步",
  },
  "progress.vetoed": {
    en: "Vetoed (rejected)",
    es: "Vetado (rechazado)",
    zh: "已否决",
  },
  "progress.stopped": {
    en: "Stopped",
    es: "Detenido",
    zh: "已终止",
  },
} satisfies Catalog;
