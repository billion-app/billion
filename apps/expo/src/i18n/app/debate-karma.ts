/** Karma, reviews, the "why" sheet and public profiles in the Trillion debate. */
import type { Catalog } from "./types";

export const debateKarmaStrings = {
  "karma.retry": { en: "Try again", es: "Intentar de nuevo", zh: "重试" },
  "karma.error": {
    en: "Billion couldn’t load this.",
    es: "Billion no pudo cargar esto.",
    zh: "Billion 无法加载此内容。",
  },
  "karma.offline": {
    en: "You’re offline. Billion will try again when you’re back.",
    es: "No tienes conexión. Billion lo intentará de nuevo cuando vuelvas.",
    zh: "你目前处于离线状态。恢复联网后 Billion 会再试一次。",
  },
  "karma.deleted": {
    en: "Deleted account",
    es: "Cuenta eliminada",
    zh: "已删除的账户",
  },
  "karma.you": { en: "You", es: "Tú", zh: "你" },

  "karma.age.now": { en: "now", es: "ahora", zh: "刚刚" },
  "karma.age.minutes": { en: "{count}m", es: "{count} min", zh: "{count}分钟" },
  "karma.age.hours": { en: "{count}h", es: "{count} h", zh: "{count}小时" },
  "karma.age.days": { en: "{count}d", es: "{count} d", zh: "{count}天" },
  "karma.age.weeks": { en: "{count}w", es: "{count} sem", zh: "{count}周" },
  "karma.age.years": { en: "{count}y", es: "{count} a", zh: "{count}年" },
  "karma.ageSpoken.now": { en: "just now", es: "ahora mismo", zh: "刚刚" },
  "karma.ageSpoken.minutes": {
    en: { one: "{count} minute ago", other: "{count} minutes ago" },
    es: { one: "hace {count} minuto", other: "hace {count} minutos" },
    zh: { one: "{count}分钟前", other: "{count}分钟前" },
  },
  "karma.ageSpoken.hours": {
    en: { one: "{count} hour ago", other: "{count} hours ago" },
    es: { one: "hace {count} hora", other: "hace {count} horas" },
    zh: { one: "{count}小时前", other: "{count}小时前" },
  },
  "karma.ageSpoken.days": {
    en: { one: "{count} day ago", other: "{count} days ago" },
    es: { one: "hace {count} día", other: "hace {count} días" },
    zh: { one: "{count}天前", other: "{count}天前" },
  },
  "karma.ageSpoken.weeks": {
    en: { one: "{count} week ago", other: "{count} weeks ago" },
    es: { one: "hace {count} semana", other: "hace {count} semanas" },
    zh: { one: "{count}周前", other: "{count}周前" },
  },
  "karma.ageSpoken.years": {
    en: { one: "{count} year ago", other: "{count} years ago" },
    es: { one: "hace {count} año", other: "hace {count} años" },
    zh: { one: "{count}年前", other: "{count}年前" },
  },

  "karma.kind.argument": { en: "argues", es: "argumenta", zh: "提出论证" },
  "karma.kind.challenge": { en: "challenges", es: "cuestiona", zh: "反驳" },
  "karma.kind.back_up": { en: "backs it up", es: "lo respalda", zh: "支持" },
  "karma.kind.ask_proof": {
    en: "asks for proof",
    es: "pide pruebas",
    zh: "要求证据",
  },
  "karma.kind.condition": {
    en: "adds a condition",
    es: "añade una condición",
    zh: "补充条件",
  },
  "karma.kind.proof": {
    en: "gives proof",
    es: "da pruebas",
    zh: "给出证据",
  },
  "karma.mindChanged": {
    en: "changed their mind",
    es: "cambió de opinión",
    zh: "改变了想法",
  },

  "karma.check.sourceSaysWhatItClaims": {
    en: "Its source says what it claims",
    es: "Su fuente dice lo que afirma",
    zh: "来源确实这么说",
  },
  "karma.check.answersThisExactStep": {
    en: "It answers this exact step",
    es: "Responde a este paso exacto",
    zh: "回应的正是这一步",
  },
  "karma.check.noStepSkipped": {
    en: "No step is skipped",
    es: "No se salta ningún paso",
    zh: "没有跳过任何一步",
  },
  "karma.check.arguesTheClaim": {
    en: "It argues the claim, not the person",
    es: "Discute la idea, no a la persona",
    zh: "针对观点，而不是针对人",
  },

  "karma.why.title.argument": {
    en: "{name}’s argument",
    es: "El argumento de {name}",
    zh: "{name}的论证",
  },
  "karma.why.title.challenge": {
    en: "{name}’s challenge",
    es: "La objeción de {name}",
    zh: "{name}的反驳",
  },
  "karma.why.title.back_up": {
    en: "{name}’s back-up",
    es: "El respaldo de {name}",
    zh: "{name}的支持",
  },
  "karma.why.title.ask_proof": {
    en: "{name}’s request for proof",
    es: "La petición de pruebas de {name}",
    zh: "{name}的证据请求",
  },
  "karma.why.title.condition": {
    en: "{name}’s condition",
    es: "La condición de {name}",
    zh: "{name}的条件",
  },
  "karma.why.title.proof": {
    en: "{name}’s proof",
    es: "Las pruebas de {name}",
    zh: "{name}的证据",
  },
  "karma.why.titleYours.argument": {
    en: "Your argument",
    es: "Tu argumento",
    zh: "你的论证",
  },
  "karma.why.titleYours.challenge": {
    en: "Your challenge",
    es: "Tu objeción",
    zh: "你的反驳",
  },
  "karma.why.titleYours.back_up": {
    en: "Your back-up",
    es: "Tu respaldo",
    zh: "你的支持",
  },
  "karma.why.titleYours.ask_proof": {
    en: "Your request for proof",
    es: "Tu petición de pruebas",
    zh: "你的证据请求",
  },
  "karma.why.titleYours.condition": {
    en: "Your condition",
    es: "Tu condición",
    zh: "你的条件",
  },
  "karma.why.titleYours.proof": {
    en: "Your proof",
    es: "Tus pruebas",
    zh: "你的证据",
  },
  "karma.why.titleOther": {
    en: "About this post",
    es: "Sobre esta publicación",
    zh: "关于这条发言",
  },
  "karma.why.done": { en: "Done", es: "Listo", zh: "完成" },
  "karma.why.minds": {
    en: {
      one: "{count} changed their mind",
      other: "{count} changed their mind",
    },
    es: {
      one: "{count} persona cambió de opinión",
      other: "{count} personas cambiaron de opinión",
    },
    zh: { one: "{count}人改变了想法", other: "{count}人改变了想法" },
  },
  "karma.why.noMinds": {
    en: "No one has said this changed their mind yet.",
    es: "Nadie ha dicho todavía que esto le hizo cambiar de opinión.",
    zh: "还没有人说这改变了他们的想法。",
  },
  "karma.why.parts": {
    en: { one: "The part that did it", other: "The parts that did it" },
    es: { one: "Lo que lo logró", other: "Las partes que lo lograron" },
    zh: { one: "起作用的部分", other: "起作用的部分" },
  },
  "karma.why.fromSource": {
    en: "From its source",
    es: "De su fuente",
    zh: "来自其来源",
  },
  "karma.why.openProfile": {
    en: "Opens {name}’s profile",
    es: "Abre el perfil de {name}",
    zh: "打开{name}的个人资料",
  },
  "karma.why.wellArgued": {
    en: {
      one: "{count} person who challenged this calls it well argued",
      other: "{count} people who challenged this call it well argued",
    },
    es: {
      one: "{count} persona que lo cuestionó dice que está bien argumentado",
      other:
        "{count} personas que lo cuestionaron dicen que está bien argumentado",
    },
    zh: {
      one: "{count}位反驳过它的人认为它论证得好",
      other: "{count}位反驳过它的人认为它论证得好",
    },
  },
  "karma.why.wellArguedNoneYet": {
    en: "No one who challenged this has called it well argued yet.",
    es: "Nadie que lo cuestionó ha dicho todavía que está bien argumentado.",
    zh: "反驳过它的人中，还没有人认为它论证得好。",
  },
  "karma.why.noChallengers": {
    en: "No one has challenged this yet, so no one can call it well argued.",
    es: "Nadie lo ha cuestionado todavía, así que nadie puede decir que está bien argumentado.",
    zh: "还没有人反驳它，所以还没有人能评价它论证得好不好。",
  },
  "karma.why.onlyChallengers": {
    en: "Only people who posted a challenge to it count. Names aren’t shown.",
    es: "Solo cuentan quienes publicaron una objeción. No se muestran nombres.",
    zh: "只有发过反驳的人才算在内。不显示名字。",
  },
  "karma.why.ticks": {
    en: { one: "{label}: {count} tick", other: "{label}: {count} ticks" },
    es: { one: "{label}: {count} marca", other: "{label}: {count} marcas" },
    zh: { one: "{label}：{count}个勾", other: "{label}：{count}个勾" },
  },

  "karma.review.title": { en: "Review", es: "Revisar", zh: "评审" },
  "karma.review.cancel": { en: "Cancel", es: "Cancelar", zh: "取消" },
  "karma.review.heading": {
    en: "How is it argued?",
    es: "¿Cómo está argumentado?",
    zh: "它论证得怎么样？",
  },
  "karma.review.send": { en: "Send", es: "Enviar", zh: "发送" },
  "karma.review.sending": { en: "Sending", es: "Enviando", zh: "正在发送" },
  "karma.review.pickOne": {
    en: "Answer at least one row to send.",
    es: "Responde al menos una fila para enviar.",
    zh: "至少回答一行才能发送。",
  },
  "karma.review.tick": {
    en: "Yes: {label}",
    es: "Sí: {label}",
    zh: "是：{label}",
  },
  "karma.review.cross": {
    en: "No: {label}",
    es: "No: {label}",
    zh: "否：{label}",
  },
  "karma.review.footerPublic": {
    en: "You challenged this post, so your ticks show on it, without your name. Crosses go only to {name}.",
    es: "Cuestionaste esta publicación, así que tus marcas se muestran en ella, sin tu nombre. Las cruces solo le llegan a {name}.",
    zh: "你反驳过这条发言，所以你的勾会显示在上面，但不显示你的名字。叉只会发给{name}。",
  },
  "karma.review.footerPrivate": {
    en: "You haven’t challenged this post, so your ticks stay private. Crosses go only to {name}.",
    es: "No has cuestionado esta publicación, así que tus marcas son privadas. Las cruces solo le llegan a {name}.",
    zh: "你没有反驳过这条发言，所以你的勾不会公开。叉只会发给{name}。",
  },
  "karma.review.footerPublicOfficial": {
    en: "You challenged this post, so your ticks show on it, without your name. Crosses aren’t shown to anyone.",
    es: "Cuestionaste esta publicación, así que tus marcas se muestran en ella, sin tu nombre. Las cruces no se muestran a nadie.",
    zh: "你反驳过这条发言，所以你的勾会显示在上面，但不显示你的名字。叉不会给任何人看。",
  },
  "karma.review.footerPrivateOfficial": {
    en: "You haven’t challenged this post, so your ticks and crosses stay private.",
    es: "No has cuestionado esta publicación, así que tus marcas y cruces son privadas.",
    zh: "你没有反驳过这条发言，所以你的勾和叉都不会公开。",
  },
  "karma.review.again": {
    en: "You reviewed this before. Sending again replaces that review.",
    es: "Ya revisaste esto. Si envías de nuevo, se reemplaza esa revisión.",
    zh: "你之前评审过它。再次发送会替换之前的评审。",
  },
  "karma.review.sent": {
    en: "Review sent",
    es: "Revisión enviada",
    zh: "评审已发送",
  },
  "karma.review.failed": {
    en: "Your review didn’t send. Try again.",
    es: "Tu revisión no se envió. Inténtalo de nuevo.",
    zh: "评审未能发送。请再试一次。",
  },
  "karma.review.lockedTitle": {
    en: "Pass the skills check to review",
    es: "Aprueba la prueba de habilidades para revisar",
    zh: "通过技能测试后才能评审",
  },
  "karma.review.lockedBody": {
    en: "Only people who passed the skills check can review how a post is argued. The check looks at how you argue, never at what you believe.",
    es: "Solo quienes aprobaron la prueba de habilidades pueden revisar cómo está argumentada una publicación. La prueba mira cómo argumentas, nunca lo que crees.",
    zh: "只有通过技能测试的人才能评审一条发言论证得怎么样。测试只看你怎么论证，从不看你相信什么。",
  },
  "karma.review.seeSkills": {
    en: "See the five skills",
    es: "Ver las cinco habilidades",
    zh: "查看五项技能",
  },
  "karma.review.signInTitle": {
    en: "Sign in to review",
    es: "Inicia sesión para revisar",
    zh: "登录后才能评审",
  },
  "karma.review.signInReason": {
    en: "Sign in to review how this post is argued.",
    es: "Inicia sesión para revisar cómo está argumentada esta publicación.",
    zh: "登录后即可评审这条发言论证得怎么样。",
  },
  "karma.review.signIn": { en: "Sign in", es: "Iniciar sesión", zh: "登录" },
  "karma.review.own": {
    en: "This is your post. Reviews come from other people.",
    es: "Esta publicación es tuya. Las revisiones vienen de otras personas.",
    zh: "这是你的发言。评审来自其他人。",
  },
  "karma.review.removed": {
    en: "This post was removed, so it can’t be reviewed.",
    es: "Esta publicación se eliminó, así que no se puede revisar.",
    zh: "这条发言已被删除，无法评审。",
  },

  "karma.profile.title": { en: "Profile", es: "Perfil", zh: "个人资料" },
  "karma.profile.passed": {
    en: "Passed the skills check · {date}",
    es: "Aprobó la prueba de habilidades · {date}",
    zh: "已通过技能测试 · {date}",
  },
  "karma.profile.skillsProgress": {
    en: {
      one: "{count} of 5 skills passed",
      other: "{count} of 5 skills passed",
    },
    es: {
      one: "{count} de 5 habilidades aprobada",
      other: "{count} de 5 habilidades aprobadas",
    },
    zh: { one: "已通过 {count}/5 项技能", other: "已通过 {count}/5 项技能" },
  },
  "karma.profile.skillName.answer_the_point": {
    en: "Answer the point",
    es: "Responde al argumento",
    zh: "回应论点",
  },
  "karma.profile.skillName.check_the_source": {
    en: "Check the source",
    es: "Revisa la fuente",
    zh: "核对来源",
  },
  "karma.profile.skillName.find_the_missing_step": {
    en: "Find the missing step",
    es: "Encuentra el paso que falta",
    zh: "找出缺失的一步",
  },
  "karma.profile.skillName.facts_or_values": {
    en: "Facts or values",
    es: "Hechos o valores",
    zh: "事实还是价值",
  },
  "karma.profile.skillName.describe_fairly": {
    en: "Describe fairly",
    es: "Describe con justicia",
    zh: "公正地描述对方",
  },
  "karma.profile.skill.notYetShort": {
    en: "{skill} · not yet",
    es: "{skill} · aún no",
    zh: "{skill} · 尚未通过",
  },
  "karma.profile.skill.passed": {
    en: "Passed: {skill}",
    es: "Aprobada: {skill}",
    zh: "已通过：{skill}",
  },
  "karma.profile.skill.notYet": {
    en: "Not passed yet: {skill}",
    es: "Aún sin aprobar: {skill}",
    zh: "尚未通过：{skill}",
  },
  "karma.profile.hiddenFromOthers": {
    en: "Hidden from others",
    es: "Oculto para los demás",
    zh: "对他人隐藏",
  },
  "karma.profile.karma": { en: "karma", es: "karma", zh: "积分" },
  "karma.profile.karmaSpoken": {
    en: { one: "{count} karma", other: "{count} karma" },
    es: { one: "{count} de karma", other: "{count} de karma" },
    zh: { one: "{count}积分", other: "{count}积分" },
  },
  "karma.profile.karmaHint": {
    en: "Shows how karma is earned",
    es: "Muestra cómo se gana karma",
    zh: "显示积分是怎么获得的",
  },
  "karma.profile.howShort": {
    en: "How it’s earned",
    es: "Cómo se gana",
    zh: "如何获得",
  },
  "karma.profile.howTitle": {
    en: "How karma is earned",
    es: "Cómo se gana karma",
    zh: "积分是怎么获得的",
  },
  "karma.profile.earn.mindChangedByChecked": {
    en: "Someone who passed the skills check changes their mind because of your post",
    es: "Alguien que aprobó la prueba de habilidades cambia de opinión por tu publicación",
    zh: "通过技能测试的人因为你的发言改变了想法",
  },
  "karma.profile.earn.mindChangedByUnchecked": {
    en: "Someone who hasn’t passed it yet changes their mind",
    es: "Alguien que aún no la aprobó cambia de opinión",
    zh: "还没通过测试的人改变了想法",
  },
  "karma.profile.earn.ownMindChanged": {
    en: "You change your own mind",
    es: "Cambias tu propia opinión",
    zh: "你改变了自己的想法",
  },
  "karma.profile.earn.wellArgued": {
    en: "Someone who challenged your post calls it well argued",
    es: "Alguien que cuestionó tu publicación dice que está bien argumentada",
    zh: "反驳过你发言的人认为它论证得好",
  },
  "karma.profile.earn.answeredObligation": {
    en: "You answer a challenge or a request you owe",
    es: "Respondes a una objeción o a una petición pendiente",
    zh: "你回应了欠下的反驳或请求",
  },
  "karma.profile.points": { en: "+{count}", es: "+{count}", zh: "+{count}" },
  "karma.profile.pointsSpoken": {
    en: { one: "{count} point", other: "{count} points" },
    es: { one: "{count} punto", other: "{count} puntos" },
    zh: { one: "{count}分", other: "{count}分" },
  },
  "karma.profile.howNote": {
    en: "Each person counts once per debate. Karma is for showing off. It never ranks posts or people.",
    es: "Cada persona cuenta una vez por debate. El karma es para presumir. Nunca ordena publicaciones ni personas.",
    zh: "每人在每场辩论中只算一次。积分只是展示用的，从不给发言或人排名。",
  },
  "karma.profile.count.mindsChanged": {
    en: { one: "person persuaded", other: "people persuaded" },
    es: { one: "persona convencida", other: "personas convencidas" },
    zh: { one: "说服了别人", other: "说服了别人" },
  },
  "karma.profile.count.ownMindChanges": {
    en: {
      one: "time persuaded by others",
      other: "times persuaded by others",
    },
    es: {
      one: "vez convencido por otros",
      other: "veces convencido por otros",
    },
    zh: { one: "被别人说服", other: "被别人说服" },
  },
  "karma.profile.count.wellArgued": {
    en: { one: "called well argued", other: "called well argued" },
    es: { one: "bien argumentado", other: "bien argumentado" },
    zh: { one: "被认为论证得好", other: "被认为论证得好" },
  },
  "karma.profile.frameworksOf": {
    en: "Frameworks {name} cites",
    es: "Marcos que cita {name}",
    zh: "{name}引用的框架",
  },
  "karma.profile.frameworksYours": {
    en: "Frameworks you cite",
    es: "Marcos que citas",
    zh: "你引用的框架",
  },
  "karma.profile.frameworkPosts": {
    en: { one: "{count} post", other: "{count} posts" },
    es: { one: "{count} publicación", other: "{count} publicaciones" },
    zh: { one: "{count}条发言", other: "{count}条发言" },
  },
  "karma.profile.frameworkOpen": {
    en: "Open its debate",
    es: "Abrir su debate",
    zh: "打开它的辩论",
  },
  "karma.profile.frameworksNone": {
    en: "No public post names a framework yet.",
    es: "Ninguna publicación pública nombra un marco todavía.",
    zh: "还没有公开发言注明框架。",
  },
  "karma.profile.chose": {
    en: "{name} chose to show this. Counted from public posts.",
    es: "{name} decidió mostrar esto. Se cuenta a partir de publicaciones públicas.",
    zh: "{name}选择公开这些。只统计公开发言。",
  },
  "karma.profile.nothingShown": {
    en: "{name} chose not to show any counts.",
    es: "{name} decidió no mostrar ningún número.",
    zh: "{name}选择不公开任何数字。",
  },
  "karma.profile.ownNote": {
    en: "You see every count. Others see only the ones you pick.",
    es: "Tú ves todos los números. Los demás solo ven los que elijas.",
    zh: "你能看到所有数字。别人只能看到你选择公开的。",
  },
  "karma.profile.edit": {
    en: "Choose what others see",
    es: "Elige lo que ven los demás",
    zh: "选择别人能看到什么",
  },
  "karma.profile.editHint": {
    en: "Choose what others see on your profile",
    es: "Elige lo que los demás ven en tu perfil",
    zh: "选择别人能在你的资料中看到什么",
  },
  "karma.profile.recent": {
    en: "Recent",
    es: "Reciente",
    zh: "最近",
  },
  "karma.profile.noActivity": {
    en: "{name} hasn’t posted in a debate yet.",
    es: "{name} todavía no ha publicado en un debate.",
    zh: "{name}还没有在辩论中发言。",
  },
  "karma.profile.noActivityYours": {
    en: "You haven’t posted in a debate yet.",
    es: "Todavía no has publicado en un debate.",
    zh: "你还没有在辩论中发言。",
  },
  "karma.profile.quoted": {
    en: "“{excerpt}”",
    es: "«{excerpt}»",
    zh: "“{excerpt}”",
  },
  "karma.profile.youMindChanged": {
    en: "changed your mind",
    es: "cambiaste de opinión",
    zh: "改变了想法",
  },
  "karma.profile.you.argument": {
    en: "argued",
    es: "argumentaste",
    zh: "提出了论点",
  },
  "karma.profile.you.challenge": {
    en: "challenged",
    es: "cuestionaste",
    zh: "提出了质疑",
  },
  "karma.profile.you.back_up": {
    en: "backed up",
    es: "respaldaste",
    zh: "表示支持",
  },
  "karma.profile.you.ask_proof": {
    en: "asked for proof",
    es: "pediste pruebas",
    zh: "要求证据",
  },
  "karma.profile.you.condition": {
    en: "added a condition",
    es: "añadiste una condición",
    zh: "加了一个条件",
  },
  "karma.profile.you.proof": {
    en: "added proof",
    es: "añadiste pruebas",
    zh: "补充了证据",
  },
  "karma.profile.openPost": {
    en: "Opens the post in its debate",
    es: "Abre la publicación en su debate",
    zh: "在辩论中打开这条发言",
  },
  "karma.profile.goneTitle": {
    en: "This profile isn’t here",
    es: "Este perfil no está disponible",
    zh: "找不到这个资料",
  },
  "karma.profile.goneBody": {
    en: "The account may have been deleted.",
    es: "Es posible que la cuenta se haya eliminado.",
    zh: "该账户可能已被删除。",
  },

  "karma.framework.consequences": {
    en: "Consequences",
    es: "Consecuencias",
    zh: "后果",
  },
  "karma.framework.rights": {
    en: "Rights and duties",
    es: "Derechos y deberes",
    zh: "权利与义务",
  },
  "karma.framework.fairness": { en: "Fairness", es: "Equidad", zh: "公平" },
  "karma.framework.character": {
    en: "Character",
    es: "Carácter",
    zh: "品格",
  },
  "karma.framework.faith": { en: "Faith", es: "Fe", zh: "信仰" },

  "karma.settings.title": {
    en: "Public profile",
    es: "Perfil público",
    zh: "公开资料",
  },
  "karma.settings.rowSub": {
    en: "Choose what others see",
    es: "Elige lo que ven los demás",
    zh: "选择别人能看到什么",
  },
  "karma.settings.intro": {
    en: "This is what others see. Tap a part to show or hide it.",
    es: "Esto es lo que ven los demás. Toca una parte para mostrarla u ocultarla.",
    zh: "这就是别人看到的样子。点一下某一部分，就能公开或隐藏它。",
  },
  "karma.settings.stat.karma": { en: "Karma", es: "Karma", zh: "积分" },
  "karma.settings.stat.mindsChanged": {
    en: "People you persuaded",
    es: "Personas que convenciste",
    zh: "你说服的人",
  },
  "karma.settings.stat.ownMindChanges": {
    en: "Times others persuaded you",
    es: "Veces que otros te convencieron",
    zh: "别人说服你的次数",
  },
  "karma.settings.stat.wellArgued": {
    en: "Posts called well argued",
    es: "Publicaciones llamadas bien argumentadas",
    zh: "被认为论证得好的发言",
  },
  "karma.settings.stat.frameworks": {
    en: "Frameworks you cite",
    es: "Marcos que citas",
    zh: "你引用的框架",
  },
  "karma.settings.never": {
    en: "Counts come from your public posts. Your check answers and private notes are never shown.",
    es: "Los números salen de tus publicaciones públicas. Tus respuestas de la prueba y tus notas privadas nunca se muestran.",
    zh: "数字只统计你的公开发言。你的测试答案和私人备注永远不会公开。",
  },
  "karma.settings.alwaysShown": {
    en: "Always shown",
    es: "Siempre visible",
    zh: "始终公开",
  },
  "karma.settings.alwaysShownSpoken": {
    en: "{name}, always shown",
    es: "{name}, siempre visible",
    zh: "{name}，始终公开",
  },
  "karma.settings.shownTo": {
    en: "{name}, shown to others",
    es: "{name}, visible para los demás",
    zh: "{name}，对他人公开",
  },
  "karma.settings.hiddenFrom": {
    en: "{name}, hidden from others",
    es: "{name}, oculto para los demás",
    zh: "{name}，对他人隐藏",
  },
  "karma.settings.markerShown": { en: "Shown", es: "Visible", zh: "公开" },
  "karma.settings.markerHidden": { en: "Hidden", es: "Oculto", zh: "隐藏" },
  "karma.settings.tapToHide": {
    en: "Double-tap to hide.",
    es: "Toca dos veces para ocultar.",
    zh: "轻点两下即可隐藏。",
  },
  "karma.settings.tapToShow": {
    en: "Double-tap to show.",
    es: "Toca dos veces para mostrar.",
    zh: "轻点两下即可公开。",
  },
  "karma.settings.seeProfile": {
    en: "See your profile",
    es: "Ver tu perfil",
    zh: "查看你的资料",
  },
  "karma.settings.saveFailed": {
    en: "That change didn’t save. Try again.",
    es: "Ese cambio no se guardó. Inténtalo de nuevo.",
    zh: "这项更改没有保存。请再试一次。",
  },
  "karma.settings.signInBody": {
    en: "Sign in to choose what others see on your profile.",
    es: "Inicia sesión para elegir lo que los demás ven en tu perfil.",
    zh: "登录后即可选择别人能在你的资料中看到什么。",
  },
} satisfies Catalog;
