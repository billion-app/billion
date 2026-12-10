import type { Catalog } from "./types";

/** A quoted source in a debate post, and the "Quote a source" sheet. */
export const evidenceStrings = {
  "evidence.state.checked": {
    en: "Billion found these words on the page.",
    es: "Billion encontró estas palabras en la página.",
    zh: "Billion 在该页面上找到了这些文字。",
  },
  "evidence.state.unchecked": {
    en: "Billion couldn’t check this source.",
    es: "Billion no pudo comprobar esta fuente.",
    zh: "Billion 无法核对这个来源。",
  },
  "evidence.state.uncheckedScreenshot": {
    en: "Billion couldn’t check this source. The screenshot is the evidence.",
    es: "Billion no pudo comprobar esta fuente. La captura de pantalla es la prueba.",
    zh: "Billion 无法核对这个来源。截图就是证据。",
  },
  "evidence.state.notFound": {
    en: "Billion didn’t find these words on the page.",
    es: "Billion no encontró estas palabras en la página.",
    zh: "Billion 没有在该页面上找到这些文字。",
  },
  "evidence.date.checked": {
    en: "Checked {date}",
    es: "Comprobado el {date}",
    zh: "{date} 核对",
  },
  "evidence.date.notFound": {
    en: "Not found on the page {date}",
    es: "No estaba en la página el {date}",
    zh: "{date} 页面上未找到",
  },
  "evidence.date.added": {
    en: "Added {date}",
    es: "Añadido el {date}",
    zh: "{date} 添加",
  },
  "evidence.sourceRowA11y": {
    en: "{label}, {when}. Show the links",
    es: "{label}, {when}. Mostrar los enlaces",
    zh: "{label}，{when}。显示链接",
  },
  "evidence.readFromScreenshot": {
    en: "Read from a screenshot",
    es: "Leído de una captura de pantalla",
    zh: "从截图中读取",
  },
  "evidence.openSource": {
    en: "Open the source, {label}",
    es: "Abrir la fuente, {label}",
    zh: "打开来源：{label}",
  },
  "evidence.openPage": {
    en: "Open the page",
    es: "Abrir la página",
    zh: "打开网页",
  },
  "evidence.savedCopy": {
    en: "What Billion saw",
    es: "Lo que vio Billion",
    zh: "Billion 看到的内容",
  },
  "evidence.savedCopyA11y": {
    en: "Open Billion’s saved copy of the page",
    es: "Abrir la copia de la página guardada por Billion",
    zh: "打开 Billion 保存的页面副本",
  },
  "evidence.screenshot": {
    en: "Screenshot",
    es: "Captura de pantalla",
    zh: "截图",
  },
  "evidence.screenshotA11y": {
    en: "Open the screenshot of the quoted words",
    es: "Abrir la captura de pantalla de las palabras citadas",
    zh: "打开所引文字的截图",
  },

  "quoteSource.title": {
    en: "Quote a source",
    es: "Citar una fuente",
    zh: "引用来源",
  },
  "quoteSource.intro": {
    en: "Add the link to the page, then the exact words it says.",
    es: "Añade el enlace a la página y luego las palabras exactas que dice.",
    zh: "先添加页面链接，再添加它原文的文字。",
  },
  "quoteSource.link": { en: "Link", es: "Enlace", zh: "链接" },
  "quoteSource.linkPlaceholder": {
    en: "https://",
    es: "https://",
    zh: "https://",
  },
  "quoteSource.pasteLink": {
    en: "Paste link",
    es: "Pegar enlace",
    zh: "粘贴链接",
  },
  "quoteSource.linkInvalid": {
    en: "A link starts with http:// or https://.",
    es: "Un enlace empieza por http:// o https://.",
    zh: "链接以 http:// 或 https:// 开头。",
  },
  "quoteSource.linkNeeded": {
    en: "Add the link. Billion checks the words against that page.",
    es: "Añade el enlace. Billion comprueba las palabras en esa página.",
    zh: "请添加链接。Billion 会在该页面上核对这些文字。",
  },
  "quoteSource.headings": {
    en: { one: "{count} heading left out", other: "{count} headings left out" },
    es: { one: "{count} título omitido", other: "{count} títulos omitidos" },
    zh: { one: "已略去 {count} 个标题", other: "已略去 {count} 个标题" },
  },
  "quoteSource.headingsHint": {
    en: "Shows them, so you can quote one",
    es: "Los muestra para que puedas citar uno",
    zh: "显示它们，以便引用",
  },
  "quoteSource.pasteText": {
    en: "Paste text",
    es: "Pegar texto",
    zh: "粘贴文字",
  },
  "quoteSource.addScreenshot": {
    en: "Add screenshot",
    es: "Añadir captura",
    zh: "添加截图",
  },
  "quoteSource.words": {
    en: "Exact words",
    es: "Palabras exactas",
    zh: "原文文字",
  },
  "quoteSource.wordsPlaceholder": {
    en: "Paste the words exactly as the source says them.",
    es: "Pega las palabras tal como las dice la fuente.",
    zh: "按来源原样粘贴文字。",
  },
  "quoteSource.pasteWords": {
    en: "Paste words",
    es: "Pegar palabras",
    zh: "粘贴文字",
  },
  "quoteSource.wordsCount": {
    en: "{count} of {max} characters",
    es: "{count} de {max} caracteres",
    zh: "{count}/{max} 个字符",
  },
  "quoteSource.wordsTooShort": {
    en: "Quote at least a few words.",
    es: "Cita al menos unas palabras.",
    zh: "请至少引用几个词。",
  },
  "quoteSource.wordsTooLong": {
    en: "Keep the quote to the words that matter.",
    es: "Deja solo las palabras que importan.",
    zh: "只保留关键的文字。",
  },
  "quoteSource.ocrNote": {
    en: "Billion read this from your screenshot. Fix anything it got wrong.",
    es: "Billion leyó esto de tu captura. Corrige lo que haya leído mal.",
    zh: "这是 Billion 从你的截图中读出的文字。请改正读错的地方。",
  },
  "quoteSource.ocrPick": {
    en: "Billion read this from your screenshot. Untick what you aren’t quoting, then fix anything it got wrong.",
    es: "Billion leyó esto de tu captura. Desmarca lo que no citas y corrige lo que haya leído mal.",
    zh: "这是 Billion 从你的截图中读出的文字。取消勾选你不引用的句子，再改正读错的地方。",
  },
  "quoteSource.ocrTrim": {
    en: "Keep only the words you are quoting.",
    es: "Deja solo las palabras que citas.",
    zh: "只保留你要引用的文字。",
  },
  "quoteSource.reading": {
    en: "Reading your screenshot…",
    es: "Leyendo tu captura…",
    zh: "正在读取你的截图…",
  },
  "quoteSource.readNothing": {
    en: "Billion didn’t find any words in this screenshot. Type them instead.",
    es: "Billion no encontró palabras en esta captura. Escríbelas tú.",
    zh: "Billion 没有在这张截图中找到文字。请自己输入。",
  },
  "quoteSource.noOcr": {
    en: "Reading screenshots works on iPhone for now. Paste the words instead.",
    es: "Por ahora, leer capturas solo funciona en iPhone. Pega las palabras.",
    zh: "目前只有 iPhone 可以读取截图。请粘贴文字。",
  },
  "quoteSource.chooseAnother": {
    en: "Choose another",
    es: "Elegir otra",
    zh: "换一张",
  },
  "quoteSource.screenshotA11y": {
    en: "Your screenshot",
    es: "Tu captura de pantalla",
    zh: "你的截图",
  },
  "quoteSource.uploading": {
    en: "Saving your screenshot…",
    es: "Guardando tu captura…",
    zh: "正在保存你的截图…",
  },
  "quoteSource.uploadFailed": {
    en: "Your screenshot didn’t save. Try again.",
    es: "Tu captura no se guardó. Inténtalo de nuevo.",
    zh: "截图没有保存。请重试。",
  },
  "quoteSource.uploadCap": {
    en: "You’ve added many screenshots. Try again in an hour.",
    es: "Has añadido muchas capturas. Inténtalo dentro de una hora.",
    zh: "你添加的截图太多了。请一小时后再试。",
  },
  "quoteSource.uploadTooLarge": {
    en: "This screenshot is too large. Try a smaller one.",
    es: "Esta captura es demasiado grande. Prueba con una más pequeña.",
    zh: "这张截图太大。请换一张小一点的。",
  },
  "quoteSource.measureDocs": {
    en: "From this measure’s documents",
    es: "De los documentos de esta medida",
    zh: "来自这项提案的文件",
  },
  "quoteSource.measureDocsHint": {
    en: "Billion already has these. Tap a passage to quote it.",
    es: "Billion ya los tiene. Toca un pasaje para citarlo.",
    zh: "Billion 已保存这些文件。点一段即可引用。",
  },
  "quoteSource.searchDocs": {
    en: "Search the measure’s documents",
    es: "Buscar en los documentos de la medida",
    zh: "搜索提案文件",
  },
  "quoteSource.noPassages": {
    en: "No passage has all of those words.",
    es: "Ningún pasaje tiene todas esas palabras.",
    zh: "没有段落同时包含这些词。",
  },
  "quoteSource.passagesFailed": {
    en: "The documents didn’t load.",
    es: "Los documentos no cargaron.",
    zh: "文件没有加载出来。",
  },
  "quoteSource.usePassageA11y": {
    en: "Quote this passage from {label}",
    es: "Citar este pasaje de {label}",
    zh: "引用来自{label}的这段文字",
  },
  "quoteSource.checkNote": {
    en: "When you post, Billion opens the link and looks for these words. Your post goes up either way.",
    es: "Al publicar, Billion abre el enlace y busca estas palabras. Tu publicación sale de todos modos.",
    zh: "发布时，Billion 会打开链接查找这些文字。无论结果如何，你的帖子都会发布。",
  },
  "quoteSource.done": { en: "Done", es: "Listo", zh: "完成" },
  "quoteSource.cancel": { en: "Cancel", es: "Cancelar", zh: "取消" },
  "quoteSource.remove": {
    en: "Remove source",
    es: "Quitar fuente",
    zh: "移除来源",
  },
} satisfies Catalog;
