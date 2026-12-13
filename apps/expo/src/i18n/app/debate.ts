/** Debate maps: reading, arguing, the reader’s own positions and sign-in. */
import type { Catalog } from "./types";

export const debateStrings = {
  "debate.title": {
    en: "Debate",
    es: "Debate",
    zh: "辩论",
  },
  "debate.belief": {
    en: "Belief",
    es: "Convicción",
    zh: "信念",
  },
  "debate.door": {
    en: "Debate this bill",
    es: "Debate este proyecto",
    zh: "辩论这项法案",
  },
  "debate.doorEmpty": {
    en: "Make the first argument",
    es: "Presente el primer argumento",
    zh: "提出第一个论点",
  },
  "debate.claims": {
    en: { one: "{count} claim", other: "{count} claims" },
    es: { one: "{count} afirmación", other: "{count} afirmaciones" },
    zh: "{count} 条主张",
  },
  "debate.waiting": {
    en: {
      one: "{count} awaiting an answer",
      other: "{count} awaiting an answer",
    },
    es: { one: "{count} sin respuesta", other: "{count} sin respuesta" },
    zh: "{count} 条待回应",
  },
  "debate.question": {
    en: "Should this become law?",
    es: "¿Debe convertirse en ley?",
    zh: "它应该成为法律吗？",
  },
  "debate.questionLaw": {
    en: "Should this stay law?",
    es: "¿Debe seguir siendo ley?",
    zh: "它应该继续作为法律吗？",
  },
  "debate.onlyYou": {
    en: "Only you see this",
    es: "Solo usted lo ve",
    zh: "仅你可见",
  },
  "debate.yes": {
    en: "Yes",
    es: "Sí",
    zh: "是",
  },
  "debate.no": {
    en: "No",
    es: "No",
    zh: "否",
  },
  "debate.unsure": {
    en: "Not sure",
    es: "No sé",
    zh: "不确定",
  },
  "debate.arguesYes": {
    en: "Argues yes",
    es: "Apoya el sí",
    zh: "支持“是”",
  },
  "debate.arguesNo": {
    en: "Argues no",
    es: "Apoya el no",
    zh: "支持“否”",
  },
  "debate.addReason": {
    en: "Add a reason…",
    es: "Añada una razón…",
    zh: "添加一个理由…",
  },
  "debate.backUp": {
    en: "Back it up…",
    es: "Respáldelo…",
    zh: "提供支持…",
  },
  "debate.challenges": {
    en: "Challenges",
    es: "Objeciones",
    zh: "质疑",
  },
  "debate.backing": {
    en: "Backed by",
    es: "Respaldado por",
    zh: "支持依据",
  },
  "debate.placed": {
    en: "Added by another reader",
    es: "Añadida por otra persona",
    zh: "由他人添加",
  },
  "debate.meta.unanswered": {
    en: {
      one: "{count} challenge unanswered",
      other: "{count} challenges unanswered",
    },
    es: {
      one: "{count} objeción sin respuesta",
      other: "{count} objeciones sin respuesta",
    },
    zh: "{count} 条质疑待回应",
  },
  "debate.aim.truth": {
    en: "It isn’t true",
    es: "No es cierto",
    zh: "这不属实",
  },
  "debate.aim.step": {
    en: "It doesn’t lead there",
    es: "No lleva a eso",
    zh: "推不出这个结论",
  },
  "debate.aim.source": {
    en: "Its source doesn’t show it",
    es: "Su fuente no lo demuestra",
    zh: "它的来源没有说明这一点",
  },
  "debate.status.untested": {
    en: "Not challenged yet",
    es: "Sin objeciones todavía",
    zh: "尚未被质疑",
  },
  "debate.status.holding": {
    en: "Answered every challenge",
    es: "Respondió todas las objeciones",
    zh: "已回应所有质疑",
  },
  "debate.status.unanswered": {
    en: "Challenge not answered",
    es: "Objeción sin responder",
    zh: "质疑尚未回应",
  },
  "debate.status.disputed": {
    en: "Still disputed",
    es: "Sigue en disputa",
    zh: "仍有争议",
  },
  "debate.status.given_up": {
    en: "Conceded",
    es: "Retirada",
    zh: "已放弃",
  },
  "debate.status.removed": {
    en: "Removed",
    es: "Eliminada",
    zh: "已删除",
  },
  "debate.hiddenByYou": {
    en: "Hidden by you",
    es: "Usted la ocultó",
    zh: "你已隐藏",
  },
  "debate.whatItShows": {
    en: "This shows what has been answered, not what is true.",
    es: "Muestra qué se ha respondido, no qué es verdad.",
    zh: "这里显示的是哪些已被回应，而不是什么才是对的。",
  },
  "debate.fromBill": {
    en: "From the bill · quote checked",
    es: "Del proyecto · cita verificada",
    zh: "来自法案原文 · 引文已核对",
  },
  "debate.outsideSource": {
    en: "Outside source · not checked by Billion",
    es: "Fuente externa · no verificada por Billion",
    zh: "外部来源 · Billion 未核对",
  },
  "debate.billion": {
    en: "Billion",
    es: "Billion",
    zh: "Billion",
  },
  "debate.map": {
    en: "Map",
    es: "Mapa",
    zh: "地图",
  },
  "debate.mapHint": {
    en: "Tap a circle to read it",
    es: "Toque un círculo para leerlo",
    zh: "点按圆圈阅读",
  },
  "debate.mapOpen": {
    en: "Not answered",
    es: "Sin responder",
    zh: "未回应",
  },
  "debate.close": {
    en: "Close",
    es: "Cerrar",
    zh: "关闭",
  },
  "debate.cancel": {
    en: "Cancel",
    es: "Cancelar",
    zh: "取消",
  },
  "debate.post": {
    en: "Post",
    es: "Publicar",
    zh: "发布",
  },
  "debate.posting": {
    en: "Posting…",
    es: "Publicando…",
    zh: "发布中…",
  },
  "debate.newReason": {
    en: "New reason",
    es: "Nueva razón",
    zh: "新理由",
  },
  "debate.newChallenge": {
    en: "Challenge",
    es: "Objeción",
    zh: "质疑",
  },
  "debate.newBacking": {
    en: "Back this up",
    es: "Respaldarlo",
    zh: "支持它",
  },
  "debate.placeholder.reason": {
    en: "One reason, in a sentence or two",
    es: "Una razón, en una o dos frases",
    zh: "用一两句话写一个理由",
  },
  "debate.placeholder.challenge": {
    en: "Explain in a sentence or two",
    es: "Explíquelo en una o dos frases",
    zh: "用一两句话说明",
  },
  "debate.placeholder.backing": {
    en: "Why should someone believe it?",
    es: "¿Por qué habría que creerlo?",
    zh: "为什么应该相信它？",
  },
  "debate.addQuote": {
    en: "Add a quote",
    es: "Añadir una cita",
    zh: "添加引文",
  },
  "debate.quotePlaceholder": {
    en: "Paste the exact words",
    es: "Pegue las palabras exactas",
    zh: "粘贴原文",
  },
  "debate.quoteBill": {
    en: "From the bill",
    es: "Del proyecto",
    zh: "法案原文",
  },
  "debate.quoteElsewhere": {
    en: "Another source",
    es: "Otra fuente",
    zh: "其他来源",
  },
  "debate.sourcePlaceholder": {
    en: "https://link to the source",
    es: "https://enlace a la fuente",
    zh: "来源链接 https://",
  },
  "debate.addBelief": {
    en: "This assumes…",
    es: "Esto supone…",
    zh: "它假设……",
  },
  "debate.beliefPlaceholder": {
    en: "A value you would apply to other bills too",
    es: "Un valor que aplicaría a otros proyectos",
    zh: "一个你也会用于其他法案的价值观",
  },
  "debate.beliefUses": {
    en: { one: "On {count} bill", other: "On {count} bills" },
    es: { one: "En {count} proyecto", other: "En {count} proyectos" },
    zh: "用于 {count} 项法案",
  },
  "debate.alreadySaid": {
    en: "Already on the map?",
    es: "¿Ya está en el mapa?",
    zh: "地图上已经有了？",
  },
  "debate.useThis": {
    en: "Use it here",
    es: "Usarla aquí",
    zh: "用在这里",
  },
  "debate.giveUp": {
    en: "Concede",
    es: "Retirar",
    zh: "放弃",
  },
  "debate.giveUpTitle": {
    en: "Which reply are you conceding to?",
    es: "¿Ante qué respuesta se retira?",
    zh: "你是因哪条回复而放弃？",
  },
  "debate.giveUpBody": {
    en: "Saying so openly counts in your favor.",
    es: "Decirlo abiertamente cuenta a su favor.",
    zh: "公开承认会为你加分。",
  },
  "debate.giveUpOther": {
    en: "None of these",
    es: "Ninguna de estas",
    zh: "都不是",
  },
  "debate.more": {
    en: "More options",
    es: "Más opciones",
    zh: "更多选项",
  },
  "debate.report": {
    en: "Report",
    es: "Denunciar",
    zh: "举报",
  },
  "debate.reportWhy": {
    en: "Why are you reporting this?",
    es: "¿Por qué lo denuncia?",
    zh: "举报原因是什么？",
  },
  "debate.report.abuse": {
    en: "Abuse or hate",
    es: "Abuso u odio",
    zh: "辱骂或仇恨",
  },
  "debate.report.spam": {
    en: "Spam",
    es: "Spam",
    zh: "垃圾信息",
  },
  "debate.report.false": {
    en: "Made-up source or fact",
    es: "Fuente o dato inventado",
    zh: "虚构来源或事实",
  },
  "debate.report.other": {
    en: "Something else",
    es: "Otra cosa",
    zh: "其他",
  },
  "debate.reported": {
    en: "Reported. It is hidden for you.",
    es: "Denunciado. Ya no lo verá.",
    zh: "已举报，你将不再看到它。",
  },
  "debate.block": {
    en: "Block this person",
    es: "Bloquear a esta persona",
    zh: "屏蔽此人",
  },
  "debate.delete": {
    en: "Delete my claim",
    es: "Eliminar mi afirmación",
    zh: "删除我的主张",
  },
  "debate.deleteBody": {
    en: "The words are erased. Replies stay.",
    es: "Se borra el texto. Las respuestas permanecen.",
    zh: "文字将被删除，回应保留。",
  },
  "debate.record": {
    en: "Track record",
    es: "Trayectoria",
    zh: "记录",
  },
  "debate.record.answered": {
    en: "Challenges answered",
    es: "Objeciones respondidas",
    zh: "已回应的质疑",
  },
  "debate.record.of": {
    en: "{answered} of {total}",
    es: "{answered} de {total}",
    zh: "{answered}/{total}",
  },
  "debate.record.quotes": {
    en: "Quotes checked",
    es: "Citas verificadas",
    zh: "已核对引文",
  },
  "debate.record.minds": {
    en: "Minds changed",
    es: "Opiniones cambiadas",
    zh: "改变他人看法",
  },
  "debate.record.gaveUp": {
    en: "Claims conceded openly",
    es: "Afirmaciones retiradas abiertamente",
    zh: "公开放弃的主张",
  },
  "debate.record.consistency": {
    en: "Consistency",
    es: "Coherencia",
    zh: "一致性",
  },
  "debate.record.consistent": {
    en: "No clashes",
    es: "Sin choques",
    zh: "无冲突",
  },
  "debate.record.clashes": {
    en: { one: "{count} clash", other: "{count} clashes" },
    es: { one: "{count} choque", other: "{count} choques" },
    zh: "{count} 处冲突",
  },
  "debate.record.tooFew": {
    en: "Not enough yet",
    es: "Aún no hay datos",
    zh: "数据不足",
  },
  "debate.record.note": {
    en: "A record never outranks a better-tested claim. It only separates claims that are level.",
    es: "La trayectoria nunca supera a una afirmación mejor probada. Solo desempata.",
    zh: "个人记录不会超过经过更多检验的主张，只在两者相当时起作用。",
  },
  "debate.short.answered": {
    en: "Answered {answered} of {total} challenges",
    es: "Respondió {answered} de {total} objeciones",
    zh: "已回应 {answered}/{total} 条质疑",
  },
  "debate.short.quotes": {
    en: { one: "{count} checked quote", other: "{count} checked quotes" },
    es: { one: "{count} cita verificada", other: "{count} citas verificadas" },
    zh: "{count} 条已核对引文",
  },
  "debate.short.consistent": {
    en: "consistent",
    es: "coherente",
    zh: "前后一致",
  },
  "debate.short.new": {
    en: "New here",
    es: "Nuevo aquí",
    zh: "新成员",
  },
  "debate.thinking": {
    en: "Your thinking",
    es: "Su razonamiento",
    zh: "你的思路",
  },
  "debate.clashes": {
    en: "Your picks disagree",
    es: "Sus elecciones se contradicen",
    zh: "你的选择互相矛盾",
  },
  "debate.clash.youHold": {
    en: "You agreed with this",
    es: "Estuvo de acuerdo con esto",
    zh: "你赞同了这条",
  },
  "debate.clash.youSaid": {
    en: "But you answered {answer}.",
    es: "Pero usted respondió {answer}.",
    zh: "但你的回答是“{answer}”。",
  },
  "debate.clash.dropFirst": {
    en: "Unpick the first",
    es: "Quitar la primera",
    zh: "取消第一条",
  },
  "debate.clash.dropSecond": {
    en: "Unpick the second",
    es: "Quitar la segunda",
    zh: "取消第二条",
  },
  "debate.clash.dropBelief": {
    en: "Unpick the belief",
    es: "Quitar la creencia",
    zh: "取消这条信念",
  },
  "debate.clash.changeAnswer": {
    en: "Revisit my answer",
    es: "Revisar mi respuesta",
    zh: "重新考虑回答",
  },
  "debate.clash.explain": {
    en: "Explain why both fit",
    es: "Explicar por qué encajan",
    zh: "解释为何不矛盾",
  },
  "debate.clash.explainPlaceholder": {
    en: "Why is it different here?",
    es: "¿Por qué aquí es distinto?",
    zh: "为什么这里不一样？",
  },
  "debate.clash.explained": {
    en: "Your explanation",
    es: "Su explicación",
    zh: "你的说明",
  },
  "debate.save": {
    en: "Save",
    es: "Guardar",
    zh: "保存",
  },
  "debate.beliefs": {
    en: "Beliefs you agree with",
    es: "Creencias que comparte",
    zh: "你认同的信念",
  },
  "debate.answers": {
    en: "Your answers",
    es: "Sus respuestas",
    zh: "你的回答",
  },
  "debate.account": {
    en: "Account",
    es: "Cuenta",
    zh: "账户",
  },
  "debate.editName": {
    en: "Change your name",
    es: "Cambiar su nombre",
    zh: "修改名称",
  },
  "debate.blocked": {
    en: "Blocked people",
    es: "Personas bloqueadas",
    zh: "已屏蔽的人",
  },
  "debate.unblock": {
    en: "Unblock",
    es: "Desbloquear",
    zh: "解除屏蔽",
  },
  "debate.signOut": {
    en: "Sign out",
    es: "Cerrar sesión",
    zh: "退出登录",
  },
  "debate.deleteAccount": {
    en: "Delete account",
    es: "Eliminar cuenta",
    zh: "删除账户",
  },
  "debate.deleteAccountBody": {
    en: "This erases your account, your claims’ words and your positions. It cannot be undone.",
    es: "Se borran su cuenta, el texto de sus afirmaciones y sus posturas. No se puede deshacer.",
    zh: "这将删除你的账户、主张内容和立场，且无法撤销。",
  },
  "debate.join.title": {
    en: "Join the debate",
    es: "Únase al debate",
    zh: "加入辩论",
  },
  "debate.join.body": {
    en: "Reading is open to everyone. To argue, sign in with your email.",
    es: "Leer es libre. Para debatir, entre con su correo.",
    zh: "任何人都可以阅读。参与辩论需用邮箱登录。",
  },
  "debate.join.email": {
    en: "Email address",
    es: "Correo electrónico",
    zh: "邮箱地址",
  },
  "debate.join.send": {
    en: "Email me a code",
    es: "Enviarme un código",
    zh: "发送验证码",
  },
  "debate.join.codeTitle": {
    en: "Check your email",
    es: "Revise su correo",
    zh: "查看邮箱",
  },
  "debate.join.codeBody": {
    en: "Enter the 6-digit code sent to {email}.",
    es: "Escriba el código de 6 dígitos enviado a {email}.",
    zh: "输入发送至 {email} 的 6 位验证码。",
  },
  "debate.join.code": {
    en: "6-digit code",
    es: "Código de 6 dígitos",
    zh: "6 位验证码",
  },
  "debate.join.verify": {
    en: "Continue",
    es: "Continuar",
    zh: "继续",
  },
  "debate.join.back": {
    en: "Use another email",
    es: "Usar otro correo",
    zh: "换一个邮箱",
  },
  "debate.join.nameTitle": {
    en: "Choose your name",
    es: "Elija su nombre",
    zh: "选择名称",
  },
  "debate.join.name": {
    en: "Name others will see",
    es: "Nombre visible",
    zh: "公开显示的名称",
  },
  "debate.join.seen": {
    en: "Others see your name, claims and record, including how many positions clash. The rest stays private.",
    es: "Los demás ven su nombre, afirmaciones y trayectoria, incluido cuántas posturas chocan. Lo demás es privado.",
    zh: "他人可见你的名称、主张和记录（含冲突立场的数量）。其余信息保密。",
  },
  "debate.join.agree": {
    en: "I am 13 or older. I will argue with ideas, not people.",
    es: "Tengo 13 años o más. Discutiré ideas, no personas.",
    zh: "我已年满 13 岁，并承诺对事不对人。",
  },
  "debate.join.finish": {
    en: "Start debating",
    es: "Empezar a debatir",
    zh: "开始辩论",
  },
  "debate.join.emailFailed": {
    en: "We could not send the code. Check the address and try again.",
    es: "No pudimos enviar el código. Revise la dirección.",
    zh: "验证码发送失败，请检查邮箱后重试。",
  },
  "debate.join.codeFailed": {
    en: "That code did not work. Request a new one.",
    es: "Ese código no sirvió. Pida uno nuevo.",
    zh: "验证码无效，请重新获取。",
  },
  "debate.loadFailed": {
    en: "The debate did not load.",
    es: "No se cargó el debate.",
    zh: "辩论加载失败。",
  },
  "debate.retry": {
    en: "Try again",
    es: "Reintentar",
    zh: "重试",
  },
  "debate.error.closed": {
    en: "Debates are not open yet.",
    es: "Los debates aún no están abiertos.",
    zh: "辩论功能尚未开放。",
  },
  "debate.error.profile_required": {
    en: "Choose a name first.",
    es: "Primero elija un nombre.",
    zh: "请先选择名称。",
  },
  "debate.error.name_invalid": {
    en: "Use 2 to 24 letters or numbers.",
    es: "Use de 2 a 24 letras o números.",
    zh: "请使用 2 至 24 个字母或数字。",
  },
  "debate.error.name_taken": {
    en: "That name is taken.",
    es: "Ese nombre ya existe.",
    zh: "该名称已被使用。",
  },
  "debate.error.empty": {
    en: "Write something first.",
    es: "Escriba algo primero.",
    zh: "请先填写内容。",
  },
  "debate.error.too_long": {
    en: "That is too long for one claim.",
    es: "Es demasiado largo para una afirmación.",
    zh: "内容过长。",
  },
  "debate.error.too_many_links": {
    en: "Put links in the source field.",
    es: "Ponga los enlaces en el campo de fuente.",
    zh: "请将链接填在来源栏。",
  },
  "debate.error.slow_down": {
    en: "Slow down a little, then try again.",
    es: "Vaya más despacio e inténtelo de nuevo.",
    zh: "操作太快，请稍后再试。",
  },
  "debate.error.duplicate": {
    en: "You have already written that.",
    es: "Ya ha escrito eso.",
    zh: "你已经写过这条。",
  },
  "debate.error.claim_unavailable": {
    en: "That claim is no longer available.",
    es: "Esa afirmación ya no está disponible.",
    zh: "该主张已不可用。",
  },
  "debate.error.own_claim": {
    en: "You cannot do that to your own claim.",
    es: "No puede hacer eso con lo suyo.",
    zh: "不能对自己的主张进行此操作。",
  },
  "debate.error.not_yours": {
    en: "Only its author can do that.",
    es: "Solo su autor puede hacerlo.",
    zh: "仅作者可操作。",
  },
  "debate.error.already_linked": {
    en: "It is already used there.",
    es: "Ya se usa ahí.",
    zh: "那里已经使用了它。",
  },
  "debate.error.already_challenged": {
    en: "You already have a challenge open here.",
    es: "Ya tiene una objeción abierta aquí.",
    zh: "你在此处已有一条质疑。",
  },
  "debate.error.quote_length": {
    en: "A quote needs 12 to 500 characters.",
    es: "La cita necesita de 12 a 500 caracteres.",
    zh: "引文需 12 至 500 个字符。",
  },
  "debate.error.quote_not_found": {
    en: "Those words are not in the bill. Copy them exactly.",
    es: "Esas palabras no están en el proyecto. Cópielas tal cual.",
    zh: "法案中没有这段文字，请逐字复制。",
  },
  "debate.error.bad_source": {
    en: "Use a full https:// link.",
    es: "Use un enlace https:// completo.",
    zh: "请填写完整的 https:// 链接。",
  },
  "debate.error.unknown": {
    en: "That did not work. Try again.",
    es: "No funcionó. Inténtelo de nuevo.",
    zh: "操作失败，请重试。",
  },
  "debate.claim": {
    en: "Claim",
    es: "Afirmación",
    zh: "主张",
  },
  "debate.all": {
    en: "All",
    es: "Todo",
    zh: "全部",
  },
  "debate.tabYes": {
    en: "For yes",
    es: "A favor",
    zh: "支持",
  },
  "debate.tabNo": {
    en: "For no",
    es: "En contra",
    zh: "反对",
  },
  "debate.emptyTitle": {
    en: "No one has argued this yet",
    es: "Nadie lo ha debatido todavía",
    zh: "还没有人辩论",
  },
  "debate.emptyBody": {
    en: "Start with one reason. Others can test it.",
    es: "Empiece con una razón. Otros podrán ponerla a prueba.",
    zh: "先提出一个理由，让别人来检验。",
  },
  "debate.emptySide": {
    en: "No reasons here yet",
    es: "Aún no hay razones aquí",
    zh: "这里还没有理由",
  },
  "debate.challengeThis": {
    en: "Challenge this…",
    es: "Cuestione esto…",
    zh: "质疑这一点…",
  },
  "debate.restsOn": {
    en: "This assumes",
    es: "Esto supone",
    zh: "它假设",
  },
  "debate.now": {
    en: "now",
    es: "ahora",
    zh: "刚刚",
  },
  "debate.mapTitle": {
    en: "The whole debate",
    es: "Todo el debate",
    zh: "辩论全貌",
  },
  "debate.mapChallenge": {
    en: "Challenges",
    es: "Cuestiona",
    zh: "质疑",
  },
  "debate.mapBacks": {
    en: "Backs up",
    es: "Respalda",
    zh: "支持",
  },
  "debate.open": {
    en: "Open",
    es: "Abrir",
    zh: "打开",
  },
  "debate.pickSide": {
    en: "Which answer does it argue for?",
    es: "¿Qué respuesta apoya?",
    zh: "它支持哪个回答？",
  },
  "debate.pickAim": {
    en: "What’s wrong with it?",
    es: "¿Qué falla?",
    zh: "它哪里有问题？",
  },
  "debate.quoteBillNote": {
    en: "We check it matches the bill word for word.",
    es: "Comprobamos que coincida palabra por palabra.",
    zh: "我们会逐字核对是否与法案一致。",
  },
  "debate.rule": {
    en: "One idea. Argue with the idea, not the person.",
    es: "Una idea. Discuta la idea, no a la persona.",
    zh: "一次一个观点。对事不对人。",
  },
  "debate.clash.andAlso": {
    en: "But also with this reply against it",
    es: "Pero también con esta réplica en contra",
    zh: "但也赞同了这条反驳",
  },
  "debate.clash.argues": {
    en: "On {bill} it argues {answer}:",
    es: "En {bill} apoya el {answer}:",
    zh: "在 {bill} 上，它支持“{answer}”：",
  },
  "debate.minutes": {
    en: "{count}m",
    es: "{count} min",
    zh: "{count}分钟",
  },
  "debate.hours": {
    en: "{count}h",
    es: "{count} h",
    zh: "{count}小时",
  },
  "debate.days": {
    en: "{count}d",
    es: "{count} d",
    zh: "{count}天",
  },
  "debate.replies": {
    en: { one: "{count} reply", other: "{count} replies" },
    es: { one: "{count} respuesta", other: "{count} respuestas" },
    zh: "{count} 条回复",
  },
  "debate.agree": {
    en: "Agree",
    es: "De acuerdo",
    zh: "认同",
  },
  "debate.youAgree": {
    en: "You agree",
    es: "Está de acuerdo",
    zh: "你已认同",
  },
  "debate.disagree": {
    en: "Disagree",
    es: "En desacuerdo",
    zh: "不认同",
  },
  "debate.youDisagree": {
    en: "You disagree",
    es: "No está de acuerdo",
    zh: "你不认同",
  },
  "debate.reply": {
    en: "Reply",
    es: "Responder",
    zh: "回复",
  },
  "debate.replyTo": {
    en: "Reply to {name}",
    es: "Responder a {name}",
    zh: "回复 {name}",
  },
  "debate.reply.support": {
    en: "Back this up",
    es: "Respaldarlo",
    zh: "支持它",
  },
  "debate.reply.challenge": {
    en: "Challenge this",
    es: "Cuestionarlo",
    zh: "质疑它",
  },
  "debate.back": {
    en: "Back",
    es: "Atrás",
    zh: "返回",
  },
  "debate.signInToDebate": {
    en: "Sign in to join debates",
    es: "Inicie sesión para debatir",
    zh: "登录后参与辩论",
  },
  "debate.homeTitle": {
    en: "Debates",
    es: "Debates",
    zh: "辩论",
  },
  "debate.homeOne": {
    en: "{name} is weighing in",
    es: "{name} está opinando",
    zh: "{name} 正在参与讨论",
  },
  "debate.homeMany": {
    en: "{name} and others are weighing in",
    es: "{name} y otras personas están opinando",
    zh: "{name} 等人正在参与讨论",
  },
  "debate.addChart": {
    en: "Compare two numbers",
    es: "Comparar dos números",
    zh: "对比两个数字",
  },
  "debate.addPoll": {
    en: "Add a poll",
    es: "Añadir una encuesta",
    zh: "添加投票",
  },
  "debate.chart.title": {
    en: "What are you comparing?",
    es: "¿Qué compara?",
    zh: "对比什么？",
  },
  "debate.chart.label": {
    en: "Label",
    es: "Etiqueta",
    zh: "标签",
  },
  "debate.chart.value": {
    en: "Number",
    es: "Número",
    zh: "数值",
  },
  "debate.chart.unit": {
    en: "Unit, such as %",
    es: "Unidad, como %",
    zh: "单位，如 %",
  },
  "debate.chart.source": {
    en: "Link to the source (https)",
    es: "Enlace a la fuente (https)",
    zh: "来源链接（https）",
  },
  "debate.poll.option": {
    en: "Choice {number}",
    es: "Opción {number}",
    zh: "选项 {number}",
  },
  "debate.poll.addOption": {
    en: "Add a choice",
    es: "Añadir una opción",
    zh: "添加选项",
  },
  "debate.poll.note": {
    en: "Results show after a reader chooses. Polls never change which arguments hold up.",
    es: "Los resultados se ven tras elegir. Las encuestas no cambian qué argumentos se sostienen.",
    zh: "选择后可见结果。投票不影响论点是否成立。",
  },
  "debate.error.bad_attachment": {
    en: "Give each choice or bar its own name.",
    es: "Dé un nombre distinto a cada opción o barra.",
    zh: "每个选项或栏目请使用不同名称。",
  },
  "debate.chart.unchecked": {
    en: "not checked",
    es: "sin verificar",
    zh: "未经核实",
  },
  "debate.record.none": {
    en: "None yet",
    es: "Aún ninguna",
    zh: "暂无",
  },
  "debate.openQuestion": {
    en: "Open question",
    es: "Pregunta abierta",
    zh: "未解问题",
  },
  "debate.billText": {
    en: "Bill text",
    es: "Texto del proyecto",
    zh: "法案原文",
  },
  "debate.findInBill": {
    en: "Find words in the bill",
    es: "Buscar en el proyecto",
    zh: "在法案中查找",
  },
  "debate.reply.supportHint": {
    en: "Add a reason or proof that backs it up",
    es: "Añada una razón o prueba a favor",
    zh: "补充支持它的理由或证据",
  },
  "debate.reply.challengeHint": {
    en: "Say what is wrong with it",
    es: "Diga qué está mal",
    zh: "指出它哪里有问题",
  },
  "debate.turn.title": {
    en: "Your turn",
    es: "Su turno",
    zh: "轮到你了",
  },
  "debate.turn.yours": {
    en: "You said: “{body}”",
    es: "Usted dijo: «{body}»",
    zh: "你说：“{body}”",
  },
  "debate.intro.skip": {
    en: "Skip",
    es: "Omitir",
    zh: "跳过",
  },
  "debate.intro.next": {
    en: "Next",
    es: "Siguiente",
    zh: "下一步",
  },
  "debate.intro.start": {
    en: "Start debating",
    es: "Empezar a debatir",
    zh: "开始辩论",
  },
  "debate.intro.ribbon": {
    en: "MAKE YOUR CASE",
    es: "DÉ SUS RAZONES",
    zh: "说出你的理由",
  },
  "debate.intro.case": {
    en: "Make your case",
    es: "Dé sus razones",
    zh: "说出你的理由",
  },
  "debate.intro.caseNote": {
    en: "Every bill has a question: should it become law?",
    es: "Cada proyecto plantea una pregunta: ¿debe ser ley?",
    zh: "每项法案都有一个问题：它应该成为法律吗？",
  },
  "debate.intro.you": {
    en: "Show up as you",
    es: "Preséntese como es",
    zh: "以你的名义参与",
  },
  "debate.intro.youNote": {
    en: "Choose a name, and a character to be your picture.",
    es: "Elija un nombre y un personaje como su imagen.",
    zh: "起一个名字，再选一个角色作头像。",
  },
  "debate.intro.test": {
    en: "Test every reason",
    es: "Ponga a prueba cada razón",
    zh: "检验每一个理由",
  },
  "debate.intro.testNote": {
    en: "Back up what holds. Challenge what doesn’t. No likes decide it.",
    es: "Respalde lo que se sostiene y cuestione lo que no. No deciden los «me gusta».",
    zh: "支持站得住的，质疑站不住的。胜负不看点赞。",
  },
  "debate.intro.proof": {
    en: "Show your proof",
    es: "Muestre sus pruebas",
    zh: "拿出依据",
  },
  "debate.intro.proofNote": {
    en: "Quote the bill and it is checked word for word. Links are marked unchecked.",
    es: "Cite el proyecto y se comprueba palabra por palabra. Los enlaces figuran sin verificar.",
    zh: "引用法案原文会逐字核对；链接会标明未经核实。",
  },
  "debate.intro.sampleClaim": {
    en: "One national rule could replace stronger state laws.",
    es: "Una norma nacional podría sustituir leyes estatales más estrictas.",
    zh: "一部全国性法规可能取代更严格的州法律。",
  },
  "debate.intro.sampleReply": {
    en: "Nothing in the text shown says it replaces them.",
    es: "Nada en el texto mostrado dice que las sustituya.",
    zh: "所示条文并未说它会取代这些法律。",
  },
  "debate.intro.sampleProof": {
    en: "People get a right to see and delete their data.",
    es: "Las personas obtienen derecho a ver y borrar sus datos.",
    zh: "人们有权查看并删除自己的数据。",
  },
  "debate.intro.sampleChallenge": {
    en: "Silence isn’t the same as keeping them.",
    es: "Callar no es lo mismo que conservarlas.",
    zh: "没有提到并不等于保留。",
  },
  "debate.intro.sampleBill": {
    en: "A covered entity shall provide an individual with the right to access and delete personal data.",
    es: "Toda entidad obligada dará a cada persona el derecho a ver y borrar sus datos personales.",
    zh: "受规管实体应赋予个人查阅和删除其个人数据的权利。",
  },
  "debate.picture.change": {
    en: "Change your picture",
    es: "Cambiar su imagen",
    zh: "更换头像",
  },
  "debate.picture.choice": {
    en: "Picture {number} of {total}",
    es: "Imagen {number} de {total}",
    zh: "头像 {number}／{total}",
  },
  "debate.aim.assumes": {
    en: "It assumes something",
    es: "Da algo por supuesto",
    zh: "它预设了前提",
  },
  "debate.placeholder.assumption": {
    en: "It takes for granted that…",
    es: "Da por hecho que…",
    zh: "它默认……",
  },
  "debate.reply.condition": {
    en: "Add a condition",
    es: "Añadir una condición",
    zh: "添加一个条件",
  },
  "debate.reply.conditionHint": {
    en: "Say when this holds",
    es: "Diga cuándo vale",
    zh: "说明它在什么情况下成立",
  },
  "debate.placeholder.condition": {
    en: "This holds only if…",
    es: "Esto vale solo si…",
    zh: "只有当……时才成立",
  },
  "debate.conditions": {
    en: "Conditions",
    es: "Condiciones",
    zh: "条件",
  },
  "debate.reply.proof": {
    en: "Ask for proof",
    es: "Pedir pruebas",
    zh: "要求提供依据",
  },
  "debate.reply.proofHint": {
    en: "Ask them to show where it says so",
    es: "Pídales que muestren dónde lo dice",
    zh: "请对方指出哪里这样写",
  },
  "debate.reply.proofStop": {
    en: "Stop asking for proof",
    es: "Dejar de pedir pruebas",
    zh: "撤回依据请求",
  },
  "debate.reply.proofStopHint": {
    en: "You asked for proof",
    es: "Usted pidió pruebas",
    zh: "你已要求提供依据",
  },
  "debate.reply.addProof": {
    en: "Add proof",
    es: "Añadir pruebas",
    zh: "补充依据",
  },
  "debate.reply.addProofHint": {
    en: "Quote the bill or link a page",
    es: "Cite el proyecto o enlace una página",
    zh: "引用法案原文或附上链接",
  },
  "debate.proofAsked": {
    en: "Proof asked",
    es: "Piden pruebas",
    zh: "待补依据",
  },
  "debate.proof.note": {
    en: "Proof can be added once, so check it before saving.",
    es: "Las pruebas solo se añaden una vez; revíselas antes de guardar.",
    zh: "依据只能补充一次，保存前请核对。",
  },
  "debate.error.has_proof": {
    en: "This already has proof.",
    es: "Esto ya tiene pruebas.",
    zh: "这条已经有依据了。",
  },
  "debate.record.public": {
    en: "Others can see this.",
    es: "Otras personas pueden verlo.",
    zh: "其他人可以看到这些。",
  },
  "debate.commonGround": {
    en: "Both sides back this",
    es: "Ambos lados lo respaldan",
    zh: "双方都认同",
  },
  "debate.you": {
    en: "You",
    es: "Usted",
    zh: "你",
  },
  "debate.did.challenged": {
    en: "challenged",
    es: "cuestionó",
    zh: "提出质疑",
  },
  "debate.did.backed_up": {
    en: "backed up",
    es: "respaldó",
    zh: "表示支持",
  },
  "debate.did.condition": {
    en: "added a condition",
    es: "añadió una condición",
    zh: "补充了条件",
  },
  "debate.did.proof": {
    en: "asked for proof",
    es: "pidió pruebas",
    zh: "要求提供依据",
  },
  "debate.onQuote": {
    en: "on “{quote}”",
    es: "sobre «{quote}»",
    zh: "针对“{quote}”",
  },
  "debate.closed": {
    en: "Closed to new replies",
    es: "Cerrado a nuevas respuestas",
    zh: "不再接受新回复",
  },
  "debate.official.yes": {
    en: "Supporters",
    es: "Partidarios",
    zh: "支持方",
  },
  "debate.official.no": {
    en: "Opponents",
    es: "Opositores",
    zh: "反对方",
  },
  "debate.turn.waitingCount": {
    en: "{count} waiting on you",
    es: { one: "{count} le espera", other: "{count} le esperan" },
    zh: "{count} 条等你回应",
  },
  "debate.turn.challenge": {
    en: "Challenge",
    es: "Cuestionar",
    zh: "质疑",
  },
  "debate.turn.concede.challenge": {
    en: "Concede my challenge",
    es: "Retirar mi objeción",
    zh: "放弃我的质疑",
  },
  "debate.turn.concede.argument": {
    en: "Concede my argument",
    es: "Retirar mi argumento",
    zh: "放弃我的论点",
  },
  "debate.turn.concede.point": {
    en: "Concede my point",
    es: "Retirar mi punto",
    zh: "放弃我的观点",
  },
  "debate.mind.button": {
    en: "Changed my mind",
    es: "Cambié de opinión",
    zh: "改变了我的看法",
  },
  "debate.mind.count": {
    en: {
      one: "{count} changed their mind",
      other: "{count} changed their mind",
    },
    es: {
      one: "{count} cambió de opinión",
      other: "{count} cambiaron de opinión",
    },
    zh: "{count} 人改变了看法",
  },
  "debate.mind.title": {
    en: "What changed your mind?",
    es: "¿Qué le hizo cambiar?",
    zh: "什么改变了你的看法？",
  },
  "debate.mind.whose": {
    en: "{name}’s post. Pick every part that did it.",
    es: "Publicación de {name}. Elija cada parte que lo logró.",
    zh: "{name} 的发言。选出起作用的每一部分。",
  },
  "debate.mind.note": {
    en: "Add a note (optional)",
    es: "Añada una nota (opcional)",
    zh: "添加说明（可选）",
  },
  "debate.mind.final": {
    en: "Others will see this, and you can’t take it back.",
    es: "Los demás lo verán y no podrá retirarlo.",
    zh: "其他人会看到，且无法撤回。",
  },
  "debate.concede.confirm": {
    en: "Concede",
    es: "Retirar",
    zh: "放弃",
  },
  "debate.concede.title.challenge": {
    en: "Concede your challenge?",
    es: "¿Retirar su objeción?",
    zh: "要放弃你的质疑吗？",
  },
  "debate.concede.title.argument": {
    en: "Concede your argument?",
    es: "¿Retirar su argumento?",
    zh: "要放弃你的论点吗？",
  },
  "debate.concede.title.point": {
    en: "Concede your point?",
    es: "¿Retirar su punto?",
    zh: "要放弃你的观点吗？",
  },
  "debate.concede.body.challenge": {
    en: {
      one: "Your challenge and the {count} reply under it stay visible, marked conceded, and close to new replies for good.",
      other:
        "Your challenge and the {count} replies under it stay visible, marked conceded, and close to new replies for good.",
    },
    es: {
      one: "Su objeción y la {count} respuesta debajo siguen visibles, marcadas como retiradas, y se cierran a nuevas respuestas para siempre.",
      other:
        "Su objeción y las {count} respuestas debajo siguen visibles, marcadas como retiradas, y se cierran a nuevas respuestas para siempre.",
    },
    zh: "你的质疑及其下的 {count} 条回复仍会显示，标记为已放弃，并永久不再接受新回复。",
  },
  "debate.concede.body.argument": {
    en: {
      one: "Your argument and the {count} reply under it stay visible, marked conceded, and close to new replies for good.",
      other:
        "Your argument and the {count} replies under it stay visible, marked conceded, and close to new replies for good.",
    },
    es: {
      one: "Su argumento y la {count} respuesta debajo siguen visibles, marcados como retirados, y se cierran a nuevas respuestas para siempre.",
      other:
        "Su argumento y las {count} respuestas debajo siguen visibles, marcados como retirados, y se cierran a nuevas respuestas para siempre.",
    },
    zh: "你的论点及其下的 {count} 条回复仍会显示，标记为已放弃，并永久不再接受新回复。",
  },
  "debate.concede.body.point": {
    en: {
      one: "Your point and the {count} reply under it stay visible, marked conceded, and close to new replies for good.",
      other:
        "Your point and the {count} replies under it stay visible, marked conceded, and close to new replies for good.",
    },
    es: {
      one: "Su punto y la {count} respuesta debajo siguen visibles, marcados como retirados, y se cierran a nuevas respuestas para siempre.",
      other:
        "Su punto y las {count} respuestas debajo siguen visibles, marcados como retirados, y se cierran a nuevas respuestas para siempre.",
    },
    zh: "你的观点及其下的 {count} 条回复仍会显示，标记为已放弃，并永久不再接受新回复。",
  },
  "debate.concede.alone.challenge": {
    en: "Your challenge stays visible, marked conceded, and closes to new replies for good.",
    es: "Su objeción sigue visible, marcada como retirada, y se cierra a nuevas respuestas para siempre.",
    zh: "你的质疑仍会显示，标记为已放弃，并永久不再接受新回复。",
  },
  "debate.concede.alone.argument": {
    en: "Your argument stays visible, marked conceded, and closes to new replies for good.",
    es: "Su argumento sigue visible, marcado como retirado, y se cierra a nuevas respuestas para siempre.",
    zh: "你的论点仍会显示，标记为已放弃，并永久不再接受新回复。",
  },
  "debate.concede.alone.point": {
    en: "Your point stays visible, marked conceded, and closes to new replies for good.",
    es: "Su punto sigue visible, marcado como retirado, y se cierra a nuevas respuestas para siempre.",
    zh: "你的观点仍会显示，标记为已放弃，并永久不再接受新回复。",
  },
  "debate.placeholder.proof": {
    en: "What should the proof show? (optional)",
    es: "¿Qué deben demostrar las pruebas? (opcional)",
    zh: "依据需要说明什么？（可选）",
  },
  "debate.quote.pick": {
    en: "Drag or tap to pick the words you’re answering.",
    es: "Arrastre o toque para marcar a qué responde.",
    zh: "拖动或点按，选出你要回应的词句。",
  },
  "debate.quote.a11y": {
    en: "Answering: {words}",
    es: "Responde a: {words}",
    zh: "回应：{words}",
  },
  "debate.quote.hint": {
    en: "Swipe up or down to quote more or fewer words",
    es: "Deslice hacia arriba o abajo para citar más o menos palabras",
    zh: "上下轻扫以增减引用的词语",
  },
  "debate.quote.more": {
    en: "Quote one more word",
    es: "Citar una palabra más",
    zh: "多引用一个词",
  },
  "debate.quote.fewer": {
    en: "Quote one word fewer",
    es: "Citar una palabra menos",
    zh: "少引用一个词",
  },
  "debate.quote.startEarlier": {
    en: "Start one word earlier",
    es: "Empezar una palabra antes",
    zh: "提前一个词开始",
  },
  "debate.quote.startLater": {
    en: "Start one word later",
    es: "Empezar una palabra después",
    zh: "推后一个词开始",
  },
  "debate.suggest.lead": {
    en: "Billion suggests:",
    es: "Billion sugiere:",
    zh: "Billion 建议：",
  },
  "debate.suggest.person": {
    en: "This talks about a person, not an idea. What is wrong with the idea?",
    es: "Esto habla de una persona, no de una idea. ¿Qué falla en la idea?",
    zh: "这是在说人，而不是观点。这个观点哪里不对？",
  },
  "debate.suggest.personNamed": {
    en: "This is about {name}, not what {name} wrote. What is wrong with the words you picked?",
    es: "Esto trata de {name}, no de lo que {name} escribió. ¿Qué falla en las palabras que eligió?",
    zh: "这是在说 {name}，而不是 {name} 写的话。你选中的那些话哪里不对？",
  },
  "debate.suggest.dismissal": {
    en: "This waves the point away without answering it. What is wrong with the point?",
    es: "Esto descarta el punto sin responderlo. ¿Qué falla en el punto?",
    zh: "这只是把观点一笔带过，没有回应它。这个观点哪里不对？",
  },
  "debate.suggest.leap": {
    en: "This calls it obvious and skips a step. What makes it true?",
    es: "Esto lo da por obvio y se salta un paso. ¿Por qué es cierto?",
    zh: "这里把结论当成理所当然，跳过了一步。为什么它成立？",
  },
  "debate.suggest.bare": {
    en: "This says it is wrong but not why. What is your reason?",
    es: "Esto dice que está mal, pero no por qué. ¿Cuál es su razón?",
    zh: "这只说了不对，没说为什么。你的理由是什么？",
  },
  "debate.suggest.dismiss": {
    en: "Dismiss suggestion",
    es: "Descartar sugerencia",
    zh: "关闭建议",
  },
  "debate.error.quote_mismatch": {
    en: "Those words are not in the post you’re answering.",
    es: "Esas palabras no están en la publicación a la que responde.",
    zh: "你回应的发言中没有这些词句。",
  },
  "debate.error.closed_to_replies": {
    en: "This thread is closed to new replies.",
    es: "Este hilo está cerrado a nuevas respuestas.",
    zh: "此讨论不再接受新回复。",
  },
  "debate.conceded.they": {
    en: "Conceded",
    es: "Retirada",
    zh: "已放弃",
  },
  "debate.conceded.you": {
    en: "You conceded",
    es: "Usted la retiró",
    zh: "你已放弃",
  },
  "debate.conceded.they.challenge": {
    en: "Conceded to {name}’s challenge",
    es: "Retirada ante la objeción de {name}",
    zh: "因 {name} 的质疑而放弃",
  },
  "debate.conceded.they.condition": {
    en: "Conceded to {name}’s condition",
    es: "Retirada ante la condición de {name}",
    zh: "因 {name} 的条件而放弃",
  },
  "debate.conceded.you.challenge": {
    en: "You conceded to {name}’s challenge",
    es: "Usted la retiró ante la objeción de {name}",
    zh: "你因 {name} 的质疑而放弃",
  },
  "debate.conceded.you.condition": {
    en: "You conceded to {name}’s condition",
    es: "Usted la retiró ante la condición de {name}",
    zh: "你因 {name} 的条件而放弃",
  },
  "debate.tool.quote": {
    en: "Source",
    es: "Fuente",
    zh: "来源",
  },
  "debate.tool.chart": {
    en: "Chart",
    es: "Gráfico",
    zh: "图表",
  },
  "debate.tool.poll": {
    en: "Poll",
    es: "Encuesta",
    zh: "投票",
  },
  "debate.mind.quotedBill": {
    en: "Bill text {name} quoted",
    es: "Texto del proyecto que citó {name}",
    zh: "{name} 引用的法案原文",
  },
  "debate.mind.quotedSource": {
    en: "Words {name} quoted",
    es: "Palabras que citó {name}",
    zh: "{name} 引用的原话",
  },
  "debate.context.yes": {
    en: "Arguing Yes on",
    es: "Defiende el sí a",
    zh: "主张“是”：",
  },
  "debate.context.no": {
    en: "Arguing No on",
    es: "Defiende el no a",
    zh: "主张“否”：",
  },
  "debate.context.challenges": {
    en: "Challenging {name}:",
    es: "Cuestiona a {name}:",
    zh: "质疑 {name}：",
  },
  "debate.context.condition": {
    en: "Adding a condition to {name}:",
    es: "Pone una condición a {name}:",
    zh: "为 {name} 补充条件：",
  },
  "debate.context.backs": {
    en: "Backing up {name}:",
    es: "Respalda a {name}:",
    zh: "支持 {name}：",
  },
  "debate.concede.means.challenge": {
    en: "You agree {name} has a point and stop defending your challenge.",
    es: "Usted reconoce que {name} tiene parte de razón y deja de defender su objeción.",
    zh: "你认可 {name} 说得有道理，不再为你的质疑辩护。",
  },
  "debate.concede.means.argument": {
    en: "You agree {name} has a point and stop defending your argument.",
    es: "Usted reconoce que {name} tiene parte de razón y deja de defender su argumento.",
    zh: "你认可 {name} 说得有道理，不再为你的论点辩护。",
  },
  "debate.concede.means.point": {
    en: "You agree {name} has a point and stop defending your point.",
    es: "Usted reconoce que {name} tiene parte de razón y deja de defender su punto.",
    zh: "你认可 {name} 说得有道理，不再为你的观点辩护。",
  },
  "debate.concede.meansAlone.challenge": {
    en: "You stop defending your challenge.",
    es: "Usted deja de defender su objeción.",
    zh: "你不再为你的质疑辩护。",
  },
  "debate.concede.meansAlone.argument": {
    en: "You stop defending your argument.",
    es: "Usted deja de defender su argumento.",
    zh: "你不再为你的论点辩护。",
  },
  "debate.concede.meansAlone.point": {
    en: "You stop defending your point.",
    es: "Usted deja de defender su punto.",
    zh: "你不再为你的观点辩护。",
  },
  "debate.concede.credit": {
    en: "{name} gets credit for changing your mind.",
    es: "{name} recibe el reconocimiento por hacerle cambiar de opinión.",
    zh: "{name} 会被记为改变了你的看法。",
  },
  "debate.mind.conceded": {
    en: "Conceded to this",
    es: "Retiró su postura ante esto",
    zh: "因这条回复放弃了自己的主张",
  },
  "debate.record.answered.hint": {
    en: "Challenges replied to, out of all received",
    es: "Objeciones contestadas, del total recibido",
    zh: "收到的质疑中已回应的数量",
  },
  "debate.record.quotes.hint": {
    en: "Quotes Billion matched to the bill’s text",
    es: "Citas que Billion comprobó en el texto del proyecto",
    zh: "Billion 已在法案原文中核对的引文",
  },
  "debate.record.minds.hint": {
    en: "People who said a post changed their mind",
    es: "Personas a quienes una publicación hizo cambiar de opinión",
    zh: "表示被帖子改变看法的人数",
  },
  "debate.record.gaveUp.hint": {
    en: "Posts given up when someone made a better point",
    es: "Publicaciones retiradas ante un argumento mejor",
    zh: "因他人说得更有道理而放弃的帖子",
  },
  "debate.record.consistency.hint": {
    en: "Whether positions on different bills agree",
    es: "Si las posturas en distintos proyectos concuerdan",
    zh: "对不同法案的立场是否一致",
  },
  "debate.mind.means": {
    en: "You now think {name} has a point.",
    es: "Ahora cree que {name} tiene parte de razón.",
    zh: "你现在认为 {name} 说得有道理。",
  },
  "debate.context.yes.past": {
    en: "Argued Yes on",
    es: "Defendió el sí a",
    zh: "曾主张“是”：",
  },
  "debate.context.no.past": {
    en: "Argued No on",
    es: "Defendió el no a",
    zh: "曾主张“否”：",
  },
  "debate.context.challenges.past": {
    en: "Challenged {name}:",
    es: "Cuestionó a {name}:",
    zh: "曾质疑 {name}：",
  },
  "debate.context.condition.past": {
    en: "Added a condition to {name}:",
    es: "Puso una condición a {name}:",
    zh: "曾为 {name} 补充条件：",
  },
  "debate.context.backs.past": {
    en: "Backed up {name}:",
    es: "Respaldó a {name}:",
    zh: "曾支持 {name}：",
  },
  "debate.record.empty": {
    en: "Your track record starts when someone replies to you.",
    es: "Su trayectoria empieza cuando alguien le responda.",
    zh: "有人回复你之后，这里才会开始记录。",
  },
} satisfies Catalog;
