/** What Agree is (shown before the first Agree or Disagree), and a debate's "minds changed" count. */
import type { Catalog } from "./types";

export const debateThumbsStrings = {
  "debate.how.title": {
    en: "Agree keeps track of what you think",
    es: "“De acuerdo” guarda lo que piensas",
    zh: "“赞同”记下你的想法",
  },
  "debate.how.private": {
    en: "Only you see your Agree and Disagree. They don’t move anyone’s post up or down.",
    es: "Solo tú ves tus “De acuerdo” y “En desacuerdo”. No suben ni bajan la publicación de nadie.",
    zh: "你的“赞同”和“不赞同”只有你能看到，不会让任何帖子排得更前或更后。",
  },
  "debate.how.eitherSide": {
    en: "Tap Agree on each point you think is right, even from the other side.",
    es: "Toca “De acuerdo” en cada punto que te parezca cierto, aunque sea del otro lado.",
    zh: "觉得哪一点说得对，就点“赞同”，哪怕来自另一方。",
  },
  "debate.how.check": {
    en: "If two things you agreed with can’t both be true, Billion tells you, so you can pick the one you mean.",
    es: "Si dos cosas con las que estuviste de acuerdo no pueden ser ciertas a la vez, Billion te avisa para que elijas la que de verdad piensas.",
    zh: "如果你赞同的两条不可能同时成立，Billion 会提醒你，让你选出你真正认同的那条。",
  },
  "debate.how.mind": {
    en: "If a reply convinces you, tap Changed my mind on it. That one is public.",
    es: "Si una respuesta te convence, toca “Cambié de opinión” en ella. Eso sí es público.",
    zh: "如果某条回复说服了你，就在上面点“我改变了看法”。这个是公开的。",
  },
  "debate.how.ok": {
    en: "Got it",
    es: "Entendido",
    zh: "知道了",
  },
  "debate.how.open": {
    en: "New here? What Agree means",
    es: "¿Nuevo aquí? Qué significa “De acuerdo”",
    zh: "第一次来？“赞同”是什么意思",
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
