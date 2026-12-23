/** Onboarding, sign-in, and update prompts. */
import type { Catalog } from "./types";

export const onboardingStrings = {
  "onboarding.doorsTitle": {
    en: "What brings you to Billion?",
    es: "¿Qué te trae a Billion?",
    zh: "你为什么来用 Billion？",
  },
  "onboarding.doorsDek": {
    en: "Pick one or both.",
    es: "Elige una o las dos.",
    zh: "可以选一个，也可以两个都选。",
  },
  "onboarding.doorBillion": {
    en: "See what government is doing",
    es: "Ver qué hace el gobierno",
    zh: "看看政府在做什么",
  },
  "onboarding.doorBillionLine": {
    en: "Plain-language news on bills and laws.",
    es: "Noticias claras sobre leyes y propuestas.",
    zh: "用大白话讲法案和法律的新闻。",
  },
  "onboarding.doorTrillion": {
    en: "Argue about it, fairly",
    es: "Debatirlo, con juego limpio",
    zh: "公平地辩一辩",
  },
  "onboarding.doorTrillionLine": {
    en: "Debates where reasons win, not volume.",
    es: "Debates donde ganan las razones, no los gritos.",
    zh: "靠道理取胜，而不是靠嗓门。",
  },
  "onboarding.debateTitle": {
    en: "Here, every reply points at exact words.",
    es: "Aquí, cada respuesta señala palabras exactas.",
    zh: "在这里，每条回复都要指着原话。",
  },
  "onboarding.debateExample": {
    en: "Example",
    es: "Ejemplo",
    zh: "示例",
  },
  "onboarding.debateExampleNames": {
    en: "Sam|Rosa",
    es: "Sam|Rosa",
    zh: "小山|小雨",
  },
  "onboarding.debateExampleClaim": {
    en: "Free buses would cut traffic, because {words}.",
    es: "Los autobuses gratis reducirían el tráfico, porque {words}.",
    zh: "公交免费能减少堵车，因为{words}。",
  },
  "onboarding.debateExampleWords": {
    en: "most drivers would switch",
    es: "la mayoría de quienes manejan se cambiaría",
    zh: "大多数开车的人会改坐公交",
  },
  "onboarding.debateExampleReply": {
    en: "I drive, and no bus stops near my job. Free wouldn’t change that.",
    es: "Yo manejo, y ningún autobús para cerca de mi trabajo. Que sea gratis no cambia eso.",
    zh: "我开车上班，公司附近没有公交站。免费也改变不了这一点。",
  },
  "onboarding.debateNoCounts": {
    en: "No like counts and no follower counts.",
    es: "Sin contadores de “me gusta” ni de seguidores.",
    zh: "不显示点赞数，也不显示粉丝数。",
  },
  "onboarding.debateFlags": {
    en: "Billion points out weak reasoning before a post goes up.",
    es: "Billion señala los razonamientos flojos antes de publicar.",
    zh: "发布之前，Billion 会指出站不住脚的推理。",
  },
  "onboarding.pickTitle": {
    en: "Pick a debate to start in",
    es: "Elige un debate para empezar",
    zh: "选一场辩论开始看",
  },
  "onboarding.pickDek": {
    en: "A “Prop” is a law that California voters decide.",
    es: "Una “Prop.” es una ley que deciden los votantes de California.",
    zh: "提案是交给加州选民投票决定的法律。",
  },
  "onboarding.pickAccount": {
    en: "Reading is open. You’ll make an account when you first post.",
    es: "Leer es libre. Crearás una cuenta la primera vez que publiques.",
    zh: "看辩论不用注册。第一次发言时再建账号。",
  },
  "onboarding.pickStart": {
    en: "Start reading",
    es: "Empezar a leer",
    zh: "开始看",
  },
  "onboarding.pickDekBill": {
    en: "A “bill” is an idea for a new law.",
    es: "Un “proyecto de ley” es una idea para una ley nueva.",
    zh: "“法案”是一项还在讨论中的新法律提议。",
  },
  "onboarding.pickError": {
    en: "The debates didn’t load. You can still start reading.",
    es: "No se cargaron los debates. Puedes empezar a leer igual.",
    zh: "辩论没有加载出来。你仍然可以先开始看。",
  },
  "onboarding.offerTitle": {
    en: "Want news on the bills behind this?",
    es: "¿Quieres noticias de las leyes detrás de esto?",
    zh: "想看和这个话题有关的法案新闻吗？",
  },
  "onboarding.offerTitlePuzzle": {
    en: "Want plain news on what government is doing?",
    es: "¿Quieres noticias claras sobre lo que hace el gobierno?",
    zh: "想看通俗易懂的政府动态吗？",
  },
  "onboarding.offerDek": {
    en: "Pick who to follow and what matters to you. We’ll tell you when something moves.",
    es: "Elige a quién seguir y qué te importa. Te avisaremos cuando algo avance.",
    zh: "选好要关注谁、在意什么。有进展时我们会告诉你。",
  },
  "onboarding.offerAccept": {
    en: "Set up Billion",
    es: "Configurar Billion",
    zh: "设置 Billion",
  },
  "onboarding.offerDecline": {
    en: "Not now",
    es: "Ahora no",
    zh: "以后再说",
  },
  "onboarding.bannerSetup": {
    en: "Set up Billion",
    es: "Configurar Billion",
    zh: "设置 Billion",
  },
  "onboarding.bannerLater": {
    en: "Set up Billion later",
    es: "Configura Billion después",
    zh: "稍后设置 Billion",
  },
  "onboarding.bannerSentDebate": {
    en: "{name} sent you this debate",
    es: "{name} te envió este debate",
    zh: "{name} 给你发来了这场辩论",
  },
  "onboarding.bannerSentPuzzle": {
    en: "{name} sent you this puzzle",
    es: "{name} te envió este acertijo",
    zh: "{name} 给你发来了这道题",
  },
  "onboarding.lawTitle": {
    en: "How does an idea become law?",
    es: "¿Cómo se vuelve ley una idea?",
    zh: "一个想法怎样变成法律？",
  },
  "onboarding.lawHint": {
    en: "Drag the white dot around the ring",
    es: "Arrastra el punto blanco por el anillo",
    zh: "沿圆环拖动白色圆点",
  },
  "onboarding.lawStep": {
    en: "Step {step} of 4",
    es: "Paso {step} de 4",
    zh: "第 {step} 步，共 4 步",
  },
  "onboarding.lawNext": {
    en: "Next step",
    es: "Siguiente paso",
    zh: "下一步",
  },
  "onboarding.law0Title": {
    en: "It starts as an idea",
    es: "Empieza como una idea",
    zh: "从一个想法开始",
  },
  "onboarding.law0Body": {
    en: "A written idea for a new law is called a bill.",
    es: "Una idea escrita para una ley nueva se llama proyecto de ley.",
    zh: "写下来的新法律设想叫作法案。",
  },
  "onboarding.law1Title": {
    en: "A small group studies it",
    es: "Un grupo pequeño la estudia",
    zh: "一个小组先研究",
  },
  "onboarding.law1Body": {
    en: "A few lawmakers, called a committee, decide if it goes on.",
    es: "Unos pocos legisladores, la comisión, deciden si sigue.",
    zh: "几位议员组成的委员会决定它能否继续。",
  },
  "onboarding.law2Title": {
    en: "The House votes",
    es: "La Cámara vota",
    zh: "众议院投票",
  },
  "onboarding.law2Body": {
    en: "435 lawmakers vote yes or no.",
    es: "435 legisladores votan sí o no.",
    zh: "435 名众议员投赞成或反对票。",
  },
  "onboarding.law3Title": {
    en: "The Senate votes",
    es: "El Senado vota",
    zh: "参议院投票",
  },
  "onboarding.law3Body": {
    en: "100 senators vote yes or no.",
    es: "100 senadores votan sí o no.",
    zh: "100 名参议员投赞成或反对票。",
  },
  "onboarding.law4Title": {
    en: "The President signs. It’s law!",
    es: "El presidente firma. ¡Ya es ley!",
    zh: "总统签署，成为法律！",
  },
  "onboarding.law4Body": {
    en: "A “no” from the President is called a veto. States work much the same way.",
    es: "Si el presidente dice no, se llama veto. Los estados funcionan de forma parecida.",
    zh: "总统说“不”叫作否决。各州的做法大致相同。",
  },
  "onboarding.decidersTitle": {
    en: "Who do you want to hear about?",
    es: "¿De quién quieres saber?",
    zh: "你想了解谁的动向？",
  },
  "onboarding.decidersDek": {
    en: "Pick at least one.",
    es: "Elige al menos uno.",
    zh: "至少选一个。",
  },
  "onboarding.line.congress": {
    en: "Writes laws for the whole country",
    es: "Hace leyes para todo el país",
    zh: "为全国立法",
  },
  "onboarding.line.state": {
    en: "Writes laws for the state",
    es: "Hace las leyes del estado",
    zh: "为本州立法",
  },
  "onboarding.line.executive": {
    en: "Runs the government",
    es: "Dirige el gobierno",
    zh: "管理政府",
  },
  "onboarding.line.courts": {
    en: "Settle fights about the law",
    es: "Resuelven disputas legales",
    zh: "裁决法律争议",
  },
  "onboarding.topicsTitle": {
    en: "What matters to you?",
    es: "¿Qué te importa?",
    zh: "你关心什么？",
  },
  "onboarding.picked": {
    en: "{done} of {count} picked",
    es: "{done} de {count} elegidos",
    zh: "已选 {done}/{count}",
  },
  "onboarding.alertsTitle": {
    en: "Want a heads-up?",
    es: "¿Quieres avisos?",
    zh: "需要提醒吗？",
  },
  "onboarding.alertsDek": {
    en: "Pick both, one or none.",
    es: "Elige los dos, uno o ninguno.",
    zh: "可以全选、选一个或都不选。",
  },
  "onboarding.example": {
    en: "Example",
    es: "Ejemplo",
    zh: "示例",
  },
  "onboarding.sampleMoveTitle": {
    en: "A bill you saved moved",
    es: "Avanzó un proyecto que guardaste",
    zh: "你收藏的法案有进展",
  },
  "onboarding.sampleMoveBody": {
    en: "Tap to see what changed.",
    es: "Toca para ver qué cambió.",
    zh: "点按查看变化。",
  },
  "onboarding.sampleEveningTitle": {
    en: "Your evening summary",
    es: "Tu resumen de la tarde",
    zh: "今日晚间摘要",
  },
  "onboarding.sampleEveningBody": {
    en: {
      one: "{count} thing changed today.",
      other: "{count} things changed today.",
    },
    es: {
      one: "Hoy cambió {count} cosa.",
      other: "Hoy cambiaron {count} cosas.",
    },
    zh: "今天有 {count} 项变化。",
  },
  "onboarding.sampleNone": {
    en: "No alerts. Open Billion any time.",
    es: "Sin avisos. Abre Billion cuando quieras.",
    zh: "不发提醒。随时打开 Billion 查看。",
  },
  "onboarding.readyNewsTitle": {
    en: "Your news is ready",
    es: "Tus noticias están listas",
    zh: "新闻设置好了",
  },
  "onboarding.readyNextDebates": {
    en: "Next: debates",
    es: "Siguiente: debates",
    zh: "下一步：辩论",
  },
  "onboarding.readyTitle": {
    en: "You’re all set",
    es: "Todo listo",
    zh: "设置完成",
  },
  "onboarding.readyDek": {
    en: "Your picks: {list}.",
    es: "Elegiste: {list}.",
    zh: "你的选择：{list}。",
  },
  "onboarding.readyStart": {
    en: "Show me the news",
    es: "Ver las noticias",
    zh: "查看新闻",
  },
  "onboarding.watch.congress": {
    en: "Congress",
    es: "Congreso",
    zh: "国会",
  },
  "onboarding.watch.executive": {
    en: "The President",
    es: "El presidente",
    zh: "总统",
  },
  "onboarding.watch.courts": {
    en: "Courts",
    es: "Tribunales",
    zh: "法院",
  },
  "onboarding.followEnough": {
    en: "Great. You can change these later.",
    es: "Muy bien. Puedes cambiarlo después.",
    zh: "很好，之后可以修改。",
  },
  "onboarding.followMark": {
    en: "Pick {count}.",
    es: "Elige {count}.",
    zh: "请选 {count} 个。",
  },
  "onboarding.sector.defense": {
    en: "Safety and defense",
    es: "Seguridad y defensa",
    zh: "安全与国防",
  },
  "onboarding.sector.technology": {
    en: "Technology",
    es: "Tecnología",
    zh: "科技",
  },
  "onboarding.sector.fiscal": {
    en: "Jobs and money",
    es: "Empleo y dinero",
    zh: "就业与经济",
  },
  "onboarding.sector.energy": { en: "Energy", es: "Energía", zh: "能源" },
  "onboarding.sector.healthcare": {
    en: "Health",
    es: "Salud",
    zh: "医疗健康",
  },
  "onboarding.sector.infrastructure": {
    en: "Roads and transit",
    es: "Calles y transporte",
    zh: "道路与交通",
  },
  "onboarding.vector.congress": { en: "Congress", es: "Congreso", zh: "国会" },
  "onboarding.vector.state": {
    en: "State legislature",
    es: "Legislatura estatal",
    zh: "州议会",
  },
  "onboarding.vector.executive": {
    en: "Executive orders",
    es: "Órdenes ejecutivas",
    zh: "行政令",
  },
  "onboarding.vector.courts": {
    en: "Federal courts",
    es: "Tribunales federales",
    zh: "联邦法院",
  },
  "onboarding.instantTitle": {
    en: "When something moves",
    es: "Cuando algo avanza",
    zh: "有进展时提醒",
  },
  "onboarding.instantHint": {
    en: "A bill you saved or a new order",
    es: "Un proyecto guardado o una orden nueva",
    zh: "收藏的法案或新的行政命令",
  },
  "onboarding.eveningTitle": {
    en: "One summary at {time}",
    es: "Un resumen a las {time}",
    zh: "每天 {time} 发一份摘要",
  },
  "onboarding.eveningHint": {
    en: "The whole day in one message",
    es: "Todo el día en un solo mensaje",
    zh: "一条消息看完全天",
  },
  "onboarding.soonKicker": {
    en: "Accounts are coming soon",
    es: "Pronto habrá cuentas",
    zh: "账户功能即将推出",
  },
  "onboarding.mailingTitle": {
    en: "Want news about Billion?",
    es: "¿Quieres novedades de Billion?",
    zh: "想了解 Billion 的新动态吗？",
  },
  "onboarding.mailingList": {
    en: "Get an email about new features.",
    es: "Recibe un correo sobre las novedades.",
    zh: "订阅邮件，了解新功能。",
  },
  "onboarding.alreadyOnList": {
    en: "You're already on the list — you're all set.",
    es: "Ya estás en la lista. Todo listo.",
    zh: "你已在列表中，一切就绪。",
  },
  "onboarding.onList": {
    en: "You're on the list — we'll be in touch!",
    es: "Ya estás en la lista. ¡Te escribiremos pronto!",
    zh: "你已加入列表，我们会与你联系！",
  },
  "onboarding.emailPlaceholder": {
    en: "Enter your email",
    es: "Escribe tu correo electrónico",
    zh: "输入你的电子邮箱",
  },
  "onboarding.emailA11y": {
    en: "Email address",
    es: "Correo electrónico",
    zh: "电子邮箱地址",
  },
  "onboarding.submitting": {
    en: "Submitting…",
    es: "Enviando…",
    zh: "正在提交…",
  },
  "onboarding.subscribe": { en: "Subscribe", es: "Suscribirme", zh: "订阅" },
  "onboarding.invalidEmail": {
    en: "Enter a valid email address.",
    es: "Escribe un correo electrónico válido.",
    zh: "请输入有效的电子邮箱地址。",
  },
  "onboarding.genericError": {
    en: "Something went wrong. Please try again.",
    es: "Algo salió mal. Inténtalo de nuevo.",
    zh: "出了点问题，请重试。",
  },
  "claim.soonBody": {
    en: "Sign-in isn’t built yet. Your workspace is already saved on this device — nothing is lost while you explore.",
    es: "El inicio de sesión aún no está disponible. Tu espacio ya está guardado en este dispositivo: no perderás nada mientras exploras.",
    zh: "登录功能尚未上线。你的工作区已保存在此设备上，浏览期间不会丢失任何内容。",
  },
  "claim.gotIt": { en: "Got it", es: "Entendido", zh: "知道了" },
  "claim.ready": {
    en: "Your Billion is ready.",
    es: "Tu Billion está listo.",
    zh: "你的 Billion 已准备就绪。",
  },
  "claim.signals": {
    en: {
      one: "{count} signal selected for your briefing.",
      other: "{count} signals selected for your briefing.",
    },
    es: {
      one: "{count} señal seleccionada para tu resumen.",
      other: "{count} señales seleccionadas para tu resumen.",
    },
    zh: "已为你的简报选择 {count} 个信号。",
  },
  "claim.save": {
    en: "Save your workspace",
    es: "Guarda tu espacio",
    zh: "保存你的工作区",
  },
  "claim.apple": {
    en: "Continue with Apple",
    es: "Continuar con Apple",
    zh: "通过 Apple 继续",
  },
  "claim.google": {
    en: "Continue with Google",
    es: "Continuar con Google",
    zh: "通过 Google 继续",
  },
  "claim.email": {
    en: "Continue with Email",
    es: "Continuar con correo electrónico",
    zh: "通过电子邮箱继续",
  },
  "claim.exploreA11y": {
    en: "Explore first without an account",
    es: "Explorar primero sin una cuenta",
    zh: "先不注册账户，直接浏览",
  },
  "claim.explore": {
    en: "Explore first",
    es: "Explorar primero",
    zh: "先浏览",
  },

  "update.kicker": { en: "UPDATE", es: "ACTUALIZACIÓN", zh: "更新" },
  "update.getting": {
    en: "Getting the latest update…",
    es: "Obteniendo la última actualización…",
    zh: "正在获取最新更新…",
  },
  "update.askTitle": {
    en: "Ready to install?",
    es: "¿Listo para instalar?",
    zh: "现在安装吗？",
  },
  "update.restartingBody": {
    en: "Billion will restart when the latest update is ready.",
    es: "Billion se reiniciará cuando la última actualización esté lista.",
    zh: "最新更新就绪后，Billion 将重新启动。",
  },
  "update.askBody": {
    en: "Restart now to load the update, or keep browsing and it will apply next launch.",
    es: "Reinicia ahora para cargar la actualización, o sigue navegando y se aplicará la próxima vez que abras la app.",
    zh: "立即重启以加载更新，或继续浏览，更新将在下次启动时生效。",
  },
  "update.restartA11y": {
    en: "Restart now to install update",
    es: "Reiniciar ahora para instalar la actualización",
    zh: "立即重启以安装更新",
  },
  "update.updating": {
    en: "Updating…",
    es: "Actualizando…",
    zh: "正在更新…",
  },
  "update.restartNow": {
    en: "Restart now",
    es: "Reiniciar ahora",
    zh: "立即重启",
  },
  "update.dismissA11y": {
    en: "Dismiss update notice",
    es: "Cerrar el aviso de actualización",
    zh: "关闭更新通知",
  },
  "update.notNow": { en: "Not now", es: "Ahora no", zh: "以后再说" },
  "update.ready": {
    en: "An update is ready",
    es: "Hay una actualización lista",
    zh: "有可用更新",
  },
  "update.restartingWhenReady": {
    en: "Restarting when ready",
    es: "Se reiniciará cuando esté lista",
    zh: "就绪后将重启",
  },
  "update.restartToInstall": {
    en: "Restart to install it",
    es: "Reinicia para instalarla",
    zh: "重启即可安装",
  },
  "update.restart": { en: "Restart", es: "Reiniciar", zh: "重启" },
  "update.later": { en: "Later", es: "Más tarde", zh: "稍后" },
  "update.failedTitle": {
    en: "Unable to update",
    es: "No se pudo actualizar",
    zh: "无法更新",
  },
  "update.failedBody": {
    en: "The latest update could not be installed. Please try again in a moment.",
    es: "No se pudo instalar la última actualización. Inténtalo de nuevo en un momento.",
    zh: "无法安装最新更新，请稍后重试。",
  },
} satisfies Catalog;
