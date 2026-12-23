/** Blocking people, suspended accounts, and agreeing to the rules at sign-up. */
import type { Catalog } from "./types";

export const debateSafetyStrings = {
  "debate.signIn.block": {
    en: "Sign in to block someone.",
    es: "Inicia sesión para bloquear a alguien.",
    zh: "登录后才能屏蔽他人。",
  },
  "debate.menu.block": {
    en: "Block {name}",
    es: "Bloquear a {name}",
    zh: "屏蔽 {name}",
  },
  "debate.menu.blockTitle": {
    en: "Block {name}?",
    es: "¿Bloquear a {name}?",
    zh: "屏蔽 {name}？",
  },
  "debate.menu.blockBody": {
    en: "You won’t see their posts or replies in debates. They won’t be told. You can unblock them in Settings, under Blocked.",
    es: "No verás sus publicaciones ni sus respuestas en los debates. No se le avisará. Puedes desbloquear a esta persona en Ajustes, en Bloqueados.",
    zh: "你将不会在辩论中看到对方的帖子和回复。对方不会收到通知。你可以在“设置”的“已屏蔽”中取消屏蔽。",
  },
  "debate.menu.blockConfirm": {
    en: "Block",
    es: "Bloquear",
    zh: "屏蔽",
  },
  "debate.toast.blocked": {
    en: "Blocked. You won’t see {name} in debates.",
    es: "Bloqueado. No verás a {name} en los debates.",
    zh: "已屏蔽。你不会在辩论中看到 {name}。",
  },
  "debate.blockedAuthor": {
    en: "Someone you blocked",
    es: "Alguien que bloqueaste",
    zh: "你屏蔽的人",
  },
  "debate.hiddenBlocked": {
    en: "Hidden: you blocked this person",
    es: "Oculto: bloqueaste a esta persona",
    zh: "已隐藏：你屏蔽了此人",
  },
  "debate.profile.blocked": {
    en: "You blocked this person, so you don’t see their posts.",
    es: "Bloqueaste a esta persona, así que no ves sus publicaciones.",
    zh: "你屏蔽了此人，所以看不到对方的帖子。",
  },
  "debate.problem.suspended": {
    en: "A moderator stopped your account from posting because it broke the community rules. You can still read.",
    es: "Un moderador impidió que tu cuenta publique porque no cumplió las normas de la comunidad. Todavía puedes leer.",
    zh: "由于违反社区规则，管理员已禁止你的账户发帖。你仍然可以阅读。",
  },

  "debate.reports.removeAndSuspend": {
    en: "Remove and suspend {name}",
    es: "Quitar y suspender a {name}",
    zh: "删除并暂停 {name} 的账户",
  },
  "debate.reports.suspended": {
    en: "Removed. {name} can’t post anymore.",
    es: "Quitada. {name} ya no puede publicar.",
    zh: "已删除。{name} 不能再发帖。",
  },
  "debate.reports.authorSuspended": {
    en: "This person is suspended",
    es: "Esta persona está suspendida",
    zh: "此人已被暂停",
  },

  "blocked.people": {
    en: "People in debates",
    es: "Personas en los debates",
    zh: "辩论中的人",
  },
  "blocked.peopleEmpty": {
    en: "You haven’t blocked anyone. To block someone, tap ··· on their post.",
    es: "No has bloqueado a nadie. Para bloquear a alguien, toca ··· en su publicación.",
    zh: "你还没有屏蔽任何人。要屏蔽某人，请点按其帖子上的 ···。",
  },
  "blocked.sourcesTopics": {
    en: "Sources and topics",
    es: "Fuentes y temas",
    zh: "来源和话题",
  },
  "blocked.person": {
    en: "Blocked {date}",
    es: "Bloqueado el {date}",
    zh: "屏蔽于 {date}",
  },
  "settings.blocked": {
    en: "Blocked",
    es: "Bloqueados",
    zh: "已屏蔽",
  },
  "settings.blockedSub": {
    en: "People, sources and topics you hid",
    es: "Personas, fuentes y temas que ocultaste",
    zh: "你隐藏的人、来源和话题",
  },

  "account.agree": {
    en: "By continuing you agree to the {terms} and {rules}.",
    es: "Al continuar, aceptas los {terms} y las {rules}.",
    zh: "继续即表示你同意{terms}和{rules}。",
  },
  "account.agree.terms": {
    en: "Terms",
    es: "Términos",
    zh: "服务条款",
  },
  "account.agree.rules": {
    en: "Community Rules",
    es: "Normas de la comunidad",
    zh: "社区规则",
  },

  "terms.rulesTitle": {
    en: "Community rules",
    es: "Normas de la comunidad",
    zh: "社区规则",
  },
  "terms.rulesBody": {
    en: "When you post in Billion, argue with ideas, not people.\n\nDon’t post harassment, hate, threats or slurs. Don’t post spam. Don’t share anyone’s private details, such as a phone number, email or home address.\n\nBillion removes posts that break these rules and can suspend accounts that break them. You can report a post from its ··· menu, and block anyone you don’t want to see. We review reports within 24 hours.",
    es: "Cuando publiques en Billion, discute las ideas, no a las personas.\n\nNo publiques acoso, odio, amenazas ni insultos. No publiques spam. No compartas datos privados de nadie, como un teléfono, un correo o una dirección.\n\nBillion quita las publicaciones que incumplen estas normas y puede suspender las cuentas que las incumplen. Puedes reportar una publicación desde su menú ··· y bloquear a cualquier persona que no quieras ver. Revisamos los reportes en menos de 24 horas.",
    zh: "在 Billion 发帖时，请针对观点，而不是针对人。\n\n不得发布骚扰、仇恨、威胁或侮辱性言论。不得发布垃圾信息。不得分享任何人的隐私信息，如电话号码、电子邮件或家庭住址。\n\nBillion 会删除违反这些规则的帖子，并可暂停违规账户。你可以通过帖子的 ··· 菜单举报，也可以屏蔽任何你不想看到的人。我们会在 24 小时内审核举报。",
  },
} satisfies Catalog;
