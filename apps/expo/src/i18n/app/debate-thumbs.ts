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
    en: "Billion uses them to catch a mix-up",
    es: "Billion las usa para detectar una contradicción",
    zh: "Billion 用它们帮你发现自相矛盾",
  },
  "debate.how.checkBody": {
    en: "If two things you agree with can’t both be true, Billion can point it out. Only you see that.",
    es: "Si dos cosas con las que estás de acuerdo no pueden ser ciertas a la vez, Billion puede señalarlo. Solo tú lo ves.",
    zh: "如果你赞同的两件事不可能同时成立，Billion 可能会指出来。只有你能看到。",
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
    en: "Reply to move the debate",
    es: "Responde para mover el debate",
    zh: "想推动辩论，就回复",
  },
  "debate.how.replyBody": {
    en: "You answer the exact words someone wrote. Everyone can read it.",
    es: "Respondes a las palabras exactas que alguien escribió. Todos pueden leerlo.",
    zh: "你针对别人写的原话作答，所有人都能看到。",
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
    en: "When a reply convinces you, tap it. The writer gets credit. Everyone sees the count, and it ranks nothing.",
    es: "Cuando una respuesta te convenza, tócalo. Quien la escribió recibe el mérito. Todos ven la cifra, y no ordena nada.",
    zh: "某条回复说服了你，就点它，作者会因此得到认可。大家都能看到这个数字，但它不决定任何排名。",
  },
  "debate.how.ok": {
    en: "Got it",
    es: "Entendido",
    zh: "知道了",
  },
  "debate.how.open": {
    en: "How Agree, Reply and Changed my mind work",
    es: "Cómo funcionan De acuerdo, Responder y Cambié de opinión",
    zh: "“赞同”“回复”和“我改变了看法”怎么用",
  },

  "debate.minds.count": {
    en: { one: "{n} mind changed", other: "{n} minds changed" },
    es: { one: "{n} cambio de opinión", other: "{n} cambios de opinión" },
    zh: "{n} 次改变看法",
  },
  "debate.minds.title": {
    en: "Minds changed in this debate",
    es: "Cambios de opinión en este debate",
    zh: "这场辩论里改变的看法",
  },
  "debate.minds.what": {
    en: "Each time a reader taps “Changed my mind” on a post, this goes up by one. They pick the sentences that did it.",
    es: "Cada vez que un lector toca “Cambié de opinión” en una publicación, sube en uno. Esa persona elige las frases que la convencieron.",
    zh: "每当有读者在某条帖子上点“我改变了看法”，这个数字就加一。他们会选出是哪几句话说服了自己。",
  },
  "debate.minds.label": {
    en: "It’s only a label. It doesn’t rank posts or decide who’s right.",
    es: "Es solo una etiqueta. No ordena publicaciones ni decide quién tiene razón.",
    zh: "它只是个标记，不给帖子排名，也不判定谁对。",
  },
  "debate.minds.where": {
    en: "To see what changed someone’s mind, tap “changed their mind” under a post.",
    es: "Para ver qué hizo cambiar de opinión a alguien, toca “cambió de opinión” debajo de una publicación.",
    zh: "想知道是什么改变了别人的看法，就点帖子下面的“改变了看法”。",
  },
} satisfies Catalog;
