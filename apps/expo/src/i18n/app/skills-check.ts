/** The skills check that unlocks challenging, backing up and arguing. */
import type { Catalog } from "./types";

export const skillsCheckStrings = {
  "skillsCheck.lock.title": {
    en: "Pass the skills check to challenge, back up or add a condition",
    es: "Aprueba la prueba de habilidades para refutar, respaldar o poner una condición",
    zh: "通过技能测验后，才能反驳、支持或补充条件",
  },
  "skillsCheck.lock.titleArgument": {
    en: "Pass the skills check to post your own argument",
    es: "Aprueba la prueba de habilidades para publicar tu propio argumento",
    zh: "通过技能测验后，才能发表你自己的论点",
  },
  "skillsCheck.lock.body": {
    en: "It checks how you argue, never what you believe. About 15 minutes.",
    es: "Mide cómo argumentas, nunca lo que crees. Unos 15 minutos.",
    zh: "它考查你如何论证，从不考查你相信什么。大约 15 分钟。",
  },
  "skillsCheck.lock.see": {
    en: "See the five skills",
    es: "Ver las cinco habilidades",
    zh: "查看五项技能",
  },
  "skillsCheck.lock.notNow": {
    en: "Not now",
    es: "Ahora no",
    zh: "以后再说",
  },
  "skillsCheck.lock.signIn": {
    en: "Sign in to take the skills check. Your answers are saved to your account.",
    es: "Inicia sesión para hacer la prueba de habilidades. Tus respuestas se guardan en tu cuenta.",
    zh: "登录后才能参加技能测验。你的答案会保存在你的账户中。",
  },
  "skillsCheck.close": {
    en: "Close",
    es: "Cerrar",
    zh: "关闭",
  },
  "skillsCheck.closeHint": {
    en: "Your answers so far are saved.",
    es: "Tus respuestas hasta ahora están guardadas.",
    zh: "你目前的答案已保存。",
  },
  "skillsCheck.back": {
    en: "Previous question",
    es: "Pregunta anterior",
    zh: "上一题",
  },
  "skillsCheck.title": {
    en: "Skills check",
    es: "Prueba de habilidades",
    zh: "技能测验",
  },
  "skillsCheck.loading": {
    en: "Loading the skills check",
    es: "Cargando la prueba de habilidades",
    zh: "正在加载技能测验",
  },
  "skillsCheck.starting": {
    en: "Getting your questions",
    es: "Preparando tus preguntas",
    zh: "正在准备题目",
  },
  "skillsCheck.finishing": {
    en: "Adding up your answers",
    es: "Sumando tus respuestas",
    zh: "正在统计你的答案",
  },
  "skillsCheck.retry": {
    en: "Try again",
    es: "Intentar de nuevo",
    zh: "重试",
  },
  "skillsCheck.comeBack": {
    en: "Come back later",
    es: "Volver más tarde",
    zh: "稍后再来",
  },
  "skillsCheck.problem.unreachable": {
    en: "Billion can’t be reached right now. Try again in a moment.",
    es: "No se puede conectar con Billion ahora. Inténtalo de nuevo en un momento.",
    zh: "现在无法连接 Billion。请稍后再试。",
  },
  "skillsCheck.problem.offline": {
    en: "You’re offline. Billion will try again when you’re back.",
    es: "No tienes conexión. Billion lo intentará de nuevo cuando vuelvas.",
    zh: "你目前处于离线状态。恢复联网后，Billion 会再试一次。",
  },
  "skillsCheck.problem.gradingUnavailable": {
    en: "Billion can’t grade written answers right now. Your answers so far are saved. Come back later to finish.",
    es: "Billion no puede calificar respuestas escritas ahora. Tus respuestas hasta ahora están guardadas. Vuelve más tarde para terminar.",
    zh: "Billion 目前无法批改书面回答。你目前的答案已保存。请稍后回来完成。",
  },
  "skillsCheck.skips.left": {
    en: { one: "{count} skip left", other: "{count} skips left" },
    es: {
      one: "Te queda {count} salto",
      other: "Te quedan {count} saltos",
    },
    zh: { one: "还可跳过 {count} 次", other: "还可跳过 {count} 次" },
  },
  "skillsCheck.skips.noneTitle": {
    en: "Take the lessons to take the check again",
    es: "Haz las lecciones para repetir la prueba",
    zh: "先学完课程，再重新测验",
  },
  "skillsCheck.skips.noneBody": {
    en: "You’ve skipped the lessons twice. Take any lesson listed below and the check opens again.",
    es: "Saltaste las lecciones dos veces. Haz cualquiera de las lecciones de abajo y la prueba se abre de nuevo.",
    zh: "你已经两次跳过课程。学完下面任意一课，就能再次测验。",
  },
  "skillsCheck.skips.startLesson": {
    en: "Start the lesson {lesson}",
    es: "Empezar la lección {lesson}",
    zh: "开始课程：{lesson}",
  },
  "skillsCheck.problem.gradingLimit": {
    en: "You’ve reached today’s limit for graded answers. Your answers so far are saved. Come back tomorrow to finish.",
    es: "Llegaste al límite de respuestas calificadas de hoy. Tus respuestas hasta ahora están guardadas. Vuelve mañana para terminar.",
    zh: "你今天的批改次数已用完。你目前的答案已保存。请明天回来完成。",
  },
  "skillsCheck.problem.unknown": {
    en: "Something went wrong. Your answers so far are saved.",
    es: "Algo salió mal. Tus respuestas hasta ahora están guardadas.",
    zh: "出了点问题。你目前的答案已保存。",
  },
  "skillsCheck.intro.title": {
    en: "Five skills to unlock challenges",
    es: "Cinco habilidades para poder refutar",
    zh: "掌握五项技能，解锁反驳",
  },
  "skillsCheck.intro.private": {
    en: "Your answers stay private.",
    es: "Tus respuestas son privadas.",
    zh: "你的答案只有你能看到。",
  },
  "skillsCheck.intro.start": {
    en: "Start",
    es: "Empezar",
    zh: "开始",
  },
  "skillsCheck.intro.skip": {
    en: "Skip lessons, take the check",
    es: "Saltar las lecciones y hacer la prueba",
    zh: "跳过课程，直接测验",
  },
  "skillsCheck.intro.resume": {
    en: "Continue the check",
    es: "Continuar la prueba",
    zh: "继续测验",
  },
  "skillsCheck.intro.left": {
    en: {
      one: "{count} question left. Your earlier answers are saved.",
      other: "{count} questions left. Your earlier answers are saved.",
    },
    es: {
      one: "Queda {count} pregunta. Tus respuestas anteriores están guardadas.",
      other:
        "Quedan {count} preguntas. Tus respuestas anteriores están guardadas.",
    },
    zh: {
      one: "还剩 {count} 题。你之前的答案已保存。",
      other: "还剩 {count} 题。你之前的答案已保存。",
    },
  },
  "skillsCheck.intro.continue": {
    en: "Continue the lessons",
    es: "Continuar las lecciones",
    zh: "继续上课",
  },
  "skillsCheck.intro.lessonsDone": {
    en: "{done} of {total} lessons done. Your progress is saved.",
    es: "{done} de {total} lecciones hechas. Tu progreso está guardado.",
    zh: "已完成 {done}/{total} 课，进度已保存。",
  },
  "skillsCheck.intro.startOver": {
    en: "Start the lessons over",
    es: "Empezar las lecciones de nuevo",
    zh: "从头开始上课",
  },
  "skillsCheck.intro.review": {
    en: "Review the lessons first",
    es: "Repasar antes las lecciones",
    zh: "先复习课程",
  },
  "skillsCheck.lesson.check": {
    en: "Check",
    es: "Comprobar",
    zh: "核对",
  },
  "skillsCheck.lesson.pick": {
    en: "Pick an answer",
    es: "Elige una respuesta",
    zh: "选一个答案",
  },
  "skillsCheck.lesson.pickHint": {
    en: "Scrolls to the question",
    es: "Lleva a la pregunta",
    zh: "跳到题目",
  },
  "skillsCheck.lesson.nextSkill": {
    en: "Next skill",
    es: "Siguiente habilidad",
    zh: "下一项技能",
  },
  "skillsCheck.lesson.next": {
    en: "Next",
    es: "Siguiente",
    zh: "下一步",
  },
  "skillsCheck.lesson.toCheck": {
    en: "Take the check",
    es: "Hacer la prueba",
    zh: "开始测验",
  },
  "skillsCheck.lesson.yourPick": {
    en: "Your pick.",
    es: "Tu elección.",
    zh: "你的选择。",
  },
  "skillsCheck.lesson.rightPick": {
    en: "Your pick, and the best answer.",
    es: "Tu elección, y la mejor respuesta.",
    zh: "你的选择，也是最好的答案。",
  },
  "skillsCheck.lesson.best": {
    en: "The best answer.",
    es: "La mejor respuesta.",
    zh: "最好的答案。",
  },
  "skillsCheck.lesson.practise": {
    en: "Try a question",
    es: "Prueba una pregunta",
    zh: "试一道题",
  },
  "skillsCheck.lesson.example": {
    en: "Example: {text}",
    es: "Ejemplo: {text}",
    zh: "例如：{text}",
  },
  "skillsCheck.lesson.frameworksFoot": {
    en: "You don’t need the names. You do need each step to lead to the next.",
    es: "No necesitas los nombres. Sí necesitas que cada paso lleve al siguiente.",
    zh: "你不需要记住这些名字，但每一步都要能推出下一步。",
  },
  "skillsCheck.lesson.progress": {
    en: "Lesson {current} of {total}",
    es: "Lección {current} de {total}",
    zh: "第 {current} 课，共 {total} 课",
  },
  "skillsCheck.question.progress": {
    en: "{answered} of {total} answered",
    es: "{answered} de {total} respondidas",
    zh: "已答 {answered} 题，共 {total} 题",
  },
  "skillsCheck.question.ownWords": {
    en: "In your own words",
    es: "Con tus propias palabras",
    zh: "用你自己的话",
  },
  "skillsCheck.question.refresher": {
    en: "Refresher",
    es: "Repaso",
    zh: "复习",
  },
  "skillsCheck.question.refresherHint": {
    en: "Opens the lesson on ways to reason about right and wrong.",
    es: "Abre la lección sobre formas de razonar sobre el bien y el mal.",
    zh: "打开关于如何思考对错的课程。",
  },
  "skillsCheck.question.reasoningFrom": {
    en: "Reasoning from (optional)",
    es: "Razonando desde (opcional)",
    zh: "推理角度（可选）",
  },
  "skillsCheck.question.graded": {
    en: "Graded on whether your reasoning holds together, never on what you think of the issue.",
    es: "Se califica si tu razonamiento se sostiene, nunca lo que opinas del tema.",
    zh: "只看你的推理是否站得住，从不看你对这个问题的看法。",
  },
  "skillsCheck.question.placeholder": {
    en: "Write your answer",
    es: "Escribe tu respuesta",
    zh: "写下你的回答",
  },
  "skillsCheck.question.next": {
    en: "Next",
    es: "Siguiente",
    zh: "下一题",
  },
  "skillsCheck.question.finish": {
    en: "Finish",
    es: "Terminar",
    zh: "完成",
  },
  "skillsCheck.question.grading": {
    en: "Reading your answer",
    es: "Leyendo tu respuesta",
    zh: "正在阅读你的回答",
  },
  "skillsCheck.question.count": {
    en: "{count} of {max} characters",
    es: "{count} de {max} caracteres",
    zh: "{count}/{max} 字",
  },
  "skillsCheck.question.long": {
    en: "{count} of {max} characters. Shorter answers are often clearer.",
    es: "{count} de {max} caracteres. Las respuestas cortas suelen ser más claras.",
    zh: "{count}/{max} 字。简短的回答往往更清楚。",
  },
  "skillsCheck.question.missingStep": {
    en: "The missing step",
    es: "El paso que falta",
    zh: "缺失的一步",
  },
  "skillsCheck.notes.title": {
    en: "Notes on your answer",
    es: "Notas sobre tu respuesta",
    zh: "关于你回答的点评",
  },
  "skillsCheck.notes.holdsTogether": {
    en: "Holds together",
    es: "Se sostiene",
    zh: "站得住",
  },
  "skillsCheck.notes.holdsTogetherNot": {
    en: "Doesn’t hold together yet",
    es: "Todavía no se sostiene",
    zh: "还站不住",
  },
  "skillsCheck.notes.clearNot": {
    en: "Not clear yet",
    es: "Todavía no es clara",
    zh: "还不够清楚",
  },
  "skillsCheck.notes.shortNot": {
    en: "Could be shorter",
    es: "Podría ser más breve",
    zh: "可以更简洁",
  },
  "skillsCheck.notes.clear": {
    en: "Clear",
    es: "Clara",
    zh: "清楚",
  },
  "skillsCheck.notes.short": {
    en: "Short",
    es: "Breve",
    zh: "简洁",
  },
  "skillsCheck.notes.counts": {
    en: "Counts toward passing.",
    es: "Cuenta para aprobar.",
    zh: "计入是否通过。",
  },
  "skillsCheck.notes.yes": {
    en: "{name}: yes. {note}",
    es: "{name}: sí. {note}",
    zh: "{name}：是。{note}",
  },
  "skillsCheck.notes.notYet": {
    en: "{name}. {note}",
    es: "{name}. {note}",
    zh: "{name}。{note}",
  },
  "skillsCheck.notes.reasoned": {
    en: "The way you reasoned",
    es: "Cómo razonaste",
    zh: "你的推理方式",
  },
  "skillsCheck.notes.extra": {
    en: "Extra credit toward passing",
    es: "Puntos extra para aprobar",
    zh: "额外加分，计入是否通过",
  },
  "skillsCheck.notes.private": {
    en: "Only you see this.",
    es: "Solo tú ves esto.",
    zh: "只有你能看到。",
  },
  "skillsCheck.question.seeNotes": {
    en: "See the notes on your answer",
    es: "Ver las notas sobre tu respuesta",
    zh: "查看对你回答的点评",
  },
  "skillsCheck.notes.yourAnswer": {
    en: "Your answer",
    es: "Tu respuesta",
    zh: "你的回答",
  },
  "skillsCheck.notes.stepHint": {
    en: "Any way of reasoning works. What counts is that each step leads to the next.",
    es: "Cualquier forma de razonar sirve. Lo que cuenta es que cada paso lleve al siguiente.",
    zh: "任何推理方式都可以。关键是每一步都能推出下一步。",
  },
  "skillsCheck.notes.tryAgain": {
    en: "Try again",
    es: "Intentar de nuevo",
    zh: "再试一次",
  },
  "skillsCheck.notes.keep": {
    en: "Keep this answer",
    es: "Quedarme con esta respuesta",
    zh: "保留这个回答",
  },
  "skillsCheck.notes.announce": {
    en: "Notes on your answer. Only you see them.",
    es: "Notas sobre tu respuesta. Solo tú las ves.",
    zh: "关于你回答的点评。只有你能看到。",
  },
  "skillsCheck.passed.title": {
    en: "You passed",
    es: "Aprobaste",
    zh: "你通过了",
  },
  "skillsCheck.passed.unlocked": {
    en: "Now unlocked:",
    es: "Ya puedes:",
    zh: "现已解锁：",
  },
  "skillsCheck.passed.back": {
    en: "Back to the debate",
    es: "Volver al debate",
    zh: "返回辩论",
  },
  "skillsCheck.passed.backToPost": {
    en: "Back to {name}’s post",
    es: "Volver a la publicación de {name}",
    zh: "返回{name}的帖子",
  },
  "skillsCheck.passed.done": {
    en: "Done",
    es: "Listo",
    zh: "完成",
  },
  "skillsCheck.passed.announce": {
    en: "You passed the skills check. You can now challenge, back up, add a condition and post your own argument.",
    es: "Aprobaste la prueba de habilidades. Ya puedes refutar, respaldar, poner una condición y publicar tu propio argumento.",
    zh: "你通过了技能测验。现在你可以反驳、支持、补充条件，并发表自己的论点。",
  },
  "skillsCheck.verb.challenge": {
    en: "Challenge it",
    es: "Refutarlo",
    zh: "反驳",
  },
  "skillsCheck.verb.back_up": {
    en: "Back it up",
    es: "Respaldarlo",
    zh: "支持",
  },
  "skillsCheck.verb.condition": {
    en: "Add a condition",
    es: "Poner una condición",
    zh: "补充条件",
  },
  "skillsCheck.verb.argument": {
    en: "Post your own argument",
    es: "Publicar tu propio argumento",
    zh: "发表你自己的论点",
  },
  "skillsCheck.notYet.done": {
    en: "{count} of 5 skills done",
    es: "{count} de 5 habilidades listas",
    zh: "已完成 {count}/5 项技能",
  },
  "skillsCheck.notYet.oneMore": {
    en: "Practice one more: {skill}",
    es: "Practica una más: {skill}",
    zh: "再练一项：{skill}",
  },
  "skillsCheck.notYet.next": {
    en: "Practice next: {skill}",
    es: "Practica ahora: {skill}",
    zh: "接下来练习：{skill}",
  },
  "skillsCheck.notYet.yourAnswer": {
    en: "Your answer",
    es: "Tu respuesta",
    zh: "你的回答",
  },
  "skillsCheck.notYet.youPicked": {
    en: "You picked “{answer}”",
    es: "Elegiste “{answer}”",
    zh: "你选的是“{answer}”",
  },
  "skillsCheck.notYet.better": {
    en: "A stronger answer",
    es: "Una respuesta más sólida",
    zh: "更好的回答",
  },
  "skillsCheck.notYet.kept": {
    en: "The skills you passed are kept. The next try asks only about this one.",
    es: "Las habilidades que aprobaste se guardan. El próximo intento pregunta solo por esta.",
    zh: "已通过的技能会保留。下次只考这一项。",
  },
  "skillsCheck.notYet.practice": {
    en: "Practice · 3 min",
    es: "Practicar · 3 min",
    zh: "练习 · 3 分钟",
  },
  "skillsCheck.notYet.announce": {
    en: "Not passed yet. {count} of 5 skills done.",
    es: "Todavía no apruebas. {count} de 5 habilidades listas.",
    zh: "还没通过。已完成 {count}/5 项技能。",
  },
  "skillsCheck.skill.answer_the_point": {
    en: "answer the point",
    es: "responde al argumento",
    zh: "回应论点",
  },
  "skillsCheck.skill.check_the_source": {
    en: "check the source",
    es: "revisa la fuente",
    zh: "核对来源",
  },
  "skillsCheck.skill.find_the_missing_step": {
    en: "find the missing step",
    es: "encuentra el paso que falta",
    zh: "找出缺失的一步",
  },
  "skillsCheck.skill.facts_or_values": {
    en: "facts or values?",
    es: "¿hechos o valores?",
    zh: "事实还是价值？",
  },
  "skillsCheck.skill.describe_fairly": {
    en: "describe the other side fairly",
    es: "describe con justicia al otro lado",
    zh: "公正地描述对方",
  },
  "skillsCheck.refresher.back": {
    en: "Back to the question",
    es: "Volver a la pregunta",
    zh: "回到题目",
  },
} satisfies Catalog;
