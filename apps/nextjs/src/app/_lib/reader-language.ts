export type ReaderLanguage = "en" | "es" | "zh";
export function readerLanguage(value: unknown): ReaderLanguage {
  return value === "zh" || value === "es" ? value : "en";
}
const copy: Record<string, { es: string; zh: string }> = {
  "Not found": { es: "No encontrado", zh: "未找到" },
  BILL: { es: "LEY", zh: "法案" },
  ORDER: { es: "ORDEN", zh: "行政令" },
  EXECUTIVE: { es: "EJECUTIVO", zh: "行政文件" },
  NOTICE: { es: "AVISO", zh: "通知" },
  MEMORANDUM: { es: "MEMORANDO", zh: "备忘录" },
  PROCLAMATION: { es: "PROCLAMACIÓN", zh: "公告" },
  "PRESIDENTIAL DOCUMENT": { es: "DOCUMENTO PRESIDENCIAL", zh: "总统文件" },
  "NEWS ARTICLE": { es: "NOTICIA", zh: "新闻报道" },
  "FACT SHEET": { es: "HOJA INFORMATIVA", zh: "情况说明" },
  "PRESS RELEASE": { es: "COMUNICADO DE PRENSA", zh: "新闻稿" },
  "BRIEFING STATEMENT": { es: "DECLARACIÓN INFORMATIVA", zh: "简报声明" },
  "PRESIDENTIAL ACTION": { es: "ACCIÓN PRESIDENCIAL", zh: "总统行动" },
  CASE: { es: "CASO", zh: "案件" },
  NEWS: { es: "NOTICIAS", zh: "新闻" },
  Legislation: { es: "Legislación", zh: "立法" },
  "Executive action": { es: "Acción ejecutiva", zh: "行政行动" },
  "Court case": { es: "Caso judicial", zh: "法院案件" },
  Briefing: { es: "Resumen", zh: "简报" },
  "Written by Billion AI \u00b7 Always check the source": {
    es: "Escrito por Billion AI · Comprueba siempre la fuente",
    zh: "由 Billion AI 撰写 · 请务必核对来源",
  },
  "Each step is the court's public notice that something was filed. Billion has not read the documents.":
    {
      es: "Cada paso es el aviso público del tribunal de que se presentó algo. Billion no ha leído los documentos.",
      zh: "每一步都是法院的公开通知，说明有文件被提交。Billion 没有读过这些文件。",
    },
  "What Congress did": { es: "Lo que hizo el Congreso", zh: "国会做了什么" },
  "The main steps so far": {
    es: "Los pasos principales hasta ahora",
    zh: "目前为止的主要步骤",
  },
  "This case has ended. The main steps": {
    es: "Este caso terminó. Los pasos principales",
    zh: "此案已结束。主要步骤",
  },
  "The court's site asks for a PACER account and may charge a small fee.": {
    es: "El sitio del tribunal pide una cuenta de PACER y puede cobrar una pequeña tarifa.",
    zh: "法院网站需要 PACER 账户，并可能收取少量费用。",
  },
  "The plain-language summary is not ready yet.": {
    es: "El resumen en lenguaje sencillo aún no está listo.",
    zh: "通俗易懂的摘要还没有准备好。",
  },
  "Billion has not finished explaining this court record in plain words. Open the court record to read the original text.":
    {
      es: "Billion aún no termina de explicar este registro judicial en palabras sencillas. Abre el registro judicial para leer el texto original.",
      zh: "Billion 还没有用通俗的话讲完这份法院记录。打开法院记录即可阅读原文。",
    },
  "The short version": { es: "En breve", zh: "简要说明" },
  Enacted: { es: "Promulgada", zh: "已生效" },
  Proposed: { es: "Propuesta", zh: "提案" },
  Adopted: { es: "Aprobada", zh: "已通过" },
  "What this means for you": {
    es: "Qué significa para ti",
    zh: "这对你意味着什么",
  },
  "What would change": { es: "Qué cambiaría", zh: "会有哪些改变" },
  Now: { es: "Ahora", zh: "目前" },
  After: { es: "Después", zh: "之后" },
  "Who it lands on": { es: "A quién afecta", zh: "影响哪些人" },
  Gains: { es: "Beneficios", zh: "受益" },
  Loses: { es: "Perjuicios", zh: "受损" },
  Mixed: { es: "Mixto", zh: "利弊并存" },
  Unclear: { es: "Incierto", zh: "尚不明确" },
  "What the text doesn't settle": {
    es: "Lo que el texto no aclara",
    zh: "文本尚未明确的问题",
  },
  "Don't take our word for it.": {
    es: "No te quedes solo con nuestra explicación.",
    zh: "别只听我们说。",
  },
  "Read the full, unedited text on the official record.": {
    es: "Lee el texto íntegro en el registro oficial.",
    zh: "阅读官方记录中的完整原文。",
  },
  "Open the source \u2192": { es: "Abrir la fuente →", zh: "打开来源 →" },
  "Billion isn't on Android yet.": {
    es: "Billion aún no está en Android.",
    zh: "Billion 暂未推出 Android 版。",
  },
  "Every bill, explained like this.": {
    es: "Cada proyecto de ley, explicado así.",
    zh: "每项法案，都这样解读。",
  },
  "We're building it. Leave your email and we'll tell you the day it's ready.":
    {
      es: "Lo estamos preparando. Deja tu correo y te avisaremos cuando esté listo.",
      zh: "我们正在开发。留下邮箱，上线时通知你。",
    },
  "Bills, executive orders and court cases in plain language, with the original text one tap away.":
    {
      es: "Leyes, órdenes ejecutivas y casos judiciales en lenguaje claro, con el original a un toque.",
      zh: "用易懂的语言解读法案、行政令和法院案件，轻点即可查看原文。",
    },
  "Notify me": { es: "Avísame", zh: "通知我" },
  "Can you answer this?": { es: "¿Puedes responder?", zh: "你能回应吗？" },
  "Answer in Billion": { es: "Responder en Billion", zh: "在 Billion 回应" },
  "Get Billion for iPhone": {
    es: "Descargar Billion para iPhone",
    zh: "下载 iPhone 版 Billion",
  },
  Introduced: { es: "Presentado", zh: "提出日期" },
  Published: { es: "Publicado", zh: "发布日期" },
  "Posted by White House": {
    es: "Publicado por la Casa Blanca",
    zh: "白宫发布于",
  },
  "Published in Federal Register": {
    es: "Publicado en el Federal Register",
    zh: "联邦公报发布于",
  },
  "Opinion released": { es: "Opinión publicada", zh: "意见发布于" },
  "Latest docket entry": {
    es: "Última entrada del expediente",
    zh: "最新案卷记录",
  },
  "Court record dated": {
    es: "Fecha del registro judicial",
    zh: "法院记录日期",
  },
  "Added to Billion": { es: "Añadido a Billion", zh: "收录于 Billion" },
  "Updated on Billion": { es: "Actualizado en Billion", zh: "Billion 更新于" },
  "Translation is being prepared.": {
    es: "La traducción se está preparando.",
    zh: "正在准备翻译。",
  },
  "Try again": { es: "Reintentar", zh: "重试" },
  "Read in English": { es: "Leer en inglés", zh: "阅读英文" },
  "Machine translated \u00b7 Original sources retain their language.": {
    es: "Traducción automática · Las fuentes conservan su idioma original.",
    zh: "机器翻译 · 原始资料保留原文。",
  },
  "Read the whole thing on Billion": {
    es: "Lee el texto completo en Billion",
    zh: "在 Billion 阅读完整解读",
  },
  "What your government is actually doing.": {
    es: "Lo que hace tu gobierno.",
    zh: "了解政府正在做什么。",
  },
  "Get updates": { es: "Recibir novedades", zh: "获取更新" },
  "Enter your email": { es: "Introduce tu correo", zh: "输入邮箱" },
  "Email address": { es: "Correo electrónico", zh: "邮箱地址" },
  Submitting: { es: "Enviando", zh: "正在提交" },
  "Something went wrong. Please try again.": {
    es: "Algo salió mal. Inténtalo de nuevo.",
    zh: "发生错误，请重试。",
  },
  "You're already on the list \u2014 you're all set.": {
    es: "Ya estás en la lista.",
    zh: "你已在通知名单中。",
  },
  "You're on the list \u2014 we'll be in touch!": {
    es: "Ya estás en la lista. ¡Te avisaremos!",
    zh: "你已加入名单，我们会通知你！",
  },
  Prop: { es: "Prop.", zh: "提案" },
  "People disagree. Here is each side, in its own words.": {
    es: "Hay desacuerdo. Aquí está cada lado, con sus propias palabras.",
    zh: "大家看法不同。下面是双方各自的原话。",
  },
  "People argue both sides of this question on Billion.": {
    es: "En Billion se defienden los dos lados de esta pregunta.",
    zh: "在 Billion 上，这个问题的双方都有人在论证。",
  },
  "Argues Yes": { es: "Defiende el Sí", zh: "主张投赞成票" },
  "Argues No": { es: "Defiende el No", zh: "主张投反对票" },
  "argument from people on this side": {
    es: "argumento de personas de este lado",
    zh: "条来自用户的本方论点",
  },
  "arguments from people on this side": {
    es: "argumentos de personas de este lado",
    zh: "条来自用户的本方论点",
  },
  "No one else has argued this side yet.": {
    es: "Nadie ha argumentado este lado todavía.",
    zh: "还没有人为这一方论证。",
  },
  "Read responses": { es: "Leer respuestas", zh: "查看回应" },
  "Both quotes:": { es: "Ambas citas:", zh: "两段引文均来自：" },
  "Quotes:": { es: "Citas:", zh: "引文来自：" },
  and: { es: "y", zh: "和" },
  "official voter guide": {
    es: "guía oficial para votantes",
    zh: "官方选民指南",
  },
  "Open in Billion": { es: "Abrir en Billion", zh: "在 Billion 中打开" },
  "Billion explains bills and ballot measures, with both sides.": {
    es: "Billion explica leyes y medidas electorales, con los dos lados.",
    zh: "Billion 解读法案和投票提案，呈现正反双方。",
  },
  "The missing step": { es: "El paso que falta", zh: "缺少的一步" },
  "An argument is missing a step. Pick the step that makes the last line follow.":
    {
      es: "A un argumento le falta un paso. Elige el paso que hace que la última línea se siga.",
      zh: "一个论证缺了一步。选出能让最后一句成立的那一步。",
    },
  So: { es: "Así que", zh: "所以" },
  "Try {n} of {tries}": {
    es: "Intento {n} de {tries}",
    zh: "第 {n} 次，共 {tries} 次",
  },
  Check: { es: "Comprobar", zh: "检查" },
  Checking: { es: "Comprobando", zh: "正在检查" },
  "Pick a step first": { es: "Primero elige un paso", zh: "先选一个步骤" },
  "Not that one. The last line still doesn’t follow.": {
    es: "Ese no. La última línea todavía no se sigue.",
    zh: "不是这一步。最后一句还是不成立。",
  },
  "Couldn’t check that. Your try wasn’t used.": {
    es: "No se pudo comprobar. No se gastó tu intento.",
    zh: "没能检查。这次不算。",
  },
  "You found it on try {n}.": {
    es: "Lo encontraste en el intento {n}.",
    zh: "你在第 {n} 次找到了。",
  },
  "Here is the missing step.": {
    es: "Este es el paso que falta.",
    zh: "这就是缺少的那一步。",
  },
  "Why it works": { es: "Por qué funciona", zh: "为什么成立" },
  "Share your result": { es: "Comparte tu resultado", zh: "分享你的结果" },
  Copied: { es: "Copiado", zh: "已复制" },
  "Billion puzzle No. {number} {marks} Found the missing step on try {n} of {tries}. Can you?":
    {
      es: "Acertijo de Billion n.º {number} {marks} Encontré el paso que falta en el intento {n} de {tries}. ¿Y tú?",
      zh: "Billion 谜题第 {number} 期 {marks} 第 {n} 次（共 {tries} 次）找到了缺少的一步。你能吗？",
    },
  "Billion puzzle No. {number} {marks} The missing step beat me. Can you find it?":
    {
      es: "Acertijo de Billion n.º {number} {marks} El paso que falta me ganó. ¿Puedes encontrarlo?",
      zh: "Billion 谜题第 {number} 期 {marks} 缺少的那一步把我难住了。你能找到吗？",
    },
  "No. {n}": { es: "N.º {n}", zh: "第 {n} 期" },
  "{n}-day streak": { es: "Racha de {n} días", zh: "连续 {n} 天" },
  "Best: {n}": { es: "Mejor: {n}", zh: "最长：{n} 天" },
  "Solve a puzzle to start a streak.": {
    es: "Resuelve un acertijo para empezar una racha.",
    zh: "解出一道谜题，开始你的连续记录。",
  },
  "Each step": { es: "Cada paso", zh: "每一步" },
  "A new puzzle comes at midnight, California time.": {
    es: "Un nuevo acertijo llega a medianoche, hora de California.",
    zh: "新谜题在加州时间午夜发布。",
  },
};
export function readerText(language: ReaderLanguage, text: string) {
  return language === "en" ? text : (copy[text]?.[language] ?? text);
}
