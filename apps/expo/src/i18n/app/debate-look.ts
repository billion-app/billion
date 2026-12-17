/** The debate in Nacho's look: the bar's tabs, rows, the reply sheet, thumbs, the clash prompt, the map and pictures. */
import type { Catalog } from "./types";

export const debateLookStrings = {
  "debate.tab.all": { en: "All", es: "Todo", zh: "全部" },
  "debate.tab.yes": { en: "Yes", es: "Sí", zh: "赞成" },
  "debate.tab.no": { en: "No", es: "No", zh: "反对" },
  "debate.question.yesMeans": {
    en: " argues for Prop {number}. ",
    es: " defiende la Prop {number}. ",
    zh: " 表示支持第 {number} 号提案，",
  },
  "debate.question.noMeans": {
    en: " argues against it.",
    es: " está en contra.",
    zh: " 表示反对。",
  },
  "debate.question.emptySide": {
    en: "No arguments on this side yet.",
    es: "Todavía no hay argumentos de este lado.",
    zh: "这一方还没有论点。",
  },
  "debate.posts": {
    en: { one: "{count} post", other: "{count} posts" },
    es: { one: "{count} publicación", other: "{count} publicaciones" },
    zh: { one: "{count} 条发言", other: "{count} 条发言" },
  },
  "debate.cancel": { en: "Cancel", es: "Cancelar", zh: "取消" },
  "debate.reply": { en: "Reply", es: "Responder", zh: "回应" },
  "debate.unanswered": {
    en: {
      one: "{count} challenge unanswered",
      other: "{count} challenges unanswered",
    },
    es: {
      one: "{count} objeción sin responder",
      other: "{count} objeciones sin responder",
    },
    zh: { one: "{count} 条质疑未回应", other: "{count} 条质疑未回应" },
  },
  "debate.proofAsked": {
    en: "Proof asked",
    es: "Piden pruebas",
    zh: "有人要证据",
  },
  "debate.onQuote": {
    en: "on “{quote}”",
    es: "sobre «{quote}»",
    zh: "针对“{quote}”",
  },
  "debate.onStepQuote": {
    en: "on step {n}: “{quote}”",
    es: "sobre el paso {n}: «{quote}»",
    zh: "针对第 {n} 步：“{quote}”",
  },
  "debate.conceded.short": {
    en: "Conceded to {name}’s {kind}",
    es: "Concedió la {kind} de {name}",
    zh: "已向 {name} 的{kind}认输",
  },

  "debate.replySheet.to": {
    en: "Reply to {name}",
    es: "Responder a {name}",
    zh: "回应 {name}",
  },
  "debate.replySheet.backUp": {
    en: "Back this up",
    es: "Respaldar esto",
    zh: "支持这一点",
  },
  "debate.replySheet.backUpHint": {
    en: "Add a reason or proof that backs it up",
    es: "Agrega una razón o prueba que lo respalde",
    zh: "补充支持它的理由或证据",
  },
  "debate.replySheet.condition": {
    en: "Add a condition",
    es: "Agregar una condición",
    zh: "加一个条件",
  },
  "debate.replySheet.conditionHint": {
    en: "Say when this holds",
    es: "Di cuándo se cumple",
    zh: "说明它在什么情况下成立",
  },
  "debate.replySheet.challenge": {
    en: "Challenge this",
    es: "Cuestionar esto",
    zh: "质疑这一点",
  },
  "debate.replySheet.challengeHint": {
    en: "Say what is wrong with it",
    es: "Di qué tiene de malo",
    zh: "说出它哪里不对",
  },
  "debate.replySheet.askProof": {
    en: "Ask for proof",
    es: "Pedir pruebas",
    zh: "要求证据",
  },
  "debate.replySheet.askProofHint": {
    en: "Ask them to show where it says so",
    es: "Pide que muestren dónde lo dice",
    zh: "请对方指出出处",
  },
  "debate.field.challenge": {
    en: "Challenge this…",
    es: "Cuestiona esto…",
    zh: "质疑这一点…",
  },
  "debate.field.challenge.a11y": {
    en: "Reply to {name}",
    es: "Responder a {name}",
    zh: "回应 {name}",
  },
  "debate.field.backUp": {
    en: "Back it up…",
    es: "Respáldalo…",
    zh: "补上依据…",
  },
  "debate.field.backUp.a11y": {
    en: "Add proof for the oldest request waiting on you",
    es: "Agrega pruebas para la solicitud más antigua que te espera",
    zh: "为最早等你回应的请求补上证据",
  },

  "debate.position.agree": { en: "Agree", es: "De acuerdo", zh: "赞同" },
  "debate.position.youAgree": {
    en: "You agree",
    es: "Estás de acuerdo",
    zh: "你赞同",
  },
  "debate.position.disagree": {
    en: "Disagree",
    es: "En desacuerdo",
    zh: "不赞同",
  },
  "debate.position.youDisagree": {
    en: "You disagree",
    es: "No estás de acuerdo",
    zh: "你不赞同",
  },
  "debate.position.private": {
    en: "Only you see this. It isn’t counted or shown to anyone.",
    es: "Solo tú lo ves. No se cuenta ni se muestra a nadie.",
    zh: "只有你能看到。不会被计数，也不会给任何人看。",
  },
  "debate.position.heldAgree": {
    en: "You agree. Only you see this; it isn’t counted or shown.",
    es: "Estás de acuerdo. Solo tú lo ves; no se cuenta ni se muestra.",
    zh: "你赞同。仅你可见，不计数也不公开。",
  },
  "debate.position.heldDisagree": {
    en: "You disagree. Only you see this; it isn’t counted or shown.",
    es: "No estás de acuerdo. Solo tú lo ves; no se cuenta ni se muestra.",
    zh: "你不赞同。仅你可见，不计数也不公开。",
  },
  "debate.signIn.position": {
    en: "Sign in to agree or disagree. Only you will see it.",
    es: "Inicia sesión para estar de acuerdo o no. Solo tú lo verás.",
    zh: "登录后即可表示赞同或不赞同。只有你能看到。",
  },

  "debate.clash.title": {
    en: "Hold on, those two don’t fit",
    es: "Un momento, esas dos no encajan",
    zh: "等一下，这两条对不上",
  },
  "debate.clash.body": {
    en: "You agreed with a post and with a challenge to it. Pick the one you mean, and your thumb comes off the other.",
    es: "Estuviste de acuerdo con una publicación y con una objeción a ella. Elige la que quieres decir y tu pulgar se quita de la otra.",
    zh: "你赞同了一条发言，也赞同了对它的质疑。选出你真正认同的那条，另一条上的赞同会被取消。",
  },
  "debate.clash.post": {
    en: "The post",
    es: "La publicación",
    zh: "发言",
  },
  "debate.clash.challenge": {
    en: "The challenge to it",
    es: "La objeción",
    zh: "对它的质疑",
  },
  "debate.clash.keep": {
    en: "I mean this one",
    es: "Me refiero a esta",
    zh: "我指的是这条",
  },
  "debate.clash.both": {
    en: "I agree with both. Keep both thumbs",
    es: "Estoy de acuerdo con las dos. Mantener ambos",
    zh: "两条我都赞同，都保留",
  },
  "debate.clash.private": {
    en: "Only you see this.",
    es: "Solo tú ves esto.",
    zh: "只有你能看到。",
  },

  "debate.map.open": {
    en: "Open the debate map",
    es: "Abrir el mapa del debate",
    zh: "打开辩论地图",
  },
  "debate.map.short": { en: "Map", es: "Mapa", zh: "地图" },
  "debate.map.title": {
    en: "Debate map",
    es: "Mapa del debate",
    zh: "辩论地图",
  },
  "debate.map.backs": { en: "Backs up", es: "Respalda", zh: "支持" },
  "debate.map.challenges": {
    en: "Challenges",
    es: "Cuestiona",
    zh: "质疑",
  },
  "debate.map.asks": {
    en: "Condition or question",
    es: "Condición o pregunta",
    zh: "条件或提问",
  },
  "debate.map.what": {
    en: "Yes arguments come first, then No. Each reply sits under what it answers, and its line shows what it does. Tap a post to read its thread.",
    es: "Primero van los argumentos del Sí y luego los del No. Cada respuesta queda debajo de lo que contesta, y su línea muestra lo que hace. Toca una publicación para leer su hilo.",
    zh: "先是赞成的论点，然后是反对的论点。每条回应都在它所回应的内容下方，连线表示它的作用。点一条发言即可阅读整个讨论。",
  },
  "debate.map.readHint": {
    en: "Opens its thread.",
    es: "Abre su hilo.",
    zh: "打开它所在的讨论。",
  },
  "debate.map.empty": {
    en: "No one has posted yet.",
    es: "Nadie ha publicado todavía.",
    zh: "还没有人发言。",
  },
  "debate.map.gone": {
    en: "This post was removed.",
    es: "Esta publicación se eliminó.",
    zh: "这条发言已被删除。",
  },

  "debate.picture.choice": {
    en: "Picture {number} of {total}",
    es: "Imagen {number} de {total}",
    zh: "第 {number} 张图，共 {total} 张",
  },
  "debate.picture.title": {
    en: "Your picture",
    es: "Tu imagen",
    zh: "你的头像",
  },
  "debate.picture.hint": {
    en: "Others see it next to your name in debates.",
    es: "Los demás la ven junto a tu nombre en los debates.",
    zh: "别人会在辩论中你的名字旁看到它。",
  },

  "debate.concede.agree": {
    en: "You agree {name} has a point and stop defending your {kind}. {name} gets credit for changing your mind.",
    es: "Aceptas que {name} tiene razón y dejas de defender tu {kind}. {name} recibe el crédito por hacerte cambiar de opinión.",
    zh: "你承认 {name} 说得有道理，不再为你的{kind}辩护。改变你看法的功劳归 {name}。",
  },
  "debate.mind.credit": {
    en: "You now think {name} has a point. {name} gets credit for changing your mind.",
    es: "Ahora crees que {name} tiene razón. {name} recibe el crédito por hacerte cambiar de opinión.",
    zh: "你现在认为 {name} 说得有道理。改变你看法的功劳归 {name}。",
  },
} satisfies Catalog;
