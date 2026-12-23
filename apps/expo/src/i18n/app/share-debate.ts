/** The debate share sheet, its story cards, and the daily missing-step puzzle. */
import type { Catalog } from "./types";

export const shareDebateStrings = {
  "shareDebate.heading": {
    en: "Share",
    es: "Compartir",
    zh: "分享",
  },
  "shareDebate.close": {
    en: "Close",
    es: "Cerrar",
    zh: "关闭",
  },
  "shareDebate.stories": {
    en: "Stories",
    es: "Historias",
    zh: "快拍",
  },
  "shareDebate.storiesHint": {
    en: "Posts this card to your Instagram story, or shares the picture.",
    es: "Publica esta tarjeta en tu historia de Instagram o comparte la imagen.",
    zh: "把这张卡片发到你的 Instagram 快拍，或分享这张图片。",
  },
  "shareDebate.share": {
    en: "Share…",
    es: "Compartir…",
    zh: "分享…",
  },
  "shareDebate.shareHint": {
    en: "Opens your phone’s share sheet with the card and the link.",
    es: "Abre la hoja de compartir del teléfono con la tarjeta y el enlace.",
    zh: "打开手机的分享面板，附上卡片和链接。",
  },
  "shareDebate.fileName.question": {
    en: "Billion debate.png",
    es: "Debate de Billion.png",
    zh: "Billion 辩论.png",
  },
  "shareDebate.fileName.mind": {
    en: "Billion changed my mind.png",
    es: "Billion cambié de opinión.png",
    zh: "Billion 我改变了主意.png",
  },
  "shareDebate.dialogTitle": {
    en: "Share this card",
    es: "Compartir esta tarjeta",
    zh: "分享这张卡片",
  },
  "shareDebate.failed": {
    en: "Couldn’t share that. Try again.",
    es: "No se pudo compartir. Inténtalo de nuevo.",
    zh: "没能分享。请再试一次。",
  },
  "shareDebate.loadError": {
    en: "Couldn’t load what you wanted to share.",
    es: "No se pudo cargar lo que querías compartir.",
    zh: "没能加载要分享的内容。",
  },
  "shareDebate.retry": {
    en: "Retry",
    es: "Reintentar",
    zh: "重试",
  },
  "shareDebate.offline": {
    en: "You’re offline. Billion will try again when you’re back.",
    es: "No tienes conexión. Billion lo intentará de nuevo cuando vuelvas.",
    zh: "你已离线。恢复联网后 Billion 会再试一次。",
  },
  "shareDebate.notYours": {
    en: "You can share only your own mind change. You haven’t marked one on this argument.",
    es: "Solo puedes compartir tu propio cambio de opinión. No has marcado uno en este argumento.",
    zh: "你只能分享自己的改变想法。你还没有在这个论点上标记过。",
  },
  "shareDebate.message.question": {
    en: "{question} Read both sides and decide.",
    es: "{question} Lee los dos lados y decide.",
    zh: "{question} 看看双方的说法，再做判断。",
  },
  "shareDebate.send": {
    en: "Send",
    es: "Enviar",
    zh: "发送",
  },
  "shareDebate.challenge": {
    en: "Challenge a friend",
    es: "Reta a un amigo",
    zh: "向朋友下战书",
  },
  "shareDebate.message.challenge": {
    en: "{question} Can you answer this argument?",
    es: "{question} ¿Puedes responder a este argumento?",
    zh: "{question} 你能回应这个观点吗？",
  },
  "shareDebate.message.challengeMine": {
    en: "{question} Can you answer my argument?",
    es: "{question} ¿Puedes responder a mi argumento?",
    zh: "{question} 你能回应我的观点吗？",
  },
  "shareDebate.message.mind": {
    en: "I changed my mind on this. Would it change yours?",
    es: "Cambié de opinión sobre esto. ¿Cambiaría la tuya?",
    zh: "我在这件事上改变了想法。你会吗？",
  },
  "shareDebate.message.puzzleSolved": {
    en: "Billion puzzle No. {number} {marks} Found the missing step on try {n} of {tries}. Can you?",
    es: "Acertijo de Billion n.º {number} {marks} Encontré el paso que falta en el intento {n} de {tries}. ¿Y tú?",
    zh: "Billion 谜题第 {number} 期 {marks} 第 {n} 次（共 {tries} 次）找到了缺少的一步。你能吗？",
  },
  "shareDebate.message.puzzleMissed": {
    en: "Billion puzzle No. {number} {marks} The missing step beat me. Can you find it?",
    es: "Acertijo de Billion n.º {number} {marks} El paso que falta me ganó. ¿Puedes encontrarlo?",
    zh: "Billion 谜题第 {number} 期 {marks} 缺少的那一步把我难住了。你能找到吗？",
  },
  "shareDebate.message.streak": {
    en: "{n}-day streak.",
    es: "Racha de {n} días.",
    zh: "已连续 {n} 天。",
  },
  "shareDebate.card.prop": {
    en: "Prop {number}",
    es: "Prop. {number}",
    zh: "第 {number} 号提案",
  },
  "shareDebate.card.yes": {
    en: "Yes",
    es: "Sí",
    zh: "赞成",
  },
  "shareDebate.card.no": {
    en: "No",
    es: "No",
    zh: "反对",
  },
  "shareDebate.card.supportersSay": {
    en: "Supporters say",
    es: "Quienes apoyan dicen",
    zh: "支持者说",
  },
  "shareDebate.card.opponentsSay": {
    en: "Opponents say",
    es: "Quienes se oponen dicen",
    zh: "反对者说",
  },
  "shareDebate.card.bothQuotes": {
    en: "Both quotes: {via}",
    es: "Ambas citas: {via}",
    zh: "两段引文均来自：{via}",
  },
  "shareDebate.card.quotesFrom": {
    en: "Quotes: {yes} and {no}",
    es: "Citas: {yes} y {no}",
    zh: "引文来自：{yes}和{no}",
  },
  "shareDebate.card.noQuotes": {
    en: "People argue both sides on Billion. Where do you land?",
    es: "En Billion se defienden los dos lados. ¿Tú qué piensas?",
    zh: "在 Billion 上，双方都有人在论证。你怎么看？",
  },
  "shareDebate.card.mindHeadline": {
    en: "I changed my mind.",
    es: "Cambié de opinión.",
    zh: "我改变了想法。",
  },
  "shareDebate.card.theQuestion": {
    en: "The question",
    es: "La pregunta",
    zh: "问题",
  },
  "shareDebate.card.thenIRead": {
    en: "Then I read",
    es: "Luego leí",
    zh: "后来我读到",
  },
  "shareDebate.card.wouldItChange": {
    en: "Would it change yours?",
    es: "¿Cambiaría la tuya?",
    zh: "你会改变想法吗？",
  },
  "shareDebate.card.puzzleTitle": {
    en: "The missing step",
    es: "El paso que falta",
    zh: "缺少的一步",
  },
  "shareDebate.card.so": {
    en: "So",
    es: "Así que",
    zh: "所以",
  },
  "shareDebate.card.solved": {
    en: "Solved on try {n} of {tries}. Can you?",
    es: "Resuelto en el intento {n} de {tries}. ¿Y tú?",
    zh: "第 {n} 次（共 {tries} 次）解出。你能吗？",
  },
  "shareDebate.card.missed": {
    en: "Not solved in {tries} tries. Can you?",
    es: "Sin resolver en {tries} intentos. ¿Y tú?",
    zh: "{tries} 次都没解出。你能吗？",
  },
  "shareDebate.card.label.question": {
    en: "Story card. {question} Supporters say: {yes} Opponents say: {no}",
    es: "Tarjeta para historia. {question} Quienes apoyan dicen: {yes} Quienes se oponen dicen: {no}",
    zh: "快拍卡片。{question} 支持者说：{yes} 反对者说：{no}",
  },
  "shareDebate.card.label.questionOnly": {
    en: "Story card. {question}",
    es: "Tarjeta para historia. {question}",
    zh: "快拍卡片。{question}",
  },
  "shareDebate.card.label.mind": {
    en: "Story card. I changed my mind on: {question} Then I read: {read} Would it change yours?",
    es: "Tarjeta para historia. Cambié de opinión sobre: {question} Luego leí: {read} ¿Cambiaría la tuya?",
    zh: "快拍卡片。我在这个问题上改变了想法：{question} 后来我读到：{read} 你会改变想法吗？",
  },
  "shareDebate.card.label.puzzle": {
    en: "Story card. The missing step, No. {number}. {given} Then a missing step. So: {conclusion} {result}",
    es: "Tarjeta para historia. El paso que falta, n.º {number}. {given} Luego falta un paso. Así que: {conclusion} {result}",
    zh: "快拍卡片。缺少的一步，第 {number} 期。{given} 中间缺了一步。所以：{conclusion} {result}",
  },
  "puzzle.title": {
    en: "The missing step",
    es: "El paso que falta",
    zh: "缺少的一步",
  },
  "puzzle.intro": {
    en: "An argument is missing a step. Pick the step that makes the last line follow.",
    es: "A un argumento le falta un paso. Elige el paso que hace que la última línea se siga.",
    zh: "一个论证缺了一步。选出能让最后一句成立的那一步。",
  },
  "puzzle.back": {
    en: "Back",
    es: "Atrás",
    zh: "返回",
  },
  "puzzle.tryOf": {
    en: "Try {n} of {tries}",
    es: "Intento {n} de {tries}",
    zh: "第 {n} 次，共 {tries} 次",
  },
  "puzzle.check": {
    en: "Check",
    es: "Comprobar",
    zh: "检查",
  },
  "puzzle.checking": {
    en: "Checking",
    es: "Comprobando",
    zh: "正在检查",
  },
  "puzzle.pickFirst": {
    en: "Pick a step first",
    es: "Primero elige un paso",
    zh: "先选一个步骤",
  },
  "puzzle.wrong": {
    en: "Not that one. The last line still doesn’t follow.",
    es: "Ese no. La última línea todavía no se sigue.",
    zh: "不是这一步。最后一句还是不成立。",
  },
  "puzzle.option": {
    en: "Step: {text}",
    es: "Paso: {text}",
    zh: "步骤：{text}",
  },
  "puzzle.ruledOut": {
    en: "Ruled out: {text}",
    es: "Descartado: {text}",
    zh: "已排除：{text}",
  },
  "puzzle.solved": {
    en: "You found it on try {n}.",
    es: "Lo encontraste en el intento {n}.",
    zh: "你在第 {n} 次找到了。",
  },
  "puzzle.missed": {
    en: "Here is the missing step.",
    es: "Este es el paso que falta.",
    zh: "这就是缺少的那一步。",
  },
  "puzzle.why": {
    en: "Why it works",
    es: "Por qué funciona",
    zh: "为什么成立",
  },
  "puzzle.share": {
    en: "Share",
    es: "Compartir",
    zh: "分享",
  },
  "puzzle.shareHint": {
    en: "Opens your phone’s share sheet with a card of your result and a link. It never shows the answer.",
    es: "Abre la hoja de compartir del teléfono con una tarjeta de tu resultado y un enlace. Nunca muestra la respuesta.",
    zh: "打开手机的分享面板，附上你的结果卡片和链接，不会显示答案。",
  },
  "puzzle.fileName": {
    en: "Billion puzzle No {n}.png",
    es: "Acertijo Billion No {n}.png",
    zh: "Billion 谜题 第{n}期.png",
  },
  "puzzle.play": {
    en: "Play",
    es: "Jugar",
    zh: "开始",
  },
  "puzzle.tomorrow": {
    en: "A new puzzle comes at midnight, California time.",
    es: "Un nuevo acertijo llega a medianoche, hora de California.",
    zh: "新谜题在加州时间午夜发布。",
  },
  "puzzle.loadError": {
    en: "Couldn’t load today’s puzzle.",
    es: "No se pudo cargar el acertijo de hoy.",
    zh: "没能加载今天的谜题。",
  },
  "puzzle.checkError": {
    en: "Couldn’t check that. Your try wasn’t used.",
    es: "No se pudo comprobar. No se gastó tu intento.",
    zh: "没能检查。这次不算。",
  },
  "puzzle.number": {
    en: "No. {n}",
    es: "N.º {n}",
    zh: "第 {n} 期",
  },
  "puzzle.streak": {
    en: "{n}-day streak",
    es: "Racha de {n} días",
    zh: "连续 {n} 天",
  },
  "puzzle.streakBest": {
    en: "Best: {n}",
    es: "Mejor: {n}",
    zh: "最长：{n} 天",
  },
  "puzzle.streakStart": {
    en: "Solve a puzzle to start a streak.",
    es: "Resuelve un acertijo para empezar una racha.",
    zh: "解出一道谜题，开始你的连续记录。",
  },
  "puzzle.notes": {
    en: "Each step",
    es: "Cada paso",
    zh: "每一步",
  },
  "puzzle.entry.title": {
    en: "Daily puzzle",
    es: "Acertijo del día",
    zh: "每日谜题",
  },
  "puzzle.entry.open": {
    en: "Find the missing step",
    es: "Encuentra el paso que falta",
    zh: "找出缺少的一步",
  },
  "puzzle.entry.solved": {
    en: "Solved on try {n}",
    es: "Resuelto en el intento {n}",
    zh: "第 {n} 次解出",
  },
  "puzzle.entry.missed": {
    en: "Not this time. A new one comes tomorrow.",
    es: "Esta vez no. Mañana llega uno nuevo.",
    zh: "这次没解出。明天有新的。",
  },
  "puzzle.entry.hint": {
    en: "Opens today’s puzzle.",
    es: "Abre el acertijo de hoy.",
    zh: "打开今天的谜题。",
  },
  "shareDebate.shareMind": {
    en: "Share",
    es: "Compartir",
    zh: "分享",
  },
  "shareDebate.shareMindA11y": {
    en: "Share your change of mind",
    es: "Compartir tu cambio de opinión",
    zh: "分享你改变想法的经过",
  },
} satisfies Catalog;
