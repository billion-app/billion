/** Reports review, the automated check's refusals, and the write caps. */
import type { Catalog } from "./types";

export const debateModerationStrings = {
  "debate.problem.abusive": {
    en: "Take out the insult or threat first. Argue with the claim, not the person.",
    es: "Primero quita el insulto o la amenaza. Discute la idea, no a la persona.",
    zh: "请先删除侮辱或威胁的话。针对观点，而不是针对人。",
  },
  "debate.problem.tooManyLinks": {
    en: "Use at most 2 links. Quote the one source that backs your point.",
    es: "Usa como máximo 2 enlaces. Cita la fuente que respalda tu punto.",
    zh: "最多使用 2 个链接。引用最能支持你观点的那个来源。",
  },
  "debate.problem.repeated": {
    en: "You already posted these exact words here.",
    es: "Ya publicaste estas mismas palabras aquí.",
    zh: "你已经在这里发过完全相同的内容。",
  },
  "debate.problem.postLimit": {
    en: "You’ve posted a lot in a short time. Take a break and try again later.",
    es: "Publicaste mucho en poco tiempo. Descansa un poco e inténtalo más tarde.",
    zh: "你在短时间内发了很多内容。休息一下，稍后再试。",
  },
  "debate.problem.reportLimit": {
    en: "You’ve sent a lot of reports. Billion will review them before you can send more.",
    es: "Enviaste muchos reportes. Billion los revisará antes de que puedas enviar más.",
    zh: "你提交了很多举报。Billion 会先审核这些举报，之后你才能继续举报。",
  },
  "debate.problem.notModerator": {
    en: "Only Billion’s moderators can see reports.",
    es: "Solo los moderadores de Billion pueden ver los reportes.",
    zh: "只有 Billion 的管理员可以查看举报。",
  },
  "debate.problem.notReportable": {
    en: "Billion’s posts can’t be reported. If one is wrong, challenge it.",
    es: "Las publicaciones de Billion no se pueden reportar. Si una está mal, cuestiónala.",
    zh: "Billion 的帖子不能举报。如果内容有误，请提出质疑。",
  },

  "debate.question.showMore": {
    en: {
      one: "Show {count} more argument",
      other: "Show {count} more arguments",
    },
    es: {
      one: "Mostrar {count} argumento más",
      other: "Mostrar {count} argumentos más",
    },
    zh: { one: "再显示 {count} 个论点", other: "再显示 {count} 个论点" },
  },

  "debate.reports.title": {
    en: "Reports",
    es: "Reportes",
    zh: "举报",
  },
  "debate.reports.waiting": {
    en: { one: "{count} post waiting", other: "{count} posts waiting" },
    es: {
      one: "{count} publicación pendiente",
      other: "{count} publicaciones pendientes",
    },
    zh: { one: "{count} 条待处理", other: "{count} 条待处理" },
  },
  "debate.reports.how": {
    en: "Reported posts wait here for you. A post with 3 or more reports is hidden until you decide. Keep puts it back. Remove takes it down for everyone.",
    es: "Las publicaciones reportadas te esperan aquí. Una publicación con 3 o más reportes se oculta hasta que decidas. Mantener la devuelve. Quitar la elimina para todos.",
    zh: "被举报的内容会在这里等你处理。被举报 3 次或以上的内容会先隐藏，等你决定。保留会让它恢复显示，删除会让所有人都看不到。",
  },
  "debate.reports.empty": {
    en: "No reports waiting.",
    es: "No hay reportes pendientes.",
    zh: "没有待处理的举报。",
  },
  "debate.reports.emptyBody": {
    en: "When someone reports a post, it shows up here.",
    es: "Cuando alguien reporte una publicación, aparecerá aquí.",
    zh: "有人举报内容时，会显示在这里。",
  },
  "debate.reports.held": {
    en: "Hidden",
    es: "Oculta",
    zh: "已隐藏",
  },
  "debate.reports.official": {
    en: "Official guide",
    es: "Guía oficial",
    zh: "官方指南",
  },
  "debate.reports.replyingTo": {
    en: "Replying to: {text}",
    es: "Responde a: {text}",
    zh: "回复：{text}",
  },
  "debate.reports.count": {
    en: { one: "{count} report", other: "{count} reports" },
    es: { one: "{count} reporte", other: "{count} reportes" },
    zh: { one: "{count} 次举报", other: "{count} 次举报" },
  },
  "debate.reports.reason.abuse": {
    en: "Abuse",
    es: "Abuso",
    zh: "辱骂",
  },
  "debate.reports.reason.private_info": {
    en: "Private details",
    es: "Datos privados",
    zh: "隐私信息",
  },
  "debate.reports.reason.spam": {
    en: "Spam",
    es: "Spam",
    zh: "垃圾信息",
  },
  "debate.reports.reason.other": {
    en: "Other",
    es: "Otro",
    zh: "其他",
  },
  "debate.reports.checkClear": {
    en: "Automated check found nothing",
    es: "La revisión automática no encontró nada",
    zh: "自动检查未发现问题",
  },
  "debate.reports.check.PRIVATE_INFO": {
    en: "Automated check: has a phone, email or address",
    es: "Revisión automática: tiene un teléfono, correo o dirección",
    zh: "自动检查：包含电话、电子邮件或地址",
  },
  "debate.reports.check.ABUSIVE": {
    en: "Automated check: has an insult, slur or threat",
    es: "Revisión automática: tiene un insulto o amenaza",
    zh: "自动检查：包含侮辱或威胁",
  },
  "debate.reports.check.TOO_MANY_LINKS": {
    en: "Automated check: too many links",
    es: "Revisión automática: demasiados enlaces",
    zh: "自动检查：链接过多",
  },
  "debate.reports.check.REPEATED": {
    en: "Automated check: posted more than once",
    es: "Revisión automática: publicada más de una vez",
    zh: "自动检查：重复发布",
  },
  "debate.reports.priorRemovals": {
    en: {
      one: "{count} earlier post removed",
      other: "{count} earlier posts removed",
    },
    es: {
      one: "{count} publicación anterior quitada",
      other: "{count} publicaciones anteriores quitadas",
    },
    zh: {
      one: "之前有 {count} 条内容被删除",
      other: "之前有 {count} 条内容被删除",
    },
  },
  "debate.reports.keep": {
    en: "Keep",
    es: "Mantener",
    zh: "保留",
  },
  "debate.reports.remove": {
    en: "Remove",
    es: "Quitar",
    zh: "删除",
  },
  "debate.reports.removeTitle": {
    en: "Remove this post?",
    es: "¿Quitar esta publicación?",
    zh: "删除这条内容？",
  },
  "debate.reports.removeBody": {
    en: "Everyone will see it as removed. Replies under it stay.",
    es: "Todos la verán como quitada. Las respuestas debajo se quedan.",
    zh: "所有人都会看到它已被删除。下面的回复会保留。",
  },
  "debate.reports.kept": {
    en: "Kept. It’s back in the debate.",
    es: "Se mantuvo. Volvió al debate.",
    zh: "已保留，它已回到辩论中。",
  },
  "debate.reports.keptVisible": {
    en: "Kept. It stays in the debate.",
    es: "Se mantuvo. Sigue en el debate.",
    zh: "已保留，它仍在辩论中。",
  },
  "debate.reports.removed": {
    en: "Removed for everyone.",
    es: "Quitada para todos.",
    zh: "已对所有人删除。",
  },
  "debate.reports.more": {
    en: "Show more",
    es: "Mostrar más",
    zh: "显示更多",
  },
  "debate.reports.open": {
    en: "Open in the debate",
    es: "Abrir en el debate",
    zh: "在辩论中打开",
  },
} as const satisfies Catalog;
