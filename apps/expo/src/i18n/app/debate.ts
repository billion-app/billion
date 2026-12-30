/** Debate screens: the question, a thread, its steps, the composer and Your turn. */
import type { Catalog } from "./types";

export const debateStrings = {
  "debate.back": {
    en: "Back",
    es: "Atrás",
    zh: "返回",
  },
  "debate.share": {
    en: "Share this debate",
    es: "Compartir este debate",
    zh: "分享这场辩论",
  },
  "debate.inboxCount": {
    en: {
      one: "Your turn, {count} waiting",
      other: "Your turn, {count} waiting",
    },
    es: {
      one: "Tu turno, {count} pendiente",
      other: "Tu turno, {count} pendientes",
    },
    zh: {
      one: "轮到你了，{count} 条待回应",
      other: "轮到你了，{count} 条待回应",
    },
  },
  "debate.loading": {
    en: "Loading",
    es: "Cargando",
    zh: "正在加载",
  },
  "debate.loadFailed": {
    en: "This didn’t load.",
    es: "Esto no se cargó.",
    zh: "没有加载出来。",
  },
  "debate.retry": {
    en: "Try again",
    es: "Intentar de nuevo",
    zh: "重试",
  },
  "debate.you": {
    en: "You",
    es: "Tú",
    zh: "你",
  },
  "debate.deletedAccount": {
    en: "Deleted account",
    es: "Cuenta eliminada",
    zh: "已删除的账户",
  },
  "debate.removed": {
    en: "This post was removed.",
    es: "Esta publicación se eliminó.",
    zh: "这条发言已被删除。",
  },
  "debate.more": {
    en: "more",
    es: "más",
    zh: "更多",
  },
  "debate.waitingOnYou": {
    en: "Waiting on you\u00A0·\u00A0{count}",
    es: "Te toca\u00A0·\u00A0{count}",
    zh: "等你回应\u00A0·\u00A0{count}",
  },
  "debate.otherReplies": {
    en: "Other replies",
    es: "Otras respuestas",
    zh: "其他回复",
  },
  "debate.waiting": {
    en: { one: "{count} waiting on you", other: "{count} waiting on you" },
    es: { one: "{count} te espera", other: "{count} te esperan" },
    zh: { one: "{count} 条等你回应", other: "{count} 条等你回应" },
  },
  "debate.responses": {
    en: { one: "{count} response", other: "{count} responses" },
    es: { one: "{count} respuesta", other: "{count} respuestas" },
    zh: { one: "{count} 条回应", other: "{count} 条回应" },
  },
  "debate.responsesWord": {
    en: { one: "response", other: "responses" },
    es: { one: "respuesta", other: "respuestas" },
    zh: { one: "条回应", other: "条回应" },
  },
  "debate.noResponses": {
    en: "No responses yet",
    es: "Aún no hay respuestas",
    zh: "还没有回应",
  },
  "debate.onStep": {
    en: "Step {n}:",
    es: "Paso {n}:",
    zh: "第 {n} 步：",
  },
  "debate.toName": {
    en: "to {name}",
    es: "a {name}",
    zh: "回应 {name}",
  },
  "debate.toYou": {
    en: "to you",
    es: "a ti",
    zh: "回应你",
  },
  "debate.concede.button": {
    en: "Concede my {kind}",
    es: "Conceder mi {kind}",
    zh: "认输我的{kind}",
  },
  "debate.concede.title": {
    en: "Concede your {kind}?",
    es: "¿Conceder tu {kind}?",
    zh: "要对你的{kind}认输吗？",
  },
  "debate.noun.argument": {
    en: "argument",
    es: "argumento",
    zh: "论点",
  },
  "debate.noun.challenge": {
    en: "challenge",
    es: "objeción",
    zh: "质疑",
  },
  "debate.noun.back_up": {
    en: "support",
    es: "respaldo",
    zh: "支持",
  },
  "debate.noun.ask_proof": {
    en: "proof request",
    es: "petición de pruebas",
    zh: "证据请求",
  },
  "debate.noun.condition": {
    en: "condition",
    es: "condición",
    zh: "条件",
  },
  "debate.noun.proof": {
    en: "proof",
    es: "prueba",
    zh: "证据",
  },
  "debate.concede.addedCondition": {
    en: "{name} added a condition:",
    es: "{name} añadió una condición:",
    zh: "{name} 添加了一个条件：",
  },
  "debate.concede.challenged": {
    en: "{name} challenged this:",
    es: "{name} cuestionó esto:",
    zh: "{name} 对此提出了质疑：",
  },
  "debate.concede.body": {
    en: {
      one: "Your {kind} and the {count} reply under it stay visible, marked conceded, and close to new replies.",
      other:
        "Your {kind} and the {count} replies under it stay visible, marked conceded, and close to new replies.",
    },
    es: {
      one: "Tu {kind} y la {count} respuesta que tiene debajo siguen visibles, marcadas como concedidas, y se cierran a nuevas respuestas.",
      other:
        "Tu {kind} y las {count} respuestas que tiene debajo siguen visibles, marcadas como concedidas, y se cierran a nuevas respuestas.",
    },
    zh: {
      one: "你的{kind}及其下方 {count} 条回复仍然可见，会标记为已认输，并且不再接受新回复。",
      other:
        "你的{kind}及其下方 {count} 条回复仍然可见，会标记为已认输，并且不再接受新回复。",
    },
  },
  "debate.concede.otherRequest": {
    en: "{name}’s request closes too.",
    es: "La petición de {name} también se cierra.",
    zh: "{name} 的请求也会关闭。",
  },
  "debate.concede.otherRequests": {
    en: "The other {count} requests close too.",
    es: "Las otras {count} peticiones también se cierran.",
    zh: "其他 {count} 个请求也会关闭。",
  },
  "debate.concede.final": {
    en: "You can’t undo this.",
    es: "No puedes deshacerlo.",
    zh: "此操作无法撤销。",
  },
  "debate.concede.confirm": {
    en: "Concede",
    es: "Conceder",
    zh: "认输",
  },
  "debate.concede.notOpen": {
    en: "This request is no longer open.",
    es: "Esta petición ya no está abierta.",
    zh: "这个请求已不再开放。",
  },
  "debate.conceded.you": {
    en: "You conceded to {name}’s {kind}",
    es: "Concediste la {kind} de {name}",
    zh: "你向 {name} 的{kind}认输了",
  },
  "debate.conceded.them": {
    en: "{name} conceded to {other}’s {kind}",
    es: "{name} concedió la {kind} de {other}",
    zh: "{name} 向 {other} 的{kind}认输了",
  },
  "debate.conceded.toYou": {
    en: "{name} conceded to your {kind}",
    es: "{name} concedió tu {kind}",
    zh: "{name} 向你的{kind}认输了",
  },
  "debate.conceded.closed": {
    en: "Closed to new replies",
    es: "Cerrado a nuevas respuestas",
    zh: "不再接受新回复",
  },
  "debate.age.now": {
    en: "now",
    es: "ahora",
    zh: "刚刚",
  },
  "debate.age.minutes": {
    en: "{count}m",
    es: "{count} min",
    zh: "{count}分钟",
  },
  "debate.age.hours": {
    en: "{count}h",
    es: "{count} h",
    zh: "{count}小时",
  },
  "debate.age.days": {
    en: "{count}d",
    es: "{count} d",
    zh: "{count}天",
  },
  "debate.age.weeks": {
    en: "{count}w",
    es: "{count} sem",
    zh: "{count}周",
  },
  "debate.age.minutesLong": {
    en: { one: "{count} minute ago", other: "{count} minutes ago" },
    es: { one: "hace {count} minuto", other: "hace {count} minutos" },
    zh: { one: "{count} 分钟前", other: "{count} 分钟前" },
  },
  "debate.age.hoursLong": {
    en: { one: "{count} hour ago", other: "{count} hours ago" },
    es: { one: "hace {count} hora", other: "hace {count} horas" },
    zh: { one: "{count} 小时前", other: "{count} 小时前" },
  },
  "debate.age.daysLong": {
    en: { one: "{count} day ago", other: "{count} days ago" },
    es: { one: "hace {count} día", other: "hace {count} días" },
    zh: { one: "{count} 天前", other: "{count} 天前" },
  },
  "debate.age.weeksLong": {
    en: { one: "{count} week ago", other: "{count} weeks ago" },
    es: { one: "hace {count} semana", other: "hace {count} semanas" },
    zh: { one: "{count} 周前", other: "{count} 周前" },
  },
  "debate.verb.argument": {
    en: "Argument",
    es: "Argumento",
    zh: "论点",
  },
  "debate.verb.challenge": {
    en: "Challenge",
    es: "Cuestionar",
    zh: "质疑",
  },
  "debate.verb.back_up": {
    en: "Back up",
    es: "Respaldar",
    zh: "支持",
  },
  "debate.verb.ask_proof": {
    en: "Ask for proof",
    es: "Pedir pruebas",
    zh: "要求证据",
  },
  "debate.verb.condition": {
    en: "Add a condition",
    es: "Añadir una condición",
    zh: "加一个条件",
  },
  "debate.verb.proof": {
    en: "Add proof",
    es: "Añadir pruebas",
    zh: "补充证据",
  },
  "debate.verb.argument.past": {
    en: "argued",
    es: "argumentó",
    zh: "提出了论点",
  },
  "debate.verb.challenge.past": {
    en: "challenged",
    es: "cuestionó",
    zh: "提出了质疑",
  },
  "debate.verb.back_up.past": {
    en: "backed up",
    es: "respaldó",
    zh: "表示支持",
  },
  "debate.verb.ask_proof.past": {
    en: "asked for proof",
    es: "pidió pruebas",
    zh: "要求证据",
  },
  "debate.verb.condition.past": {
    en: "added a condition",
    es: "añadió una condición",
    zh: "加了一个条件",
  },
  "debate.verb.proof.past": {
    en: "added proof",
    es: "añadió pruebas",
    zh: "补充了证据",
  },
  "debate.side.yesOn": {
    en: "Argues Yes on {number}",
    es: "Defiende el Sí a la {number}",
    zh: "支持 {number} 号提案",
  },
  "debate.side.noOn": {
    en: "Argues No on {number}",
    es: "Defiende el No a la {number}",
    zh: "反对 {number} 号提案",
  },
  "debate.side.yes": {
    en: "Argues Yes",
    es: "Defiende el Sí",
    zh: "支持",
  },
  "debate.side.no": {
    en: "Argues No",
    es: "Defiende el No",
    zh: "反对",
  },
  "debate.signal.mind": {
    en: { one: "{n} changed their mind", other: "{n} changed their mind" },
    es: { one: "{n} cambió de opinión", other: "{n} cambiaron de opinión" },
    zh: { one: "{n} 人因此改变了看法", other: "{n} 人因此改变了看法" },
  },
  "debate.signal.argued": {
    en: "{n} well argued",
    es: { one: "{n} bien argumentado", other: "{n} bien argumentados" },
    zh: "{n} 人认为论证得好",
  },
  "debate.signal.wellArgued": {
    en: {
      one: "{n} of {of} who challenged it says it’s well argued",
      other: "{n} of {of} who challenged it say it’s well argued",
    },
    es: {
      one: "{n} de {of} que lo cuestionaron dice que está bien argumentado",
      other: "{n} de {of} que lo cuestionaron dicen que está bien argumentado",
    },
    zh: {
      one: "质疑过它的 {of} 人中有 {n} 人认为论证得好",
      other: "质疑过它的 {of} 人中有 {n} 人认为论证得好",
    },
  },
  "debate.state.youAnswered": {
    en: "You answered this",
    es: "Respondiste a esto",
    zh: "你已回应",
  },
  "debate.state.closed": {
    en: "Closed when this thread was conceded",
    es: "Se cerró cuando se concedió este hilo",
    zh: "此讨论串认输后已关闭",
  },
  "debate.askedYouForProof": {
    en: "asked you for proof",
    es: "te pidió pruebas",
    zh: "请你提供证据",
  },
  "debate.inbox.recordClosed": {
    en: "Answered {answered} of {of} · {closed} closed when you conceded",
    es: "Respondiste {answered} de {of} · {closed} se cerraron al conceder",
    zh: "已回应 {of} 条中的 {answered} 条 · 认输后关闭 {closed} 条",
  },
  "debate.state.answered": {
    en: "{name} answered this",
    es: "{name} respondió a esto",
    zh: "{name} 已回应",
  },
  "debate.mind.button": {
    en: "Changed my mind",
    es: "Cambié de opinión",
    zh: "我改变了看法",
  },
  "debate.mind.doneEdit": {
    en: "You changed your mind · Edit",
    es: "Cambiaste de opinión · Editar",
    zh: "你改变了看法 · 编辑",
  },
  "debate.mind.buttonA11y": {
    en: "Say the post by {name} changed your mind",
    es: "Decir que la publicación de {name} te hizo cambiar de opinión",
    zh: "表示 {name} 的发言改变了你的看法",
  },
  "debate.mind.doneA11y": {
    en: "Change what you picked: the post by {name} changed your mind",
    es: "Cambiar lo que elegiste: la publicación de {name} te hizo cambiar de opinión",
    zh: "你因 {name} 的发言改变了看法。修改你的选择",
  },
  "debate.mind.title": {
    en: "What changed your mind?",
    es: "¿Qué te hizo cambiar de opinión?",
    zh: "是什么改变了你的看法？",
  },
  "debate.mind.hint": {
    en: "Tap all that apply.",
    es: "Toca todo lo que corresponda.",
    zh: "选出所有起作用的部分。",
  },
  "debate.mind.note": {
    en: "Add a note (optional)",
    es: "Añade una nota (opcional)",
    zh: "添加备注（可选）",
  },
  "debate.mind.caption": {
    en: "Shows under the post by {name}, with your name. Readers see the parts you tapped.",
    es: "Se muestra bajo la publicación de {name}, con tu nombre. Los lectores ven las partes que tocaste.",
    zh: "会以你的名字显示在 {name} 的发言下。读者能看到你选的部分。",
  },
  "debate.mind.again": {
    en: "You already said this changed your mind. Posting again replaces what you picked.",
    es: "Ya dijiste que esto te hizo cambiar de opinión. Publicar de nuevo reemplaza lo que elegiste.",
    zh: "你已经说过这改变了你的看法。再次发布会替换你之前的选择。",
  },
  "debate.bar.supporters": {
    en: "the supporters’ argument",
    es: "el argumento a favor",
    zh: "支持方的论点",
  },
  "debate.bar.supporters.short": {
    en: "the supporters",
    es: "los que están a favor",
    zh: "支持方",
  },
  "debate.bar.opponents.short": {
    en: "the opponents",
    es: "los que están en contra",
    zh: "反对方",
  },
  "debate.bar.official.short": {
    en: "the voter guide",
    es: "la guía para votantes",
    zh: "选民指南",
  },
  "debate.bar.opponents": {
    en: "the opponents’ argument",
    es: "el argumento en contra",
    zh: "反对方的论点",
  },
  "debate.bar.official": {
    en: "the official argument",
    es: "el argumento oficial",
    zh: "官方论点",
  },
  "debate.bar.person": {
    en: "{name}’s argument",
    es: "el argumento de {name}",
    zh: "{name} 的论点",
  },
  "debate.bar.reply": {
    en: "{name}’s reply",
    es: "la respuesta de {name}",
    zh: "{name} 的回应",
  },
  "debate.bar.step": {
    en: "step {n}",
    es: "el paso {n}",
    zh: "第 {n} 步",
  },
  "debate.bar.locked": {
    en: "Opens once you pass the skills check",
    es: "Se abre al aprobar la prueba de habilidades",
    zh: "通过技能测试后开放",
  },
  "debate.bar.askLeft": {
    en: "{left} of {cap} left today",
    es: "Te quedan {left} de {cap} hoy",
    zh: "今天还剩 {left}/{cap} 次",
  },
  "debate.a11y.verbOn": {
    en: "{verb}: {target}",
    es: "{verb}: {target}",
    zh: "{verb}：{target}",
  },
  "debate.a11y.more": {
    en: "More for the post by {name}",
    es: "Más opciones para la publicación de {name}",
    zh: "{name} 的发言的更多选项",
  },
  "debate.a11y.openArgument": {
    en: "Open the argument by {name}",
    es: "Abrir el argumento de {name}",
    zh: "打开 {name} 的论点",
  },
  "debate.a11y.addProof": {
    en: "Add proof for {name}",
    es: "Añadir pruebas para {name}",
    zh: "为 {name} 补充证据",
  },
  "debate.a11y.concede": {
    en: "Concede to {name}’s {kind}",
    es: "Conceder la {kind} de {name}",
    zh: "向 {name} 的{kind}认输",
  },
  "debate.question.title": {
    en: "Debate",
    es: "Debate",
    zh: "辩论",
  },
  "debate.question.measureTitle": {
    en: "Prop {number}",
    es: "Prop. {number}",
    zh: "{number} 号提案",
  },
  "debate.question.empty": {
    en: "No one has argued this yet.",
    es: "Nadie ha argumentado esto todavía.",
    zh: "还没有人就此提出论点。",
  },
  "debate.question.emptyBody": {
    en: "Arguments from either side show up here.",
    es: "Aquí aparecen los argumentos de ambos lados.",
    zh: "双方的论点都会显示在这里。",
  },
  "debate.question.showMore": {
    en: {
      one: "Show {count} more from the official voter guide",
      other: "Show {count} more from the official voter guide",
    },
    es: {
      one: "Mostrar {count} más de la guía oficial para votantes",
      other: "Mostrar {count} más de la guía oficial para votantes",
    },
    zh: {
      one: "显示官方选民指南中的另外 {count} 条",
      other: "显示官方选民指南中的另外 {count} 条",
    },
  },
  "debate.question.showLess": {
    en: "Show less",
    es: "Mostrar menos",
    zh: "收起",
  },
  "debate.addArgument.a11y": {
    en: "Add your own argument",
    es: "Añadir tu propio argumento",
    zh: "添加你自己的论点",
  },
  "debate.inbox.title": {
    en: "Your turn",
    es: "Tu turno",
    zh: "轮到你了",
  },
  "debate.framework.consequences": {
    en: "Consequences",
    es: "Consecuencias",
    zh: "后果",
  },
  "debate.framework.rights": {
    en: "Rights and duties",
    es: "Derechos y deberes",
    zh: "权利与义务",
  },
  "debate.framework.fairness": {
    en: "Fairness",
    es: "Equidad",
    zh: "公平",
  },
  "debate.framework.character": {
    en: "Character",
    es: "Carácter",
    zh: "品格",
  },
  "debate.framework.faith": {
    en: "Faith",
    es: "Fe",
    zh: "信仰",
  },
  "debate.framework.subtitle": {
    en: "A way of reasoning",
    es: "Una forma de razonar",
    zh: "一种推理方式",
  },
  "debate.framework.reasoningFrom": {
    en: "Reasoning from: {name}",
    es: "Razonando desde: {name}",
    zh: "推理依据：{name}",
  },
  "debate.framework.rival": {
    en: "Its strongest rival: {name}",
    es: "Su rival más fuerte: {name}",
    zh: "最有力的对立观点：{name}",
  },
  "debate.framework.note": {
    en: "Disagree with this way of reasoning itself? Argue it here, once, instead of in every debate that uses it.",
    es: "¿No estás de acuerdo con esta forma de razonar? Discútelo aquí, una vez, en lugar de en cada debate que la usa.",
    zh: "不认同这种推理方式本身？在这里辩论一次，而不是在每场用到它的辩论里重复。",
  },
  "debate.post.title.supporters": {
    en: "Supporters’ argument",
    es: "Argumento a favor",
    zh: "支持方的论点",
  },
  "debate.post.title.opponents": {
    en: "Opponents’ argument",
    es: "Argumento en contra",
    zh: "反对方的论点",
  },
  "debate.post.title.official": {
    en: "Official argument",
    es: "Argumento oficial",
    zh: "官方论点",
  },
  "debate.post.title.person": {
    en: "{name}’s argument",
    es: "Argumento de {name}",
    zh: "{name} 的论点",
  },
  "debate.post.title.reply": {
    en: "{name}’s reply",
    es: "Respuesta de {name}",
    zh: "{name} 的回应",
  },
  "debate.post.title.yours": {
    en: "Your argument",
    es: "Tu argumento",
    zh: "你的论点",
  },
  "debate.post.title.yourReply": {
    en: "Your reply",
    es: "Tu respuesta",
    zh: "你的回应",
  },
  "debate.post.seeSteps": {
    en: { one: "See its {count} step", other: "See its {count} steps" },
    es: { one: "Ver su {count} paso", other: "Ver sus {count} pasos" },
    zh: { one: "查看它的 {count} 个步骤", other: "查看它的 {count} 个步骤" },
  },
  "debate.post.seeInSteps": {
    en: "See it in steps",
    es: "Verlo en pasos",
    zh: "分步查看",
  },
  "debate.post.noReplies": {
    en: "No one has responded yet.",
    es: "Nadie ha respondido todavía.",
    zh: "还没有人回应。",
  },
  "debate.post.noRepliesBody": {
    en: "Challenge it, back it up, ask for proof or add a condition below.",
    es: "Cuestiónalo, respáldalo, pide pruebas o añade una condición abajo.",
    zh: "可以在下方质疑、支持、要求证据或加一个条件。",
  },
  "debate.post.noRepliesYours": {
    en: "When someone responds, it shows up here.",
    es: "Cuando alguien responda, aparecerá aquí.",
    zh: "有人回应时会显示在这里。",
  },
  "debate.steps.title": {
    en: {
      one: "The argument in {count} step",
      other: "The argument in {count} steps",
    },
    es: {
      one: "El argumento en {count} paso",
      other: "El argumento en {count} pasos",
    },
    zh: { one: "这个论点分 {count} 步", other: "这个论点分 {count} 步" },
  },
  "debate.steps.titleEmpty": {
    en: "The argument in steps",
    es: "El argumento en pasos",
    zh: "分步论点",
  },
  "debate.steps.byBillion": {
    en: "Worded by Billion",
    es: "Redactado por Billion",
    zh: "由 Billion 措辞",
  },
  "debate.steps.byAuthor": {
    en: "In the words of {name}",
    es: "En palabras de {name}",
    zh: "{name} 的原话",
  },
  "debate.steps.byYou": {
    en: "In your words",
    es: "En tus palabras",
    zh: "你的原话",
  },
  "debate.steps.caption": {
    en: "Billion split this into steps.",
    es: "Billion lo dividió en pasos.",
    zh: "Billion 把它拆成了几步。",
  },
  "debate.steps.linked": {
    en: {
      one: "Its own debate · {count} argument",
      other: "Its own debate · {count} arguments",
    },
    es: {
      one: "Debate propio · {count} argumento",
      other: "Debate propio · {count} argumentos",
    },
    zh: {
      one: "单独辩论 · {count} 个论点",
      other: "单独辩论 · {count} 个论点",
    },
  },
  "debate.steps.why": {
    en: "Why it applies here: “{reason}”",
    es: "Por qué aplica aquí: «{reason}»",
    zh: "为什么适用于这里：“{reason}”",
  },
  "debate.steps.unavailable": {
    en: "Billion can’t split this into steps right now.",
    es: "Billion no puede dividir esto en pasos ahora.",
    zh: "Billion 现在无法把它拆成步骤。",
  },
  "debate.steps.unavailableBody": {
    en: "You can still respond to the whole argument.",
    es: "Aún puedes responder al argumento completo.",
    zh: "你仍然可以回应整个论点。",
  },
  "debate.steps.empty": {
    en: "This argument has no steps.",
    es: "Este argumento no tiene pasos.",
    zh: "这个论点没有步骤。",
  },
  "debate.steps.splitting": {
    en: "Billion is splitting this into steps…",
    es: "Billion lo está dividiendo en pasos…",
    zh: "Billion 正在把它拆成步骤…",
  },
  "debate.step.title": {
    en: "Step {n}",
    es: "Paso {n}",
    zh: "第 {n} 步",
  },
  "debate.step.byBillion": {
    en: "Billion’s wording of one step in {whose}",
    es: "Redacción de Billion de un paso de {whose}",
    zh: "Billion 对{whose}中一步的措辞",
  },
  "debate.step.byAuthor": {
    en: "Step {n} of {whose}",
    es: "Paso {n} de {whose}",
    zh: "{whose}的第 {n} 步",
  },
  "debate.step.empty": {
    en: "No one has responded to this step yet.",
    es: "Nadie ha respondido a este paso todavía.",
    zh: "还没有人回应这一步。",
  },
  "debate.compose.dragHint": {
    en: "Drag the dots to pick the words you’re answering.",
    es: "Arrastra los puntos para elegir las palabras que respondes.",
    zh: "拖动圆点，选出你要回应的文字。",
  },
  "debate.compose.steps.discard": {
    en: "Don’t add this step",
    es: "No añadir este paso",
    zh: "不添加这一步",
  },
  "debate.compose.cancel": {
    en: "Cancel",
    es: "Cancelar",
    zh: "取消",
  },
  "debate.compose.post": {
    en: "Post",
    es: "Publicar",
    zh: "发布",
  },
  "debate.compose.posting": {
    en: "Posting",
    es: "Publicando",
    zh: "正在发布",
  },
  "debate.compose.log.limits": {
    en: "Checking you haven't hit today's post limit",
    es: "Revisando que no llegaste al límite de hoy",
    zh: "确认你没有超过今天的发帖上限",
  },
  "debate.compose.log.quote": {
    en: "Matching the words you quoted to the post",
    es: "Comparando las palabras que citaste con la publicación",
    zh: "核对你引用的文字和原帖是否一致",
  },
  "debate.compose.log.reasoning": {
    en: "Billion is reading it for gaps in the reasoning",
    es: "Billion lo está leyendo para buscar huecos en el razonamiento",
    zh: "Billion 正在检查推理中有没有漏洞",
  },
  "debate.compose.log.source": {
    en: "Finding your quote in the source",
    es: "Buscando tu cita en la fuente",
    zh: "在来源中查找你引用的内容",
  },
  "debate.compose.log.save": {
    en: "Saving your post",
    es: "Guardando tu publicación",
    zh: "正在保存你的帖子",
  },
  "debate.compose.title.argument": {
    en: "Your argument",
    es: "Tu argumento",
    zh: "你的论点",
  },
  "debate.compose.stepOf": {
    en: "{argument}, step {n}",
    es: "{argument}, paso {n}",
    zh: "{argument}，第 {n} 步",
  },
  "debate.compose.placeholder.challenge": {
    en: "Say why these words are wrong.",
    es: "Di por qué estas palabras están mal.",
    zh: "说说这些话为什么不对。",
  },
  "debate.compose.placeholder.back_up": {
    en: "Add what supports these words.",
    es: "Añade lo que respalda estas palabras.",
    zh: "补充支持这些话的内容。",
  },
  "debate.compose.placeholder.ask_proof": {
    en: "Ask what would show this is true.",
    es: "Pregunta qué demostraría que es cierto.",
    zh: "问问什么能证明这是真的。",
  },
  "debate.compose.placeholder.condition": {
    en: "Say when this holds and when it doesn’t.",
    es: "Di cuándo se cumple y cuándo no.",
    zh: "说说这在什么情况下成立，什么情况下不成立。",
  },
  "debate.compose.placeholder.proof": {
    en: "Show where this comes from.",
    es: "Muestra de dónde sale esto.",
    zh: "说明这来自哪里。",
  },
  "debate.compose.placeholder.argument": {
    en: "Make your case in plain words.",
    es: "Expón tu caso con palabras sencillas.",
    zh: "用简单的话说出你的理由。",
  },
  "debate.compose.quoteSource": {
    en: "Quote a source",
    es: "Citar una fuente",
    zh: "引用来源",
  },
  "debate.compose.sourceChange": {
    en: "tap to change",
    es: "toca para cambiar",
    zh: "点按更改",
  },
  "debate.compose.sourceRemove": {
    en: "Remove the source",
    es: "Quitar la fuente",
    zh: "移除来源",
  },
  "debate.compose.sourceA11y": {
    en: "Quoted source from {label}. Change it",
    es: "Fuente citada de {label}. Cambiarla",
    zh: "引用自 {label}。点按更改",
  },
  "debate.compose.suggests": {
    en: "Billion suggests:",
    es: "Billion sugiere:",
    zh: "Billion 建议：",
  },
  "debate.compose.closeSuggestion": {
    en: "Close the suggestion",
    es: "Cerrar la sugerencia",
    zh: "关闭建议",
  },
  "debate.compose.moveToStep": {
    en: "Move to step {n}",
    es: "Mover al paso {n}",
    zh: "移到第 {n} 步",
  },
  "debate.compose.kindA11y": {
    en: "Kind of response: {verb}. Change it",
    es: "Tipo de respuesta: {verb}. Cambiarlo",
    zh: "回应类型：{verb}。点按更改",
  },
  "debate.compose.left": {
    en: { one: "{count} character left", other: "{count} characters left" },
    es: { one: "Queda {count} carácter", other: "Quedan {count} caracteres" },
    zh: { one: "还剩 {count} 个字符", other: "还剩 {count} 个字符" },
  },
  "debate.compose.discardTitle": {
    en: "Discard this draft?",
    es: "¿Descartar este borrador?",
    zh: "放弃这份草稿？",
  },
  "debate.compose.discard": {
    en: "Discard",
    es: "Descartar",
    zh: "放弃",
  },
  "debate.compose.keep": {
    en: "Keep writing",
    es: "Seguir escribiendo",
    zh: "继续写",
  },
  "debate.compose.quoteA11y": {
    en: "Words you’re answering: {words}",
    es: "Palabras que respondes: {words}",
    zh: "你回应的文字：{words}",
  },
  "debate.compose.quoteHint": {
    en: "Drag the handles or tap a word to choose the words you answer.",
    es: "Arrastra los marcadores o toca una palabra para elegir lo que respondes.",
    zh: "拖动标记或点按词语，选择你要回应的文字。",
  },
  "debate.compose.quoteMore": {
    en: "Include one more word",
    es: "Incluir una palabra más",
    zh: "多选一个词",
  },
  "debate.compose.quoteFewer": {
    en: "Include one word fewer",
    es: "Incluir una palabra menos",
    zh: "少选一个词",
  },
  "debate.compose.quoteStartEarlier": {
    en: "Start one word earlier",
    es: "Empezar una palabra antes",
    zh: "从前一个词开始",
  },
  "debate.compose.quoteStartLater": {
    en: "Start one word later",
    es: "Empezar una palabra después",
    zh: "从后一个词开始",
  },
  "debate.compose.side.title": {
    en: "Which side does it argue?",
    es: "¿Qué lado defiende?",
    zh: "它支持哪一方？",
  },
  "debate.compose.side.yesOn": {
    en: "Yes on {number}",
    es: "Sí a la {number}",
    zh: "支持 {number} 号",
  },
  "debate.compose.side.noOn": {
    en: "No on {number}",
    es: "No a la {number}",
    zh: "反对 {number} 号",
  },
  "debate.compose.side.yes": {
    en: "Yes",
    es: "Sí",
    zh: "支持",
  },
  "debate.compose.side.no": {
    en: "No",
    es: "No",
    zh: "反对",
  },
  "debate.compose.side.neither": {
    en: "Neither",
    es: "Ninguno",
    zh: "都不是",
  },
  "debate.compose.steps.title": {
    en: "Steps (optional)",
    es: "Pasos (opcional)",
    zh: "步骤（可选）",
  },
  "debate.compose.steps.hint": {
    en: "Break your argument into the steps it takes. People can answer each one.",
    es: "Divide tu argumento en sus pasos. La gente puede responder a cada uno.",
    zh: "把论点拆成几步，别人可以逐步回应。",
  },
  "debate.compose.steps.add": {
    en: "Add a step",
    es: "Añadir un paso",
    zh: "添加一步",
  },
  "debate.compose.steps.addN": {
    en: "Add step {n}",
    es: "Añadir el paso {n}",
    zh: "添加第 {n} 步",
  },
  "debate.compose.steps.remove": {
    en: "Remove step {n}",
    es: "Quitar el paso {n}",
    zh: "移除第 {n} 步",
  },
  "debate.compose.steps.write": {
    en: "Write a step",
    es: "Escribir un paso",
    zh: "写一步",
  },
  "debate.compose.steps.useDebate": {
    en: "Use another debate",
    es: "Usar otro debate",
    zh: "使用另一场辩论",
  },
  "debate.compose.steps.textPlaceholder": {
    en: "One idea your argument needs",
    es: "Una idea que tu argumento necesita",
    zh: "你的论点需要的一个观点",
  },
  "debate.compose.steps.search": {
    en: "Search debates",
    es: "Buscar debates",
    zh: "搜索辩论",
  },
  "debate.compose.steps.none": {
    en: "No debates match.",
    es: "Ningún debate coincide.",
    zh: "没有匹配的辩论。",
  },
  "debate.compose.steps.args": {
    en: { one: "{count} argument", other: "{count} arguments" },
    es: { one: "{count} argumento", other: "{count} argumentos" },
    zh: { one: "{count} 个论点", other: "{count} 个论点" },
  },
  "debate.compose.steps.usedIn": {
    en: { one: "used in {count} debate", other: "used in {count} debates" },
    es: { one: "usado en {count} debate", other: "usado en {count} debates" },
    zh: { one: "用于 {count} 场辩论", other: "用于 {count} 场辩论" },
  },
  "debate.compose.steps.willRead": {
    en: "Your step {n} will read:",
    es: "Tu paso {n} dirá:",
    zh: "你的第 {n} 步将显示为：",
  },
  "debate.compose.steps.why": {
    en: "Why does it apply here?",
    es: "¿Por qué aplica aquí?",
    zh: "为什么适用于这里？",
  },
  "debate.compose.steps.whyPlaceholder": {
    en: "Say how this debate’s question bears on this one.",
    es: "Explica cómo la pregunta de ese debate afecta a esta.",
    zh: "说说那场辩论的问题和这里有什么关系。",
  },
  "debate.compose.framework.title": {
    en: "Reasoning from (optional)",
    es: "Razonando desde (opcional)",
    zh: "推理依据（可选）",
  },
  "debate.compose.framework.hint": {
    en: "Name the way of reasoning your argument rests on. It links to that way’s own debate.",
    es: "Nombra la forma de razonar en la que se basa tu argumento. Enlaza a su propio debate.",
    zh: "说明你的论点基于哪种推理方式。它会链接到那种方式自己的辩论。",
  },
  "debate.inbox.record": {
    en: "Answered {answered} of {of}",
    es: "Respondiste {answered} de {of}",
    zh: "已回应 {of} 条中的 {answered} 条",
  },
  "debate.inbox.recordWaiting": {
    en: "Answered {answered} of {of} · {waiting} waiting",
    es: "Respondiste {answered} de {of} · {waiting} pendientes",
    zh: "已回应 {of} 条中的 {answered} 条 · {waiting} 条待回应",
  },
  "debate.inbox.private": {
    en: "Only you see this record. Conceding counts as answering.",
    es: "Solo tú ves este registro. Conceder cuenta como responder.",
    zh: "只有你能看到这份记录。认输也算作回应。",
  },
  "debate.inbox.empty": {
    en: "Nothing is waiting on you.",
    es: "No tienes nada pendiente.",
    zh: "没有等你回应的内容。",
  },
  "debate.inbox.emptyBody": {
    en: "When someone challenges your post, asks for proof or adds a condition, it shows up here.",
    es: "Cuando alguien cuestione tu publicación, pida pruebas o añada una condición, aparecerá aquí.",
    zh: "有人质疑你的发言、要求证据或加条件时，会显示在这里。",
  },
  "debate.inbox.youSaid": {
    en: "You said: “{text}”",
    es: "Dijiste: «{text}»",
    zh: "你说过：“{text}”",
  },
  "debate.inbox.openA11y": {
    en: "Open your post in {context}",
    es: "Abrir tu publicación en {context}",
    zh: "在 {context} 中打开你的发言",
  },
  "debate.inbox.notes": {
    en: "Notes on your posts",
    es: "Notas sobre tus publicaciones",
    zh: "关于你发言的备注",
  },
  "debate.inbox.notesBody": {
    en: "Someone who reviewed your post crossed these. Only you see them.",
    es: "Alguien que revisó tu publicación marcó esto con una cruz. Solo tú lo ves.",
    zh: "有人审阅你的发言时给这些打了叉。只有你能看到。",
  },
  "debate.check.sourceSaysWhatItClaims": {
    en: "Its source says what it claims",
    es: "Su fuente dice lo que afirma",
    zh: "来源确实说了它所说的",
  },
  "debate.check.answersThisExactStep": {
    en: "It answers this exact step",
    es: "Responde a este paso exacto",
    zh: "它回应的正是这一步",
  },
  "debate.check.noStepSkipped": {
    en: "No step is skipped",
    es: "No se salta ningún paso",
    zh: "没有跳过任何一步",
  },
  "debate.check.arguesTheClaim": {
    en: "It argues the claim, not the person",
    es: "Discute la afirmación, no a la persona",
    zh: "它针对观点，而不是针对人",
  },
  "debate.menu.review": {
    en: "Review how it’s argued",
    es: "Revisar cómo está argumentado",
    zh: "评估它的论证方式",
  },
  "debate.menu.reviewLocked": {
    en: "Opens once you pass the skills check",
    es: "Se abre al aprobar la prueba de habilidades",
    zh: "通过技能测试后开放",
  },
  "debate.menu.report": {
    en: "Report abuse",
    es: "Denunciar abuso",
    zh: "举报滥用",
  },
  "debate.menu.reportTitle": {
    en: "What’s wrong with the post by {name}?",
    es: "¿Qué tiene de malo la publicación de {name}?",
    zh: "{name} 的发言有什么问题？",
  },
  "debate.menu.reason.abuse": {
    en: "Abuse or harassment",
    es: "Abuso o acoso",
    zh: "辱骂或骚扰",
  },
  "debate.menu.reason.private_info": {
    en: "Someone’s private information",
    es: "Información privada de alguien",
    zh: "他人的私人信息",
  },
  "debate.menu.reason.spam": {
    en: "Spam",
    es: "Spam",
    zh: "垃圾信息",
  },
  "debate.menu.remove": {
    en: "Remove your post",
    es: "Eliminar tu publicación",
    zh: "删除你的发言",
  },
  "debate.menu.removeTitle": {
    en: "Remove your post?",
    es: "¿Eliminar tu publicación?",
    zh: "删除你的发言？",
  },
  "debate.menu.removeBody": {
    en: "Your words will be gone for good. Replies to it stay.",
    es: "Tus palabras desaparecerán para siempre. Las respuestas se quedan.",
    zh: "你的文字将被永久删除。对它的回应会保留。",
  },
  "debate.menu.removeConfirm": {
    en: "Remove",
    es: "Eliminar",
    zh: "删除",
  },
  "debate.toast.conceded": {
    en: "You conceded",
    es: "Concediste",
    zh: "你已认输",
  },
  "debate.toast.posted": {
    en: "Posted",
    es: "Publicado",
    zh: "已发布",
  },
  "debate.toast.postedOnStep": {
    en: "Posted on step {n}",
    es: "Publicado en el paso {n}",
    zh: "已发布在第 {n} 步",
  },
  "debate.toast.open": {
    en: "Open",
    es: "Abrir",
    zh: "打开",
  },
  "debate.toast.removed": {
    en: "Your post was removed",
    es: "Se eliminó tu publicación",
    zh: "你的发言已删除",
  },
  "debate.toast.reported": {
    en: "Thanks. Billion will look at it.",
    es: "Gracias. Billion lo revisará.",
    zh: "谢谢。Billion 会查看。",
  },
  "debate.signIn.write": {
    en: "Sign in to respond.",
    es: "Inicia sesión para responder.",
    zh: "登录后即可回应。",
  },
  "debate.signIn.argue": {
    en: "Sign in to add your argument.",
    es: "Inicia sesión para añadir tu argumento.",
    zh: "登录后即可添加你的论点。",
  },
  "debate.signIn.mind": {
    en: "Sign in to say what changed your mind.",
    es: "Inicia sesión para decir qué te hizo cambiar de opinión.",
    zh: "登录后即可说明是什么改变了你的看法。",
  },
  "debate.signIn.report": {
    en: "Sign in to report a post.",
    es: "Inicia sesión para denunciar una publicación.",
    zh: "登录后即可举报发言。",
  },
  "debate.signIn.inbox": {
    en: "Sign in to see what’s waiting on you.",
    es: "Inicia sesión para ver lo que tienes pendiente.",
    zh: "登录后即可查看等你回应的内容。",
  },
  "debate.signIn.button": {
    en: "Sign in",
    es: "Iniciar sesión",
    zh: "登录",
  },
  "debate.problem.checkRequired": {
    en: "Pass the skills check to post this.",
    es: "Aprueba la prueba de habilidades para publicar esto.",
    zh: "通过技能测试后才能发布。",
  },
  "debate.problem.askProofCap": {
    en: "You’ve asked for proof 3 times today. You can ask again tomorrow, or pass the skills check to ask more.",
    es: "Ya pediste pruebas 3 veces hoy. Puedes volver a pedirlas mañana o aprobar la prueba de habilidades para pedir más.",
    zh: "你今天已经要求了 3 次证据。明天可以再要求，或通过技能测试来要求更多。",
  },
  "debate.problem.ownPost": {
    en: "You can’t respond to your own post that way.",
    es: "No puedes responder así a tu propia publicación.",
    zh: "你不能这样回应自己的发言。",
  },
  "debate.problem.notYours": {
    en: "Only the person who wrote it can do that.",
    es: "Solo quien lo escribió puede hacer eso.",
    zh: "只有作者本人可以这样做。",
  },
  "debate.problem.proofNotYours": {
    en: "Only the person who was asked can add proof.",
    es: "Solo la persona a quien se le pidió puede añadir pruebas.",
    zh: "只有被要求的人才能补充证据。",
  },
  "debate.problem.targetRemoved": {
    en: "That post was removed, so it can’t take responses.",
    es: "Esa publicación se eliminó, así que no admite respuestas.",
    zh: "那条发言已被删除，无法再回应。",
  },
  "debate.problem.conceded": {
    en: "That post was conceded, so it’s closed to new replies.",
    es: "Esa publicación fue concedida, así que está cerrada a nuevas respuestas.",
    zh: "那条发言已认输，不再接受新回复。",
  },
  "debate.problem.quoteMismatch": {
    en: "Those words changed. Pick the words again.",
    es: "Esas palabras cambiaron. Elígelas de nuevo.",
    zh: "那些文字已经改变。请重新选择。",
  },
  "debate.problem.privateInfo": {
    en: "Take out the phone number, email or street address first.",
    es: "Primero quita el teléfono, el correo o la dirección.",
    zh: "请先删除电话号码、电子邮件或街道地址。",
  },
  "debate.problem.stepMismatch": {
    en: "That step belongs to another argument.",
    es: "Ese paso pertenece a otro argumento.",
    zh: "那一步属于另一个论点。",
  },
  "debate.problem.partMissing": {
    en: "Those parts changed. Pick them again.",
    es: "Esas partes cambiaron. Elígelas de nuevo.",
    zh: "那些部分已经改变。请重新选择。",
  },
  "debate.problem.notFound": {
    en: "This isn’t here anymore.",
    es: "Esto ya no está aquí.",
    zh: "这里已经没有这个内容了。",
  },
  "debate.problem.offline": {
    en: "You’re offline. Billion will try again when you’re back.",
    es: "No tienes conexión. Billion lo intentará de nuevo cuando vuelvas.",
    zh: "你已离线。恢复连接后 Billion 会重试。",
  },
  "debate.problem.unreachable": {
    en: "Billion can’t be reached right now. It’ll try again.",
    es: "No se puede conectar con Billion ahora. Lo intentará de nuevo.",
    zh: "现在无法连接 Billion。它会再试一次。",
  },
  "debate.goBack": {
    en: "Go back",
    es: "Volver",
    zh: "返回",
  },
  "debate.problem.signedOut": {
    en: "Sign in to do that.",
    es: "Inicia sesión para hacer eso.",
    zh: "请先登录。",
  },
  "debate.problem.unknown": {
    en: "Something went wrong. Try again.",
    es: "Algo salió mal. Inténtalo de nuevo.",
    zh: "出了点问题。请重试。",
  },
} satisfies Catalog;
