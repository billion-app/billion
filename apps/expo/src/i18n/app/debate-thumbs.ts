/** How a debate's signals work (shown before the first Agree or Disagree), and a debate's "minds changed" count. */
import type { Catalog } from "./types";

export const debateThumbsStrings = {
  "debate.how.kicker": {
    en: "Before your first tap",
    es: "Antes de tu primer toque",
    zh: "第一次点之前",
  },
  "debate.how.kickerAgain": {
    en: "How debates work",
    es: "Cómo funcionan los debates",
    zh: "辩论怎么运作",
  },
  "debate.how.title": {
    en: "Heads up: Agree isn’t a like",
    es: "Atención: “De acuerdo” no es un “me gusta”",
    zh: "提醒：“赞同”不是点赞",
  },
  "debate.how.lede": {
    en: "Here’s what each button does, and who sees it.",
    es: "Esto es lo que hace cada botón y quién lo ve.",
    zh: "下面说说每个按钮做什么，以及谁能看到。",
  },
  "debate.how.thumbsTitle": {
    en: "Agree and Disagree are notes to yourself",
    es: "“De acuerdo” y “En desacuerdo” son notas para ti",
    zh: "“赞同”和“不赞同”是写给自己的记号",
  },
  "debate.how.thumbsBody": {
    en: "Nobody else sees them. Nothing is counted or ranked by them.",
    es: "Nadie más las ve. Nada se cuenta ni se ordena con ellas.",
    zh: "别人看不到，也不会用它们计数或排名。",
  },
  "debate.how.checkTitle": {
    en: "Billion may spot when you contradict yourself",
    es: "Billion puede notar cuando te contradices",
    zh: "Billion 可能会发现你自相矛盾",
  },

  "debate.how.checkBody": {
    en: "When you tap Agree, Billion checks it against what you agreed with or wrote. If two can’t both be true, it may tell you. Only you see that.",
    es: "Cuando tocas “De acuerdo”, Billion lo compara con lo que apoyaste o escribiste. Si dos cosas no pueden ser ciertas a la vez, puede avisarte. Solo tú lo ves.",
    zh: "你点“赞同”时，Billion 会把它和你赞同过或写过的内容对照。如果有两条不可能同时成立，它可能会提醒你。只有你能看到。",
  },

  "debate.how.checkA": {
    en: "The tax will bring in billions.",
    es: "El impuesto recaudará miles de millones.",
    zh: "这项税会带来数十亿美元。",
  },
  "debate.how.checkB": {
    en: "The rich will leave, so it brings in almost nothing.",
    es: "Los ricos se irán, así que casi no recaudará nada.",
    zh: "富人会搬走，所以几乎收不到钱。",
  },
  "debate.how.replyTitle": {
    en: "Reply to argue back",
    es: "Responde para rebatir",
    zh: "想反驳，就回复",
  },

  "debate.how.replyBody": {
    en: "Pick the words you’re answering, then write your reply. Everyone can read it.",
    es: "Elige las palabras que respondes y escribe tu respuesta. Todos pueden leerla.",
    zh: "先选出你要回应的原话，再写下你的回复。所有人都能看到。",
  },

  "debate.how.replyQuote": {
    en: "bring in billions",
    es: "recaudará miles de millones",
    zh: "带来数十亿美元",
  },
  "debate.how.replyBodyExample": {
    en: "Only if the rich stay. Some already moved last year.",
    es: "Solo si los ricos se quedan. Algunos ya se mudaron el año pasado.",
    zh: "前提是富人留下来。有些人去年已经搬走了。",
  },
  "debate.how.mindTitle": {
    en: "Changed my mind",
    es: "Cambié de opinión",
    zh: "我改变了看法",
  },
  "debate.how.mindBody": {
    en: "Did a reply convince you? Tap “Changed my mind” on it. The writer gets credit. Everyone can see how many tapped it. That number never changes the order of posts.",
    es: "¿Una respuesta te convenció? Toca “Cambié de opinión” en ella. Quien la escribió recibe el mérito. Todos ven cuántas personas lo tocaron. Ese número nunca cambia el orden de las publicaciones.",
    zh: "某条回复说服了你？就在那条回复上点“我改变了看法”。作者会得到认可。大家都能看到有多少人点了。这个数字不会改变帖子的顺序。",
  },

  "debate.how.ok": {
    en: "Got it",
    es: "Entendido",
    zh: "知道了",
  },
  "debate.how.open": {
    en: "New here? How debating works",
    es: "¿Nuevo aquí? Cómo funciona debatir",
    zh: "第一次来？看看这里怎么辩论",
  },

  "debate.minds.count": {
    en: { one: "{n} mind changed", other: "{n} minds changed" },
    es: { one: "{n} cambio de opinión", other: "{n} cambios de opinión" },
    zh: "说服了 {n} 次",
  },
  "debate.minds.title": {
    en: "Minds changed in this debate",
    es: "Cambios de opinión en este debate",
    zh: "这场辩论里有人被说服了",
  },

  "debate.minds.what": {
    en: "Each tap of “Changed my mind” adds one. The reader who tapped picks the sentences that convinced them.",
    es: "Cada vez que alguien toca “Cambié de opinión”, suma uno. Esa persona elige las frases que la convencieron.",
    zh: "每有人点一次“我改变了看法”，就加一。点的人会选出说服自己的那几句话。",
  },

  "debate.minds.label": {
    en: "This number doesn’t rank posts. It doesn’t decide who’s right.",
    es: "Este número no ordena publicaciones. No decide quién tiene razón.",
    zh: "这个数字不给帖子排名，也不判定谁对。",
  },

  "debate.minds.where": {
    en: "A post that changed someone’s mind says so under it. Tap that line to see which sentences did it.",
    es: "Una publicación que hizo cambiar de opinión a alguien lo dice debajo. Toca esa línea para ver qué frases lo lograron.",
    zh: "说服过别人的帖子，下面会写着“改变了看法”。点那一行，就能看到是哪几句话起了作用。",
  },
} satisfies Catalog;
