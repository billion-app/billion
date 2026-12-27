/** Settings subpages, feedback, notifications, and the legal documents. */
import type { Catalog } from "./types";

export const settingsStrings = {
  "billMap.title": {
    en: "Where it applies",
    es: "Dónde se aplica",
    zh: "适用范围",
  },
  "billMap.state": {
    en: "{place} only",
    es: "Solo {place}",
    zh: "仅限{place}",
  },
  "billMap.federal": {
    en: "The whole United States",
    es: "Todo Estados Unidos",
    zh: "全美国",
  },
  "startup.title": {
    en: "Open the app to",
    es: "Abrir la app en",
    zh: "打开应用时显示",
  },
  "startup.billion": { en: "News", es: "Noticias", zh: "新闻" },
  "startup.trillion": { en: "Debates", es: "Debates", zh: "辩论" },
  // About
  "about.title": { en: "About", es: "Acerca de", zh: "关于" },
  "about.licenses": {
    en: "Open-source licenses",
    es: "Licencias de código abierto",
    zh: "开源许可",
  },
  "about.privacy": { en: "Privacy", es: "Privacidad", zh: "隐私" },
  "about.terms": { en: "Terms", es: "Términos", zh: "条款" },
  "about.upToDate": { en: "Up to date", es: "Actualizada", zh: "已是最新版本" },
  "about.blurbLead": {
    en: "The public record, ",
    es: "El registro público, ",
    zh: "公共记录，",
  },
  "about.blurbEm": {
    en: "worth reading",
    es: "vale la pena leerlo",
    zh: "值得一读",
  },
  "about.blurbEnd": { en: ".", es: ".", zh: "。" },
  "about.version": {
    en: "Version {version}",
    es: "Versión {version}",
    zh: "版本 {version}",
  },
  "about.versionBuild": {
    en: "Version {version} (build {build})",
    es: "Versión {version} (compilación {build})",
    zh: "版本 {version}（构建 {build}）",
  },

  // Alert history
  "alerts.title": { en: "Your alerts", es: "Tus alertas", zh: "你的提醒" },
  "alerts.loading": {
    en: "Loading alerts…",
    es: "Cargando alertas…",
    zh: "正在加载提醒…",
  },
  "alerts.error": {
    en: "Could not load alerts.",
    es: "No se pudieron cargar las alertas.",
    zh: "无法加载提醒。",
  },
  "alerts.empty": {
    en: "Nothing yet.",
    es: "Aún no hay nada.",
    zh: "暂无内容。",
  },
  "alerts.emptySub": {
    en: "When something you follow moves, it lands here.",
    es: "Cuando algo que sigues avance, aparecerá aquí.",
    zh: "你关注的内容有进展时，会显示在这里。",
  },
  "alerts.todayUpper": { en: "TODAY", es: "HOY", zh: "今天" },
  "alerts.yesterdayUpper": { en: "YESTERDAY", es: "AYER", zh: "昨天" },
  "alerts.testTitle": {
    en: "A bill you follow advanced.",
    es: "Un proyecto de ley que sigues avanzó.",
    zh: "你关注的一项法案有了进展。",
  },
  "alerts.testBody": {
    en: "Open it for what changed.",
    es: "Ábrelo para ver qué cambió.",
    zh: "打开查看有何变化。",
  },
  "alerts.billAdvanced": {
    en: "{bill} advanced.",
    es: "{bill} avanzó.",
    zh: "{bill} 有了进展。",
  },

  // Blocked
  "blocked.title": { en: "Blocked", es: "Bloqueados", zh: "已屏蔽" },
  "blocked.empty": {
    en: "Nothing blocked.",
    es: "No hay nada bloqueado.",
    zh: "没有屏蔽任何内容。",
  },
  "blocked.source": { en: "Source", es: "Fuente", zh: "来源" },
  "blocked.topic": { en: "Topic", es: "Tema", zh: "话题" },
  "blocked.unblock": { en: "Unblock", es: "Desbloquear", zh: "取消屏蔽" },
  "blocked.unblockA11y": {
    en: "Unblock {name}",
    es: "Desbloquear {name}",
    zh: "取消屏蔽 {name}",
  },

  // Interests
  "interests.title": { en: "Interests", es: "Intereses", zh: "兴趣" },
  "interests.topicCount": {
    en: { one: "{count} topic", other: "{count} topics" },
    es: { one: "{count} tema", other: "{count} temas" },
    zh: "{count} 个话题",
  },
  "interests.types": { en: "Types", es: "Tipos", zh: "类型" },
  "interests.bills": {
    en: "Bills & resolutions",
    es: "Proyectos de ley y resoluciones",
    zh: "法案与决议",
  },
  "interests.exec": {
    en: "Executive actions",
    es: "Acciones ejecutivas",
    zh: "行政行动",
  },
  "interests.court": {
    en: "Court cases",
    es: "Casos judiciales",
    zh: "法院案件",
  },
  "interests.local": {
    en: "Local & state",
    es: "Local y estatal",
    zh: "地方与州",
  },

  // Edit profile
  "profile.title": {
    en: "Edit Profile",
    es: "Editar perfil",
    zh: "编辑个人资料",
  },
  "profile.name": { en: "Name", es: "Nombre", zh: "姓名" },
  "profile.email": { en: "Email", es: "Correo electrónico", zh: "电子邮件" },
  "profile.changePhoto": {
    en: "Change photo",
    es: "Cambiar foto",
    zh: "更换照片",
  },
  "profile.deleteAccount": {
    en: "Delete account",
    es: "Eliminar cuenta",
    zh: "删除账户",
  },

  // Help
  "help.title": { en: "Help", es: "Ayuda", zh: "帮助" },
  "help.search": {
    en: "Search help…",
    es: "Buscar en la ayuda…",
    zh: "搜索帮助…",
  },
  "help.q1": {
    en: "Where does Billion get its information?",
    es: "¿De dónde obtiene Billion su información?",
    zh: "Billion 的信息从哪里来？",
  },
  "help.a1": {
    en: "Directly from public sources — Congress.gov, the Federal Register, court dockets, and your local government's records. We link the original every time.",
    es: "Directamente de fuentes públicas: Congress.gov, el Federal Register, los expedientes judiciales y los registros de tu gobierno local. Siempre enlazamos el original.",
    zh: "直接来自公开来源——Congress.gov、《联邦公报》、法院案卷以及你所在地方政府的记录。我们每次都会附上原始链接。",
  },
  "help.q2": {
    en: "Is the AI explainer reliable?",
    es: "¿Es confiable la explicación de la IA?",
    zh: "AI 解读可靠吗？",
  },
  "help.a2": {
    en: "It summarizes the official text to make it readable, but it can simplify nuance. Every article links the verbatim source so you can verify.",
    es: "Resume el texto oficial para que sea fácil de leer, pero puede simplificar matices. Cada artículo enlaza la fuente textual para que puedas verificarla.",
    zh: "它会概括官方文本以便阅读，但可能会简化细节。每篇文章都附有原文链接，方便你核实。",
  },
  "help.q3": {
    en: "How does Billion’s summary of each side stay neutral?",
    es: "¿Cómo se mantiene neutral el resumen de cada lado de Billion?",
    zh: "Billion 对双方观点的概括如何保持中立？",
  },
  "help.a3": {
    en: "We put each side’s strongest case next to the other, with sources, instead of blending them into one “neutral” voice. On a bill, each side’s case opens the bill’s debate as a post written by Billion. It says so, nobody votes on it, and it never counts as a reader’s argument.",
    es: "Ponemos los mejores argumentos de cada lado uno junto al otro, con fuentes, en lugar de mezclarlos en una sola voz “neutral”. En un proyecto de ley, el caso de cada lado abre el debate como una publicación escrita por Billion. Lo indica, nadie vota sobre ella y nunca cuenta como el argumento de un lector.",
    zh: "我们把双方最有力的理由并排列出，并附上来源，而不是把它们混成一个“中立”的声音。在法案页面，双方的理由会以 Billion 撰写的帖子开启该法案的辩论。帖子会注明这一点，不参与投票，也从不算作读者的论点。",
  },
  "help.q4": {
    en: "How do I change my district?",
    es: "¿Cómo cambio mi distrito?",
    zh: "如何更改我的选区？",
  },
  "help.a4": {
    en: "Update your address under Elections. We re-pull your ballot automatically.",
    es: "Actualiza tu dirección en Elecciones. Volvemos a cargar tu boleta automáticamente.",
    zh: "在“选举”中更新你的地址，我们会自动重新获取你的选票。",
  },
  "help.q5": {
    en: "Why are some names and documents still in English?",
    es: "¿Por qué algunos nombres y documentos siguen en inglés?",
    zh: "为什么有些名称和文件仍是英文？",
  },
  "help.a5": {
    en: "Billion translates its own interface and explanations. Official ballot text, quotes, source documents, names, and addresses stay as published so you can check them against the original.",
    es: "Billion traduce su propia interfaz y sus explicaciones. El texto oficial de la boleta, las citas, los documentos de origen, los nombres y las direcciones se mantienen tal como se publicaron para que puedas compararlos con el original.",
    zh: "Billion 会翻译自己的界面和解读。官方选票文本、引文、原始文件、姓名和地址均保留发布时的原样，方便你与原文核对。",
  },
  "help.stillStuck": {
    en: "Still stuck?",
    es: "¿Sigues con dudas?",
    zh: "还有问题？",
  },
  "help.sendFeedback": {
    en: "Send feedback",
    es: "Enviar comentarios",
    zh: "发送反馈",
  },

  // Privacy
  "privacy.title": { en: "Privacy", es: "Privacidad", zh: "隐私" },
  "privacy.notice": {
    en: "Reading Billion needs no account. You need one only to join debates, and what you post there is public.",
    es: "Para leer Billion no necesitas una cuenta. Solo la necesitas para participar en los debates, y lo que publiques ahí es público.",
    zh: "阅读 Billion 无需账户。只有参与辩论时才需要账户，你在辩论中发布的内容是公开的。",
  },
  "privacy.collect": {
    en: "What we collect",
    es: "Lo que recopilamos",
    zh: "我们收集的信息",
  },
  "privacy.controls": {
    en: "Your controls",
    es: "Tus controles",
    zh: "你的控制权",
  },
  "privacy.usage": {
    en: "Usage & error diagnostics",
    es: "Uso y diagnósticos de errores",
    zh: "使用情况与错误诊断",
  },
  "privacy.usageSub": {
    en: "App activity and handled errors are linked to a random installation ID, not your name, email, or an advertising ID.",
    es: "La actividad de la aplicación y los errores gestionados se vinculan a un ID de instalación aleatorio, no a tu nombre, correo electrónico ni a un ID publicitario.",
    zh: "应用活动和已处理的错误会关联到一个随机安装 ID，而不是你的姓名、电子邮件或广告 ID。",
  },
  "privacy.address": {
    en: "Your saved address",
    es: "Tu dirección guardada",
    zh: "你保存的地址",
  },
  "privacy.addressSub": {
    en: "Stays on this device and sets your local news. Ballot and district lookups send it through our servers to election data providers; results may be cached on our servers.",
    es: "Se queda en este dispositivo y define tus noticias locales. Para consultar boletas y distritos, se envía a través de nuestros servidores a proveedores de datos electorales; los resultados pueden guardarse en caché en nuestros servidores.",
    zh: "保存在本设备上，并决定你的本地新闻。查询选票和选区时，地址会经我们的服务器发送给选举数据提供方；查询结果可能缓存在我们的服务器上。",
  },
  "privacy.location": {
    en: "Device location (optional)",
    es: "Ubicación del dispositivo (opcional)",
    zh: "设备位置（可选）",
  },
  "privacy.locationSub": {
    en: "Used only when you tap “Use my location.” It fills in an address for you to check. Billion never receives your coordinates.",
    es: "Solo se usa cuando tocas “Usar mi ubicación”. Completa una dirección para que la revises. Billion nunca recibe tus coordenadas.",
    zh: "仅在你点按“使用我的位置”时使用。它会填入一个地址供你核对。Billion 绝不会收到你的坐标。",
  },
  "privacy.noAds": {
    en: "No ads or cross-app tracking",
    es: "Sin anuncios ni rastreo entre aplicaciones",
    zh: "无广告，无跨应用跟踪",
  },
  "privacy.noAdsSub": {
    en: "No advertising identifiers, and we never track you across other companies' apps or sites.",
    es: "No usamos identificadores publicitarios y nunca te rastreamos en aplicaciones o sitios de otras empresas.",
    zh: "我们不使用广告标识符，也绝不会在其他公司的应用或网站上跟踪你。",
  },
  "privacy.editAddress": {
    en: "Edit or clear your address",
    es: "Edita o borra tu dirección",
    zh: "编辑或清除你的地址",
  },
  "privacy.editAddressSub": {
    en: "Change or remove your saved address in Settings → Location.",
    es: "Cambia o elimina tu dirección guardada en Ajustes → Ubicación.",
    zh: "在“设置 → 位置”中更改或删除已保存的地址。",
  },
  "privacy.editAddressHint": {
    en: "Opens Location settings",
    es: "Abre los ajustes de Ubicación",
    zh: "打开位置设置",
  },
  "privacy.permission": {
    en: "Location permission",
    es: "Permiso de ubicación",
    zh: "定位权限",
  },
  "privacy.permissionSub": {
    en: "Turn Billion’s location access on or off in your device settings.",
    es: "Activa o desactiva el acceso de Billion a la ubicación en los ajustes del dispositivo.",
    zh: "在设备设置中开启或关闭 Billion 的定位权限。",
  },
  "privacy.permissionSubWeb": {
    en: "Manage location access in your browser’s site settings.",
    es: "Administra el acceso a la ubicación en los ajustes del sitio de tu navegador.",
    zh: "在浏览器的网站设置中管理定位权限。",
  },
  "privacy.permissionHint": {
    en: "Opens device settings",
    es: "Abre los ajustes del dispositivo",
    zh: "打开设备设置",
  },
  "privacy.stopAnalytics": {
    en: "Stop analytics",
    es: "Detener las analíticas",
    zh: "停止分析",
  },
  "privacy.stopAnalyticsSub": {
    en: "Uninstalling Billion stops all analytics collection from this device.",
    es: "Desinstalar Billion detiene toda la recopilación de analíticas desde este dispositivo.",
    zh: "卸载 Billion 将停止从本设备收集任何分析数据。",
  },
  "privacy.access": {
    en: "Access or delete your data",
    es: "Accede a tus datos o elimínalos",
    zh: "访问或删除你的数据",
  },
  "privacy.accessSub": {
    en: "Email {email} and we'll help with any request.",
    es: "Escribe a {email} y te ayudaremos con cualquier solicitud.",
    zh: "发送邮件至 {email}，我们会协助处理任何请求。",
  },
  "privacy.readPolicy": {
    en: "Read full Privacy Policy",
    es: "Leer la Política de privacidad completa",
    zh: "阅读完整隐私政策",
  },

  // Feedback (settings and tab)
  "feedback.title": {
    en: "Send Feedback",
    es: "Enviar comentarios",
    zh: "发送反馈",
  },
  "feedback.tabTitle": { en: "Feedback", es: "Comentarios", zh: "反馈" },
  "feedback.category": { en: "Category", es: "Categoría", zh: "类别" },
  "feedback.bug": { en: "Bug report", es: "Informe de error", zh: "错误报告" },
  "feedback.idea": {
    en: "Feature idea",
    es: "Idea de función",
    zh: "功能建议",
  },
  "feedback.content": {
    en: "Content issue",
    es: "Problema de contenido",
    zh: "内容问题",
  },
  "feedback.details": { en: "Details", es: "Detalles", zh: "详情" },
  "feedback.placeholder": {
    en: "Tell us what happened or what you'd love to see…",
    es: "Cuéntanos qué pasó o qué te gustaría ver…",
    zh: "告诉我们发生了什么，或你希望看到什么…",
  },
  "feedback.attached": {
    en: "App version {version} attached automatically.",
    es: "La versión {version} de la aplicación se adjunta automáticamente.",
    zh: "将自动附上应用版本 {version}。",
  },
  "feedback.sending": { en: "Sending…", es: "Enviando…", zh: "正在发送…" },
  "feedback.submit": {
    en: "Submit feedback",
    es: "Enviar comentarios",
    zh: "提交反馈",
  },
  "feedback.emailUs": {
    en: "Email us at {email}",
    es: "Escríbenos a {email}",
    zh: "发送邮件至 {email}",
  },
  "feedback.englishNote": {
    en: "You can write in any language.",
    es: "Puedes escribir en cualquier idioma.",
    zh: "你可以用任何语言填写。",
  },
  "feedback.legal": {
    en: "Terms and Privacy Policy",
    es: "Términos y Política de privacidad",
    zh: "条款与隐私政策",
  },
  "feedback.alreadySent": {
    en: "Already sent",
    es: "Ya enviado",
    zh: "已发送",
  },
  "feedback.alreadySentBody": {
    en: "Give us a moment before sending another.",
    es: "Espera un momento antes de enviar otro.",
    zh: "请稍等片刻再发送下一条。",
  },
  "feedback.sent": {
    en: "Feedback sent",
    es: "Comentarios enviados",
    zh: "反馈已发送",
  },
  "feedback.sentBody": {
    en: "Thanks. We read every note.",
    es: "Gracias. Leemos cada mensaje.",
    zh: "谢谢。我们会阅读每一条反馈。",
  },
  "feedback.sendFailed": {
    en: "Couldn’t send feedback",
    es: "No se pudieron enviar los comentarios",
    zh: "无法发送反馈",
  },
  "feedback.tryLater": {
    en: "Please try again in a moment.",
    es: "Inténtalo de nuevo en un momento.",
    zh: "请稍后再试。",
  },
  "feedback.mailFailed": {
    en: "Couldn’t open your mail app",
    es: "No se pudo abrir tu aplicación de correo",
    zh: "无法打开你的邮件应用",
  },
  "feedback.mailFailedBody": {
    en: "Please email us directly at {email}.",
    es: "Escríbenos directamente a {email}.",
    zh: "请直接发送邮件至 {email}。",
  },

  // Notifications
  "notify.title": { en: "Notifications", es: "Notificaciones", zh: "通知" },
  "notify.dek": {
    en: "Stay informed without being overwhelmed.",
    es: "Mantente informado sin sentirte abrumado.",
    zh: "及时了解，而不被信息淹没。",
  },
  "notify.important": {
    en: "Important updates",
    es: "Novedades importantes",
    zh: "重要动态",
  },
  "notify.breaking": { en: "BREAKING", es: "ÚLTIMA HORA", zh: "突发" },
  "notify.breakingSub": {
    en: "Rare, human-reviewed developments",
    es: "Novedades poco frecuentes revisadas por personas",
    zh: "少量经人工审核的重大进展",
  },
  "notify.following": {
    en: "Things you follow",
    es: "Lo que sigues",
    zh: "你关注的内容",
  },
  "notify.followingSub": {
    en: "Bills and city decisions",
    es: "Proyectos de ley y decisiones municipales",
    zh: "法案与市政决策",
  },
  "notify.exec": {
    en: "Executive orders",
    es: "Órdenes ejecutivas",
    zh: "行政令",
  },
  "notify.execSub": {
    en: "When a new executive order is published",
    es: "Cuando se publica una nueva orden ejecutiva",
    zh: "有新的行政令发布时",
  },
  "notify.newBills": {
    en: "New bills in Congress",
    es: "Nuevos proyectos de ley en el Congreso",
    zh: "国会新法案",
  },
  "notify.newBillsSub": {
    en: "Recently introduced bills. One alert per bill.",
    es: "Proyectos presentados recientemente. Una alerta por proyecto.",
    zh: "近期提出的法案。每项法案通知一次。",
  },
  "notify.brief": { en: "Daily Brief", es: "Resumen diario", zh: "每日简报" },
  "notify.briefSub": {
    en: "A concise summary each morning",
    es: "Un resumen breve cada mañana",
    zh: "每天早上的简明摘要",
  },
  "notify.recap": {
    en: "Evening Recap",
    es: "Resumen de la tarde",
    zh: "晚间回顾",
  },
  "notify.recapSub": {
    en: "What changed today",
    es: "Lo que cambió hoy",
    zh: "今天有哪些变化",
  },
  "notify.delivery": { en: "Delivery", es: "Entrega", zh: "推送方式" },
  "notify.quietHours": {
    en: "Quiet hours",
    es: "Horas de silencio",
    zh: "免打扰时段",
  },
  "notify.from": { en: "From", es: "Desde", zh: "从" },
  "notify.until": { en: "Until", es: "Hasta", zh: "至" },
  "notify.hourA11y": {
    en: "{label} {time}. Tap to move one hour later.",
    es: "{label} {time}. Toca para retrasar una hora.",
    zh: "{label} {time}。轻点可推迟一小时。",
  },
  "notify.testA11y": {
    en: "Send a test notification",
    es: "Enviar una notificación de prueba",
    zh: "发送测试通知",
  },
  "notify.test": {
    en: "Test notification",
    es: "Notificación de prueba",
    zh: "测试通知",
  },
  "notify.testHint": {
    en: "Lock-screen only. Tap it to open that bill.",
    es: "Solo en la pantalla de bloqueo. Tócala para abrir ese proyecto de ley.",
    zh: "仅在锁屏显示。轻点即可打开该法案。",
  },
  "notify.history": { en: "Your alerts", es: "Tus alertas", zh: "你的提醒" },
  "notify.historySub": {
    en: "A record of what we sent.",
    es: "Un registro de lo que enviamos.",
    zh: "我们已发送内容的记录。",
  },
  "notify.pushUnavailable": {
    en: "Push registration unavailable. Check this phone's notification permissions and try again.",
    es: "El registro de notificaciones no está disponible. Revisa los permisos de notificación de este teléfono e inténtalo de nuevo.",
    zh: "推送注册不可用。请检查本手机的通知权限后重试。",
  },
  "notify.expoAccepted": {
    en: "Expo accepted the test. Check this phone's notifications for delivery.",
    es: "Expo aceptó la prueba. Revisa las notificaciones de este teléfono para confirmar la entrega.",
    zh: "Expo 已接受测试。请查看本手机的通知以确认是否送达。",
  },
  "notify.sendFailed": {
    en: "Could not send the alert.",
    es: "No se pudo enviar la alerta.",
    zh: "无法发送提醒。",
  },
  "notify.sendFailedDetail": {
    en: "Could not send the alert. {detail}",
    es: "No se pudo enviar la alerta. {detail}",
    zh: "无法发送提醒。{detail}",
  },
  "notify.denied": {
    en: "Notifications are off on this phone.",
    es: "Las notificaciones están desactivadas en este teléfono.",
    zh: "本手机已关闭通知。",
  },
  "notify.rebuild": {
    en: "This Dev Client needs a rebuild before it can send alerts.",
    es: "Este Dev Client necesita recompilarse antes de poder enviar alertas.",
    zh: "此 Dev Client 需要重新构建后才能发送提醒。",
  },
  "notify.cannotSend": {
    en: "This build cannot send lock-screen alerts yet.",
    es: "Esta versión aún no puede enviar alertas a la pantalla de bloqueo.",
    zh: "此版本暂时无法发送锁屏提醒。",
  },
  "notify.testArrives": {
    en: {
      one: "Lock the phone (Cmd+L). It arrives in {count} second. Long-press the banner for the dark card.",
      other:
        "Lock the phone (Cmd+L). It arrives in {count} seconds. Long-press the banner for the dark card.",
    },
    es: {
      one: "Bloquea el teléfono (Cmd+L). Llegará en {count} segundo. Mantén pulsado el aviso para ver la tarjeta oscura.",
      other:
        "Bloquea el teléfono (Cmd+L). Llegará en {count} segundos. Mantén pulsado el aviso para ver la tarjeta oscura.",
    },
    zh: "锁定手机（Cmd+L）。通知将在 {count} 秒后到达。长按横幅可查看深色卡片。",
  },
  "notify.quietWait": {
    en: "Quiet hours — it will wait until {time}.",
    es: "Horas de silencio: esperará hasta las {time}.",
    zh: "免打扰时段——将等到 {time} 再推送。",
  },
  "notify.sentLock": {
    en: "Sent to the lock screen. Tap it to open.",
    es: "Enviada a la pantalla de bloqueo. Tócala para abrirla.",
    zh: "已发送到锁屏。轻点即可打开。",
  },

  // Saved
  "saved.title": { en: "Saved", es: "Guardados", zh: "已保存" },
  "saved.removeA11y": {
    en: "Remove from saved",
    es: "Quitar de guardados",
    zh: "从已保存中移除",
  },
  "saved.stillOnDevice": {
    en: "Saved records are still on this device.",
    es: "Los registros guardados siguen en este dispositivo.",
    zh: "已保存的记录仍在本设备上。",
  },
  "saved.count": {
    en: "{count} saved",
    es: { one: "{count} guardado", other: "{count} guardados" },
    zh: "已保存 {count} 项",
  },
  "saved.empty": {
    en: "Nothing saved yet",
    es: "Aún no has guardado nada",
    zh: "还没有保存任何内容",
  },
  "saved.emptySub": {
    en: "Tap the bookmark on a bill, a case, or an order to come back to it.",
    es: "Toca el marcador de un proyecto de ley, un caso o una orden para volver a él más tarde.",
    zh: "轻点法案、案件或行政令上的书签，以便稍后再看。",
  },

  // Terms & Privacy documents
  "terms.title": {
    en: "Terms & Privacy",
    es: "Términos y privacidad",
    zh: "条款与隐私",
  },
  "terms.lastUpdated": {
    en: "Last updated {date}",
    es: "Última actualización: {date}",
    zh: "最后更新：{date}",
  },
  "terms.translationNote": {
    en: "Translated from English. Choose English in the language menu to read the original wording.",
    es: "Traducido del inglés. Elige English en el menú de idioma para leer el texto original.",
    zh: "译自英文。可在语言菜单中选择 English 阅读原文。",
  },
  "terms.tosTitle": {
    en: "Terms of Service",
    es: "Términos del servicio",
    zh: "服务条款",
  },
  "terms.privacyTitle": {
    en: "Privacy Policy",
    es: "Política de privacidad",
    zh: "隐私政策",
  },
  "terms.t1Title": {
    en: "1. Acceptance of Terms",
    es: "1. Aceptación de los términos",
    zh: "1. 条款的接受",
  },
  "terms.t1Body": {
    en: "By accessing our website, joining our waitlist, or downloading and using the Billion application ('the App'), you agree to be bound by these Terms of Service. If you do not agree, do not use our services.",
    es: "Al acceder a nuestro sitio web, unirte a nuestra lista de espera o descargar y usar la aplicación Billion (“la Aplicación”), aceptas quedar sujeto a estos Términos del servicio. Si no estás de acuerdo, no uses nuestros servicios.",
    zh: "访问我们的网站、加入候补名单，或下载并使用 Billion 应用（“本应用”），即表示你同意受本服务条款的约束。如果你不同意，请不要使用我们的服务。",
  },
  "terms.t2Title": {
    en: "2. Description of Service",
    es: "2. Descripción del servicio",
    zh: "2. 服务说明",
  },
  "terms.t2Body": {
    en: "Billion provides AI-generated summaries and analyses of publicly available government documents, together with civic and election information compiled from public and third-party sources, for informational and civic-education purposes only. This is not legal, financial, or professional advice. Always verify information through the primary sources we link to.",
    es: "Billion ofrece resúmenes y análisis generados por IA de documentos gubernamentales de acceso público, junto con información cívica y electoral recopilada de fuentes públicas y de terceros, solo con fines informativos y de educación cívica. No constituye asesoramiento legal, financiero ni profesional. Verifica siempre la información en las fuentes primarias que enlazamos.",
    zh: "Billion 提供由 AI 生成的公开政府文件摘要与分析，以及从公共和第三方来源汇编的公民与选举信息，仅供参考和公民教育之用。这不构成法律、财务或专业建议。请始终通过我们链接的原始来源核实信息。",
  },
  "terms.t3Title": {
    en: "3. Eligibility",
    es: "3. Requisitos",
    zh: "3. 使用资格",
  },
  "terms.t3Body": {
    en: "You must be at least 13 years of age to use our services. If you are under 18, you represent that you have obtained parental or guardian consent.",
    es: "Debes tener al menos 13 años para usar nuestros servicios. Si eres menor de 18 años, declaras que cuentas con el consentimiento de tus padres o tutores.",
    zh: "你必须年满 13 周岁才能使用我们的服务。如果你未满 18 周岁，即表示你已获得父母或监护人的同意。",
  },
  "terms.t4Title": {
    en: "4. Prohibited Conduct",
    es: "4. Conductas prohibidas",
    zh: "4. 禁止行为",
  },
  "terms.t4Body": {
    en: "You agree not to: (a) reverse-engineer or decompile any part of the App; (b) interfere with or disrupt our infrastructure; (c) scrape or harvest data using automated means; or (d) use the App to distribute misleading or unlawful content.",
    es: "Aceptas no: (a) aplicar ingeniería inversa ni descompilar ninguna parte de la Aplicación; (b) interferir con nuestra infraestructura ni interrumpirla; (c) extraer o recopilar datos por medios automatizados; ni (d) usar la Aplicación para difundir contenido engañoso o ilegal.",
    zh: "你同意不会：(a) 对本应用的任何部分进行逆向工程或反编译；(b) 干扰或破坏我们的基础设施；(c) 使用自动化手段抓取或收集数据；或 (d) 利用本应用传播误导性或违法内容。",
  },
  "terms.tAccountTitle": {
    en: "5. Accounts",
    es: "5. Cuentas",
    zh: "5. 账户",
  },
  "terms.tAccountBody": {
    en: "You don't need an account to read Billion. To take part in debates, you need one. Keep your passkey and sign-in secure; you are responsible for what is posted from your account. Use one account per person. Do not create accounts to get around limits or moderation, and do not pretend to be someone else. You can delete your account at any time in the app. We may limit, suspend or close accounts that break these Terms.",
    es: "No necesitas una cuenta para leer Billion. Para participar en los debates, sí la necesitas. Mantén seguros tu llave de acceso y tu inicio de sesión; eres responsable de lo que se publique desde tu cuenta. Usa una cuenta por persona. No crees cuentas para evadir límites o la moderación, ni te hagas pasar por otra persona. Puedes eliminar tu cuenta en cualquier momento desde la aplicación. Podemos limitar, suspender o cerrar las cuentas que incumplan estos Términos.",
    zh: "阅读 Billion 无需账户，但参与辩论需要账户。请妥善保管你的通行密钥和登录方式；你需要对通过你的账户发布的内容负责。每人只能使用一个账户。不得为规避限制或内容管理而创建账户，也不得冒充他人。你可以随时在应用中删除账户。对于违反本条款的账户，我们可能会限制、暂停或关闭。",
  },
  "terms.tDebateTitle": {
    en: "6. Debates and Community Rules",
    es: "6. Debates y normas de la comunidad",
    zh: "6. 辩论与社区规则",
  },
  "terms.tDebateBody": {
    en: "What you write in a debate stays yours. By posting it, you give Billion a worldwide, non-exclusive, royalty-free license to host, show, copy and share it in Billion and in share cards made from Billion, so that others can read it and reply. Your posts are public.\n\nArgue with claims, not people. Do not post threats, harassment, or slurs or hate aimed at people for who they are; anyone's private information, such as a phone number, email or home address; spam, advertising, or the same post again and again; anything illegal or that infringes someone else's rights; or claims to be someone you are not or to speak for a campaign you don't represent. Quote sources honestly.\n\nBillion checks posts automatically before they are published, and may refuse, hide or remove posts and limit or close accounts that break these rules. A post that several people report is hidden until a moderator reviews it. If you think we got a decision wrong, email us at {email} and we will look again. Billion does not endorse what people post. People's posts are their own views, not Billion's explanations; official arguments are quoted from the official voter guide.",
    es: "Lo que escribes en un debate sigue siendo tuyo. Al publicarlo, le otorgas a Billion una licencia mundial, no exclusiva y libre de regalías para alojarlo, mostrarlo, copiarlo y compartirlo en Billion y en las tarjetas para compartir creadas desde Billion, para que otras personas puedan leerlo y responder. Tus publicaciones son públicas.\n\nDiscute las ideas, no a las personas. No publiques amenazas, acoso, ni insultos u odio contra personas por quiénes son; información privada de nadie, como un teléfono, un correo o una dirección; spam, publicidad o la misma publicación una y otra vez; nada ilegal o que infrinja los derechos de otra persona; ni afirmes ser alguien que no eres o hablar en nombre de una campaña que no representas. Cita las fuentes con honestidad.\n\nBillion revisa automáticamente las publicaciones antes de publicarlas, y puede rechazar, ocultar o quitar publicaciones, y limitar o cerrar cuentas que incumplan estas normas. Una publicación que reportan varias personas se oculta hasta que un moderador la revisa. Si crees que nos equivocamos en una decisión, escríbenos a {email} y la revisaremos de nuevo. Billion no respalda lo que publican las personas. Las publicaciones de las personas son sus propias opiniones, no explicaciones de Billion; los argumentos oficiales se citan de la guía oficial para votantes.",
    zh: "你在辩论中写的内容仍归你所有。发布即表示你授予 Billion 一项全球性、非独占、免版税的许可，可在 Billion 及由 Billion 生成的分享卡片中托管、展示、复制和分享这些内容，以便他人阅读和回复。你发布的内容是公开的。\n\n请针对观点，而不是针对人。不得发布：威胁、骚扰，或因他人身份而针对其的侮辱或仇恨言论；任何人的隐私信息，如电话号码、电子邮件或家庭住址；垃圾信息、广告或反复发布相同内容；任何违法或侵犯他人权利的内容；或冒充他人、假称代表你并不代表的竞选团体。请诚实地引用来源。\n\nBillion 会在内容发布前进行自动检查，并可能拒绝、隐藏或删除违反这些规则的内容，限制或关闭相关账户。被多人举报的内容会先隐藏，直到管理员审核。如果你认为我们的决定有误，请发邮件至 {email}，我们会重新审核。Billion 不为用户发布的内容背书。用户的内容代表其本人观点，并非 Billion 的解读；官方论点引自官方选民指南。",
  },
  "terms.pAccountTitle": {
    en: "11. Accounts",
    es: "11. Cuentas",
    zh: "11. 账户",
  },
  "terms.pAccountBody": {
    en: "You can read everything in Billion without an account. You need one only to take part in debates: to post arguments and replies, review or report posts, or take the skills check. You create an account with a passkey or Sign in with Apple.\n\nFor an account we store the name and email address your sign-in method gives us (Sign in with Apple lets you hide your email and send us a relay address instead), the email you add for recovery if you choose to (we use it only to send you sign-in codes, and no one else sees it), your passkey's public key (never your device's private key, fingerprint or face data), and, for each signed-in session, when it started, its IP address and your device's browser or app description. We use the session details to keep your account secure and to limit abuse.\n\nWe also store what you do in debates: your posts, your skills-check answers and results, the reviews and reports you send, when you say a post changed your mind, which of your debate stats you choose to show publicly, the picture you choose, and your private agree or disagree marks, which only you can see.\n\nWe keep account data while your account exists. You can delete your account in the app at any time. Deleting it removes your sign-ins, sessions, profile, skills-check results, private marks, reviews, reports and mind changes, and deletes the posts you wrote. If someone replied to a post of yours, that post stays in the debate as an empty placeholder with no name or words, so their replies keep their place.",
    es: "Puedes leer todo en Billion sin una cuenta. Solo la necesitas para participar en los debates: publicar argumentos y respuestas, revisar o reportar publicaciones, o hacer la prueba de habilidades. Creas una cuenta con una llave de acceso (passkey) o con Iniciar sesión con Apple.\n\nPara una cuenta guardamos el nombre y el correo electrónico que nos da tu método de inicio de sesión (Iniciar sesión con Apple te permite ocultar tu correo y enviarnos una dirección de reenvío), el correo que añadas para recuperar tu cuenta si decides hacerlo (solo lo usamos para enviarte códigos de inicio de sesión y nadie más lo ve), la clave pública de tu llave de acceso (nunca la clave privada de tu dispositivo ni tus datos de huella o rostro) y, por cada sesión iniciada, cuándo empezó, su dirección IP y la descripción del navegador o la aplicación de tu dispositivo. Usamos los datos de la sesión para mantener segura tu cuenta y limitar el abuso.\n\nTambién guardamos lo que haces en los debates: tus publicaciones, tus respuestas y resultados de la prueba de habilidades, las revisiones y los reportes que envías, cuándo dices que una publicación te hizo cambiar de opinión, qué estadísticas del debate eliges mostrar públicamente, la imagen que eliges y tus marcas privadas de acuerdo o desacuerdo, que solo tú puedes ver.\n\nConservamos los datos de la cuenta mientras exista. Puedes eliminar tu cuenta en la aplicación en cualquier momento. Al eliminarla se borran tus inicios de sesión, sesiones, perfil, resultados de la prueba de habilidades, marcas privadas, revisiones, reportes y cambios de opinión, y se eliminan las publicaciones que escribiste. Si alguien respondió a una publicación tuya, esa publicación queda en el debate como un espacio vacío, sin nombre ni texto, para que sus respuestas conserven su lugar.",
    zh: "无需账户即可阅读 Billion 的全部内容。只有参与辩论时才需要账户：发布论点和回复、评审或举报内容，或参加技能测试。你可以使用通行密钥（passkey）或“通过 Apple 登录”创建账户。\n\n对于账户，我们会保存你的登录方式提供给我们的姓名和电子邮件地址（“通过 Apple 登录”允许你隐藏邮箱，改为向我们提供转发地址）、你选择添加的找回邮箱（只用于向你发送登录验证码，其他人看不到）、你的通行密钥的公钥（绝不包括设备上的私钥、指纹或面部数据），以及每次登录会话的开始时间、IP 地址和设备的浏览器或应用描述。我们使用会话信息来保障账户安全并限制滥用。\n\n我们还会保存你在辩论中的活动：你发布的内容、技能测试的答案和结果、你提交的评审和举报、你表示某条内容改变了你想法的记录、你选择公开显示的辩论统计、你选择的头像，以及只有你能看到的私人同意或不同意标记。\n\n只要你的账户存在，我们就会保留账户数据。你可以随时在应用中删除账户。删除后，你的登录方式、会话、个人资料、技能测试结果、私人标记、评审、举报和想法改变记录都会被移除，你发布的内容也会被删除。如果有人回复了你的某条内容，该内容会以没有姓名和文字的空白占位形式保留在辩论中，以便他人的回复保持原位。",
  },
  "terms.pDebateTitle": {
    en: "12. Public Debates and Moderation",
    es: "12. Debates públicos y moderación",
    zh: "12. 公开辩论与内容管理",
  },
  "terms.pDebateBody": {
    en: "What you post in a debate is public. Anyone, signed in or not, can read it along with your first name, the first letter of your last name, and the picture you chose. Other people's replies, reviews and reports about your posts are tied to their accounts the same way.\n\nSources you cite are public too. When you quote a web page, Billion's server visits the link to check your quote and saves a copy of the page, which anyone can open from your post. Billion identifies itself on that visit only as Billion, never as you. Screenshots you attach are stored and shown with your post.\n\nBefore a post is published, an automated check looks for phone numbers, email addresses, street addresses, slurs, threats, too many links, and the same words posted twice in one place. A post that fails is not published, and you are told what to fix. The check does not judge whether a claim is true or which side it takes. We also limit how much one account can post and report each hour and each day.\n\nReports and any note you add are seen only by Billion's moderators. A post that several people report is hidden until a moderator reviews it. Moderators see the post, the reports and the author's account name, and each decision is recorded with who made it and when. If you ask for writing suggestions while drafting, your draft is sent to a language model that Billion runs for this purpose.",
    es: "Lo que publicas en un debate es público. Cualquier persona, con o sin sesión iniciada, puede leerlo junto con tu nombre, la inicial de tu apellido y la imagen que elegiste. Las respuestas, revisiones y reportes de otras personas sobre tus publicaciones quedan vinculados a sus cuentas de la misma manera.\n\nLas fuentes que citas también son públicas. Cuando citas una página web, el servidor de Billion visita el enlace para comprobar tu cita y guarda una copia de la página, que cualquiera puede abrir desde tu publicación. En esa visita, Billion se identifica solo como Billion, nunca como tú. Las capturas de pantalla que adjuntas se guardan y se muestran con tu publicación.\n\nAntes de publicar algo, una revisión automática busca números de teléfono, correos electrónicos, direcciones, insultos, amenazas, demasiados enlaces y el mismo texto publicado dos veces en el mismo lugar. Una publicación que no pasa la revisión no se publica, y te decimos qué corregir. La revisión no juzga si una afirmación es verdadera ni qué postura toma. También limitamos cuánto puede publicar y reportar una cuenta cada hora y cada día.\n\nSolo los moderadores de Billion ven los reportes y las notas que agregues. Una publicación que reportan varias personas se oculta hasta que un moderador la revisa. Los moderadores ven la publicación, los reportes y el nombre de la cuenta del autor, y cada decisión queda registrada con quién la tomó y cuándo. Si pides sugerencias de redacción mientras escribes, tu borrador se envía a un modelo de lenguaje que Billion opera con ese fin.",
    zh: "你在辩论中发布的内容是公开的。任何人无论是否登录，都可以看到这些内容，以及你的名字、姓氏首字母和你选择的头像。其他人对你的内容所作的回复、评审和举报，同样会与他们的账户关联。\n\n你引用的来源也是公开的。当你引用网页时，Billion 的服务器会访问该链接以核对引文，并保存一份页面副本，任何人都可以从你的内容中打开。访问时 Billion 只以 Billion 的身份出现，绝不会以你的身份出现。你附上的截图会被保存并随你的内容一起显示。\n\n内容发布前，自动检查会查找电话号码、电子邮件地址、街道地址、侮辱性词语、威胁、过多链接，以及在同一处重复发布的相同文字。未通过检查的内容不会发布，我们会告诉你需要修改什么。该检查不判断观点是否正确，也不判断它支持哪一方。我们还会限制每个账户每小时和每天可发布及举报的数量。\n\n只有 Billion 的管理员能看到举报和你附加的说明。被多人举报的内容会先隐藏，直到管理员审核。管理员可以看到该内容、举报以及作者的账户名称，每项决定都会记录由谁在何时作出。如果你在撰写时请求写作建议，你的草稿会被发送到 Billion 为此运行的语言模型。",
  },
  "terms.t5Title": {
    en: "7. Intellectual Property",
    es: "7. Propiedad intelectual",
    zh: "7. 知识产权",
  },
  "terms.t5Body": {
    en: "All original content, design, and software are the property of Billion and protected by applicable intellectual property laws. Government documents are in the public domain. You receive a limited, non-exclusive, non-transferable license for personal, non-commercial use only.",
    es: "Todo el contenido original, el diseño y el software son propiedad de Billion y están protegidos por las leyes de propiedad intelectual aplicables. Los documentos gubernamentales son de dominio público. Recibes una licencia limitada, no exclusiva e intransferible solo para uso personal y no comercial.",
    zh: "所有原创内容、设计和软件均为 Billion 的财产，受适用的知识产权法律保护。政府文件属于公有领域。你获得的是有限的、非排他性的、不可转让的许可，仅限个人非商业用途。",
  },
  "terms.t6Title": {
    en: "8. AI-Generated Content Disclaimer",
    es: "8. Aviso sobre contenido generado por IA",
    zh: "8. AI 生成内容免责声明",
  },
  "terms.t6Body": {
    en: "Summaries and other automated content are generated by AI and may contain errors or omissions. Election and ballot information is compiled from government and third-party sources and may be incomplete or out of date. Billion is not liable for decisions made in reliance on this content — always confirm details with official sources before relying on them.",
    es: "Los resúmenes y otros contenidos automatizados se generan con IA y pueden contener errores u omisiones. La información sobre elecciones y boletas se recopila de fuentes gubernamentales y de terceros, y puede estar incompleta o desactualizada. Billion no se hace responsable de las decisiones tomadas con base en este contenido; confirma siempre los detalles con fuentes oficiales antes de confiar en ellos.",
    zh: "摘要及其他自动化内容由 AI 生成，可能存在错误或遗漏。选举和选票信息汇编自政府和第三方来源，可能不完整或已过时。Billion 对依据这些内容作出的决定不承担责任——在依赖之前，请务必向官方来源确认细节。",
  },
  "terms.t7Title": {
    en: "9. Disclaimer of Warranties",
    es: "9. Exención de garantías",
    zh: "9. 免责声明",
  },
  "terms.t7Body": {
    en: "THE APP IS PROVIDED 'AS IS' WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, OR NON-INFRINGEMENT.",
    es: "LA APLICACIÓN SE PROPORCIONA “TAL CUAL”, SIN GARANTÍAS DE NINGÚN TIPO, EXPRESAS O IMPLÍCITAS, INCLUIDAS LAS GARANTÍAS DE COMERCIABILIDAD, IDONEIDAD PARA UN FIN DETERMINADO O NO INFRACCIÓN.",
    zh: "本应用按“现状”提供，不附带任何形式的明示或默示保证，包括但不限于适销性、特定用途适用性或不侵权的保证。",
  },
  "terms.t8Title": {
    en: "10. Limitation of Liability",
    es: "10. Limitación de responsabilidad",
    zh: "10. 责任限制",
  },
  "terms.t8Body": {
    en: "TO THE FULLEST EXTENT PERMITTED BY LAW, BILLION SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES ARISING FROM YOUR USE OF OUR SERVICES.",
    es: "EN LA MÁXIMA MEDIDA PERMITIDA POR LA LEY, BILLION NO SERÁ RESPONSABLE DE NINGÚN DAÑO INDIRECTO, INCIDENTAL, ESPECIAL, CONSECUENTE O PUNITIVO DERIVADO DEL USO DE NUESTROS SERVICIOS.",
    zh: "在法律允许的最大范围内，Billion 不对因你使用我们的服务而产生的任何间接、附带、特殊、后果性或惩罚性损害承担责任。",
  },
  "terms.t9Title": {
    en: "11. Governing Law",
    es: "11. Ley aplicable",
    zh: "11. 适用法律",
  },
  "terms.t9Body": {
    en: "These Terms are governed by the laws of the State of California, without regard to conflict-of-law principles.",
    es: "Estos Términos se rigen por las leyes del estado de California, sin tener en cuenta los principios sobre conflicto de leyes.",
    zh: "本条款受加利福尼亚州法律管辖，不考虑法律冲突原则。",
  },
  "terms.t10Title": {
    en: "12. Changes to These Terms",
    es: "12. Cambios en estos Términos",
    zh: "12. 本条款的变更",
  },
  "terms.t10Body": {
    en: "We may update these Terms from time to time. When we do, we will revise the 'Last updated' date shown above, and where we have your contact information (for example, if you joined our waitlist) we may notify you by email. Your continued use of our services after an update takes effect constitutes acceptance of the revised Terms.",
    es: "Es posible que actualicemos estos Términos periódicamente. Cuando lo hagamos, modificaremos la fecha de “Última actualización” que aparece arriba y, si tenemos tu información de contacto (por ejemplo, si te uniste a nuestra lista de espera), podremos avisarte por correo electrónico. Si sigues usando nuestros servicios después de que una actualización entre en vigor, aceptas los Términos revisados.",
    zh: "我们可能会不时更新本条款。届时我们将修改上方显示的“最后更新”日期；如果我们有你的联系方式（例如你加入了候补名单），可能会通过电子邮件通知你。更新生效后你继续使用我们的服务，即表示你接受修订后的条款。",
  },
  "terms.t11Title": {
    en: "13. Contact",
    es: "13. Contacto",
    zh: "13. 联系方式",
  },
  "terms.t11Body": {
    en: "Questions about these Terms? Email us at {email}.",
    es: "¿Tienes preguntas sobre estos Términos? Escríbenos a {email}.",
    zh: "对本条款有疑问？请发送邮件至 {email}。",
  },
  "terms.p1Title": {
    en: "1. Information We Collect",
    es: "1. Información que recopilamos",
    zh: "1. 我们收集的信息",
  },
  "terms.p1Body": {
    en: "Billion does not require an account to read summaries or view your ballot, and the app does not ask for your name or email address to do so. An account is needed only to take part in debates; Sections 11 and 12 describe what it collects. During onboarding, the app asks which governments and topics you want to follow and whether you prefer instant or evening alerts. It stores those answers on your device. If an authenticated session already exists, the app also stores topic and content-type selections with that account.\n\nIf you join the mailing list in the app or on our website, we collect the email address you submit. In the app, if you enter a registered address to load your local ballot and representatives, the address you confirm is sent to our servers for lookup, as described in Section 4. If you send feedback, we may receive your message, the category you choose, basic technical details such as app version and build, platform, and operating-system version, and when you contact us by email, your email address and standard email headers.\n\nWhen you use the app or website, our analytics automatically collect usage events such as screens viewed, articles opened, searches you run, and onboarding selections, plus handled error diagnostics and technical details such as device model, operating system and version, app version, language, and time zone. These events are associated with a randomly generated, persistent installation identifier.\n\nIf you choose “Use my location,” the app accesses your device location with your permission to suggest an address, as described in Section 4. We do not send device coordinates to Billion or our analytics provider, and we do not use advertising identifiers.",
    es: "Billion no requiere una cuenta para leer resúmenes o ver tu boleta, y la aplicación no te pide tu nombre ni tu correo electrónico para hacerlo. Solo necesitas una cuenta para participar en los debates; las Secciones 11 y 12 describen qué datos recopila. Durante la configuración inicial, la aplicación pregunta qué gobiernos y temas quieres seguir y si prefieres alertas inmediatas o por la tarde. Guarda esas respuestas en tu dispositivo. Si ya existe una sesión autenticada, la aplicación también guarda las selecciones de temas y tipos de contenido en esa cuenta.\n\nSi te unes a la lista de correo en la aplicación o en nuestro sitio web, recopilamos la dirección de correo que envíes. En la aplicación, si ingresas una dirección registrada para cargar tu boleta y tus representantes locales, la dirección que confirmes se envía a nuestros servidores para la búsqueda, como se describe en la Sección 4. Si envías comentarios, podemos recibir tu mensaje, la categoría que elijas, datos técnicos básicos como la versión y compilación de la aplicación, la plataforma y la versión del sistema operativo y, cuando nos contactas por correo electrónico, tu dirección de correo y los encabezados estándar del correo.\n\nCuando usas la aplicación o el sitio web, nuestras analíticas recopilan automáticamente eventos de uso como las pantallas vistas, los artículos abiertos, las búsquedas que realizas y las selecciones de la configuración inicial, además de diagnósticos de errores gestionados y datos técnicos como el modelo del dispositivo, el sistema operativo y su versión, la versión de la aplicación, el idioma y la zona horaria. Estos eventos se asocian a un identificador de instalación persistente generado aleatoriamente.\n\nSi eliges “Usar mi ubicación”, la aplicación accede a la ubicación de tu dispositivo con tu permiso para sugerir una dirección, como se describe en la Sección 4. No enviamos las coordenadas del dispositivo a Billion ni a nuestro proveedor de analíticas, y no usamos identificadores publicitarios.",
    zh: "阅读摘要或查看选票无需注册账户，本应用也不会为此要求你提供姓名或电子邮件地址。只有参与辩论时才需要账户；第 11 节和第 12 节说明了账户会收集哪些信息。在初始设置期间，本应用会询问你想关注哪些政府和话题，以及你偏好即时提醒还是晚间提醒，并将这些回答保存在你的设备上。如果已存在经过身份验证的会话，本应用还会将话题和内容类型的选择保存到该账户。\n\n如果你在应用内或我们的网站上加入邮件列表，我们会收集你提交的电子邮件地址。在应用中，如果你输入登记地址以加载本地选票和代表，你确认的地址会发送到我们的服务器用于查询，详见第 4 节。如果你发送反馈，我们可能会收到你的留言、你选择的类别、基本技术信息（如应用版本和构建号、平台及操作系统版本）；当你通过电子邮件联系我们时，还会收到你的电子邮件地址和标准邮件头信息。\n\n当你使用本应用或网站时，我们的分析工具会自动收集使用事件，例如浏览的页面、打开的文章、进行的搜索和初始设置中的选择，以及已处理的错误诊断和技术信息，如设备型号、操作系统及版本、应用版本、语言和时区。这些事件与一个随机生成的持久安装标识符相关联。\n\n如果你选择“使用我的位置”，本应用会在获得许可后访问设备位置，以建议一个地址，详见第 4 节。我们不会将设备坐标发送给 Billion 或我们的分析服务商，也不使用广告标识符。",
  },
  "terms.p2Title": {
    en: "2. Mailing List",
    es: "2. Lista de correo",
    zh: "2. 邮件列表",
  },
  "terms.p2Body": {
    en: "When you join our mailing list in the app or on our website, we collect your email address to send feature releases and occasional civic updates about Billion. Mailing list addresses are stored with our email provider, and we send a confirmation email. You can unsubscribe at any time using the link in our emails or by emailing {email}.",
    es: "Cuando te unes a nuestra lista de correo en la aplicación o en nuestro sitio web, recopilamos tu dirección de correo para enviarte lanzamientos de funciones y novedades cívicas ocasionales sobre Billion. Las direcciones de la lista de correo se guardan en nuestro proveedor de correo electrónico, y enviamos un correo de confirmación. Puedes darte de baja en cualquier momento con el enlace de nuestros correos o escribiendo a {email}.",
    zh: "当你在应用内或我们的网站上加入邮件列表时，我们会收集你的电子邮件地址，用于发送有关 Billion 的功能发布和不定期的公民资讯。邮件列表地址存储在我们的电子邮件服务商处，我们会发送一封确认邮件。你可以随时通过邮件中的链接或发送邮件至 {email} 退订。",
  },
  "terms.p3Title": {
    en: "3. How We Use Your Information",
    es: "3. Cómo usamos tu información",
    zh: "3. 我们如何使用你的信息",
  },
  "terms.p3Body": {
    en: "We use the information we collect to operate, maintain, and improve Billion; remember your setup choices and show relevant connection labels; understand how readers use onboarding; look up the ballot and representatives for an address you enter; respond to your feedback; send waitlist and service-related communications; keep our services secure; and comply with legal obligations. We do not sell your personal information, and we do not use it to serve you advertising.",
    es: "Usamos la información que recopilamos para operar, mantener y mejorar Billion; recordar tus opciones de configuración y mostrar etiquetas de conexión relevantes; entender cómo los lectores usan la configuración inicial; buscar la boleta y los representantes de la dirección que ingreses; responder a tus comentarios; enviar comunicaciones sobre la lista de espera y el servicio; mantener seguros nuestros servicios; y cumplir con obligaciones legales. No vendemos tu información personal ni la usamos para mostrarte publicidad.",
    zh: "我们使用所收集的信息来运营、维护和改进 Billion；记住你的设置选择并显示相关的关联标签；了解读者如何使用初始设置；查询你所输入地址对应的选票和代表；回复你的反馈；发送候补名单及服务相关通知；保障我们服务的安全；以及履行法律义务。我们不会出售你的个人信息，也不会将其用于向你投放广告。",
  },
  "terms.p4Title": {
    en: "4. Address and Location",
    es: "4. Dirección y ubicación",
    zh: "4. 地址与位置",
  },
  "terms.p4Body": {
    en: "You can type your registered voting address or choose “Use my location.” With your permission, the app takes one foreground location fix, which may be precise, and uses the operating system’s geocoder to suggest a street address. The geocoder may send coordinates to the platform provider’s servers under its privacy policy. Billion does not receive or store those device coordinates, send them to analytics, or track your location in the background.\n\nReview or edit the suggested address and confirm it before lookup; if location or geocoding fails, you can type instead. We do not send address text for autocomplete. Only the address you confirm is sent through our servers to Democracy Works for ballot lookup and the Google Civic Information API for district lookup. Open States supplies public representative data without receiving your street address.\n\nWhen you save an address, it is stored in secure storage in the native app or local browser storage on the web. Lookup results are cached under a one-way address hash; cached responses may include normalized address components and stop being reused after at most thirty days. This expiry does not delete the stored records; see Section 7.\n\nWe do not join the address to an app account or analytics installation identifier, or use it for advertising or cross-app tracking. An address derived from your current location can reveal your precise location. Our Apple privacy declarations therefore include Physical Address and Precise Location as linked data used for app functionality, without tracking. You can change or clear your saved address in the app and revoke location permission in your device settings.",
    es: "Puedes escribir tu dirección de registro electoral o elegir “Usar mi ubicación”. Con tu permiso, la aplicación obtiene una ubicación en primer plano, que puede ser precisa, y usa el geocodificador del sistema operativo para sugerir una dirección. El geocodificador puede enviar coordenadas a los servidores del proveedor de la plataforma según su política de privacidad. Billion no recibe ni guarda esas coordenadas, no las envía a analíticas ni rastrea tu ubicación en segundo plano.\n\nRevisa o edita la dirección sugerida y confírmala antes de buscar; si falla la ubicación o la geocodificación, puedes escribirla. No enviamos texto de direcciones para autocompletar. Solo la dirección que confirmes pasa por nuestros servidores a Democracy Works para buscar tu boleta y a la API de Google Civic Information para buscar distritos. Open States proporciona datos públicos sobre representantes sin recibir tu dirección.\n\nCuando guardas una dirección, se almacena en el almacenamiento seguro de la aplicación nativa o en el almacenamiento local del navegador en la web. Los resultados se guardan en caché con un hash unidireccional de la dirección; las respuestas pueden contener componentes normalizados de la dirección y dejan de reutilizarse en un máximo de treinta días. Esta caducidad no elimina los registros almacenados; consulta la Sección 7.\n\nNo vinculamos la dirección a una cuenta ni al identificador de instalación de analíticas, ni la usamos para publicidad o rastreo entre aplicaciones. Una dirección obtenida de tu ubicación actual puede revelar tu ubicación precisa. Por eso, nuestras declaraciones de privacidad de Apple incluyen Dirección física y Ubicación precisa como datos vinculados usados para la funcionalidad de la aplicación, sin rastreo. Puedes cambiar o borrar tu dirección guardada en la aplicación y revocar el permiso de ubicación en los ajustes del dispositivo.",
    zh: "你可以输入选民登记地址，或选择“使用我的位置”。获得你的许可后，本应用会在前台获取一次设备位置（可能是精确位置），并使用操作系统的地理编码服务建议街道地址。该服务可能会依照平台提供商的隐私政策，将坐标发送到其服务器。Billion 不会接收或存储这些设备坐标，也不会将其发送给分析服务商或在后台跟踪你的位置。\n\n请在查询前检查或编辑建议的地址并确认；如果定位或地理编码失败，你仍可手动输入。我们不会发送地址文本进行自动补全。只有你确认的地址会通过我们的服务器发送给 Democracy Works 以查询选票，并发送给 Google Civic Information API 以查询选区。Open States 提供公开的代表数据，不会收到你的街道地址。\n\n你保存的地址会存储在原生应用的安全存储中，或网页版的浏览器本地存储中。查询结果以地址的单向哈希值为键进行缓存；缓存响应可能包含标准化的地址组成部分，最长三十天后便不再用于查询。过期并不会删除已存储的记录，详见第 7 节。\n\n我们不会将地址与应用账户或分析安装标识符关联，也不会将其用于广告或跨应用跟踪。从当前位置获得的地址可能揭示你的精确位置。因此，我们的 Apple 隐私声明将实际地址和精确位置列为用于应用功能的关联数据，不用于跟踪。你可以在应用中更改或清除已保存的地址，并在设备设置中撤销位置权限。",
  },
  "terms.p5Title": {
    en: "5. Analytics and Diagnostics",
    es: "5. Analíticas y diagnósticos",
    zh: "5. 分析与诊断",
  },
  "terms.p5Body": {
    en: "We use PostHog to understand how Billion is used and to diagnose handled application errors. When onboarding finishes, the analytics event includes the government categories and topics you selected and your instant or evening alert choices. The app does not automatically send crash reports or performance measurements such as hang rate or energy use.\n\nApp analytics are associated with a randomly generated, persistent installation identifier, which links events from the same app installation or device but is not your name, email address, or an advertising identifier. Because searches and usage events are associated with that identifier, Apple's App Privacy label describes Search History, Device ID, Usage Data, and related diagnostics as \"Data Linked to You.\"\n\nPostHog may infer an approximate, city-level location from the request IP address. We do not use this information to track you across other companies' apps or websites. Analytics data is processed by PostHog in the United States.",
    es: "Usamos PostHog para entender cómo se usa Billion y diagnosticar errores gestionados de la aplicación. Cuando termina la configuración inicial, el evento de analíticas incluye las categorías de gobierno y los temas que seleccionaste, y tus preferencias de alertas inmediatas o por la tarde. La aplicación no envía automáticamente informes de fallos ni mediciones de rendimiento, como la tasa de bloqueos o el consumo de energía.\n\nLas analíticas de la aplicación se asocian a un identificador de instalación persistente generado aleatoriamente, que vincula los eventos de la misma instalación o dispositivo, pero que no es tu nombre, tu correo electrónico ni un identificador publicitario. Como las búsquedas y los eventos de uso se asocian a ese identificador, la etiqueta de privacidad de Apple describe el historial de búsqueda, el ID del dispositivo, los datos de uso y los diagnósticos relacionados como “Datos vinculados a ti”.\n\nPostHog puede deducir una ubicación aproximada, a nivel de ciudad, a partir de la dirección IP de la solicitud. No usamos esta información para rastrearte en aplicaciones o sitios web de otras empresas. PostHog procesa los datos de analíticas en los Estados Unidos.",
    zh: "我们使用 PostHog 来了解 Billion 的使用情况并诊断已处理的应用错误。初始设置完成时，分析事件会包含你选择的政府类别和话题，以及你对即时或晚间提醒的选择。本应用不会自动发送崩溃报告或性能指标（如卡顿率或能耗）。\n\n应用分析数据与一个随机生成的持久安装标识符相关联，该标识符会关联来自同一安装或设备的事件，但它不是你的姓名、电子邮件地址或广告标识符。由于搜索和使用事件与该标识符相关联，Apple 的“App 隐私”标签将搜索历史、设备 ID、使用数据及相关诊断归为“与你关联的数据”。\n\nPostHog 可能会根据请求的 IP 地址推断出大致的城市级位置。我们不会使用这些信息在其他公司的应用或网站上跟踪你。分析数据由 PostHog 在美国处理。",
  },
  "terms.p6Title": {
    en: "6. Data Sharing",
    es: "6. Datos compartidos",
    zh: "6. 数据共享",
  },
  "terms.p6Body": {
    en: "We share information only with service providers that help us operate Billion, and only as needed to run the service: PostHog for analytics and handled-error diagnostics; Resend for waitlist and feedback email delivery; Democracy Works for address-based ballot lookups; and the Google Civic Information API for district lookups. If you use device location, the operating system’s geocoder processes coordinates as described in Section 4. Open States supplies public representative data without receiving your street address. We require these providers to protect information they process for us and not use it for their own marketing. We may also disclose information if we are required to by law.",
    es: "Solo compartimos información con proveedores de servicios que nos ayudan a operar Billion, y solo en la medida necesaria para prestar el servicio: PostHog para analíticas y diagnósticos de errores gestionados; Resend para la lista de espera y el envío de correos de comentarios; Democracy Works para buscar boletas por dirección; y la API de Google Civic Information para buscar distritos. Si usas la ubicación del dispositivo, el geocodificador del sistema operativo procesa las coordenadas como se describe en la Sección 4. Open States proporciona datos públicos sobre representantes sin recibir tu dirección. Exigimos a estos proveedores que protejan la información que procesan en nuestro nombre y que no la usen para su propio marketing. También podemos divulgar información si la ley nos lo exige.",
    zh: "我们仅与帮助我们运营 Billion 的服务提供商共享信息，且仅限于提供服务所必需的范围：PostHog 用于分析和已处理错误的诊断；Resend 用于候补名单及反馈邮件的发送；Democracy Works 用于基于地址的选票查询；Google Civic Information API 用于选区查询。如果你使用设备位置，操作系统的地理编码服务会按第 4 节所述处理坐标。Open States 提供公开的代表数据，但不会收到你的街道地址。我们要求这些提供商保护其代为处理的信息，且不得将其用于自身营销。如法律要求，我们也可能披露信息。",
  },
  "terms.p7Title": {
    en: "7. Data Retention",
    es: "7. Conservación de datos",
    zh: "7. 数据保留",
  },
  "terms.p7Body": {
    en: "If you create an account, Section 11 describes what it keeps and how to delete it. Your onboarding choices remain on your device until you uninstall the app or the app resets its versioned onboarding record. If an authenticated session already exists, topic and content-type selections may also remain in the account's server record. Mailing list email addresses are retained until you unsubscribe or ask us to delete them. Feedback is retained in email so that we can act on it.\n\nYour saved registered address remains on your device until you change or clear it. On iOS, secure storage can survive uninstalling and reinstalling the app; clear the address in the app before uninstalling if you want to remove it. On the web, you can also clear the site’s local storage.\n\nServer lookup caches use a hashed address key and may contain normalized address components. Cached results stop being reused after at most thirty days, but expired records can remain stored until they are replaced or deleted. We do not currently run scheduled deletion of expired lookup records. Clearing an address on your device does not delete server records; you can request deletion using the contact below. Analytics and handled-error diagnostic data are retained by our analytics provider according to its retention settings.",
    es: "Si creas una cuenta, la Sección 11 describe qué datos conserva y cómo eliminarla. Tus opciones de configuración inicial permanecen en tu dispositivo hasta que desinstales la aplicación o esta restablezca su registro de configuración. Si ya existe una sesión autenticada, las selecciones de temas y tipos de contenido también pueden permanecer en el registro de la cuenta en el servidor. Las direcciones de la lista de correo se conservan hasta que te des de baja o nos pidas eliminarlas. Los comentarios se conservan en el correo electrónico para poder atenderlos.\n\nTu dirección registrada guardada permanece en tu dispositivo hasta que la cambies o la borres. En iOS, el almacenamiento seguro puede persistir al desinstalar y reinstalar la aplicación; borra la dirección en la aplicación antes de desinstalarla si quieres eliminarla. En la web, también puedes borrar el almacenamiento local del sitio.\n\nLas cachés de búsqueda del servidor usan una clave de dirección con hash y pueden contener componentes normalizados de la dirección. Los resultados dejan de reutilizarse en un máximo de treinta días, pero los registros caducados pueden permanecer almacenados hasta que se reemplacen o eliminen. Actualmente no ejecutamos una eliminación programada de registros caducados. Borrar la dirección en tu dispositivo no elimina los registros del servidor; puedes solicitar su eliminación mediante el contacto indicado abajo. Nuestro proveedor de analíticas conserva los datos de analíticas y de diagnóstico de errores según su configuración de conservación.",
    zh: "如果你创建了账户，第 11 节说明了账户会保留哪些信息以及如何删除账户。你的初始设置选择会保留在你的设备上，直到你卸载应用或应用重置其带版本号的设置记录。如果已存在经过身份验证的会话，话题和内容类型的选择也可能保留在该账户的服务器记录中。邮件列表中的电子邮件地址会保留到你退订或要求我们删除为止。反馈会保留在电子邮件中，以便我们处理。\n\n你保存的登记地址会保留在设备上，直到你更改或清除它。在 iOS 上，安全存储中的数据可能在卸载并重新安装应用后仍然存在；如需删除地址，请在卸载前于应用中清除。在网页版中，你也可以清除网站的本地存储。\n\n服务器查询缓存使用经哈希处理的地址键，可能包含标准化的地址组成部分。缓存结果最长三十天后便不再用于查询，但过期记录可能仍然保留，直到被替换或删除。目前我们不会定期删除过期的查询记录。清除设备上的地址不会删除服务器记录；你可以通过下方联系方式请求删除。分析数据和已处理错误的诊断数据由我们的分析服务商根据其保留设置进行保存。",
  },
  "terms.p8Title": {
    en: "8. Your Choices",
    es: "8. Tus opciones",
    zh: "8. 你的选择",
  },
  "terms.p8Body": {
    en: "You can control your information in several ways. You can edit or clear your saved address in the app at any time. Clear your saved address before uninstalling; iOS secure storage may persist after reinstall. Uninstalling stops further app analytics collection from that installation. To remove web preferences, clear the site’s local storage. You can unsubscribe from mailing list emails at any time. You may also email {email} to request access to, or deletion of, information we hold about you, such as your waitlist email address, feedback you sent, or preferences attached to an authenticated account, and we will honor applicable requests.",
    es: "Puedes controlar tu información de varias formas. Puedes editar o borrar tu dirección guardada en la aplicación en cualquier momento. Borra tu dirección guardada antes de desinstalar; el almacenamiento seguro de iOS puede persistir tras la reinstalación. Desinstalar detiene la recopilación de analíticas de la aplicación desde esa instalación. Para eliminar las preferencias web, borra el almacenamiento local del sitio. Puedes darte de baja de los correos de la lista en cualquier momento. También puedes escribir a {email} para solicitar acceso a la información que tenemos sobre ti, o su eliminación, como tu correo de la lista de espera, los comentarios que enviaste o las preferencias vinculadas a una cuenta autenticada, y atenderemos las solicitudes que correspondan.",
    zh: "你可以通过多种方式控制你的信息。你可以随时在应用中编辑或清除已保存的地址。请在卸载前清除已保存的地址；iOS 的安全存储可能在重新安装后仍然存在。卸载会停止该应用安装继续收集分析数据。如需删除网页版偏好，请清除网站的本地存储。你可以随时退订邮件列表。你也可以发送邮件至 {email}，要求访问或删除我们持有的关于你的信息，例如你的候补名单电子邮件地址、你发送的反馈或与经过身份验证的账户关联的偏好设置，我们将依法处理相关请求。",
  },
  "terms.p9Title": {
    en: "9. Security",
    es: "9. Seguridad",
    zh: "9. 安全",
  },
  "terms.p9Body": {
    en: "We use commercially reasonable measures to protect your information, including using secure storage for saved addresses in the native app (local browser storage on the web) and encrypting data in transit. No method of transmission or storage is completely secure, however, and we cannot guarantee absolute security.",
    es: "Usamos medidas comercialmente razonables para proteger tu información, como usar almacenamiento seguro para las direcciones guardadas en la aplicación nativa (almacenamiento local del navegador en la web) y cifrar los datos en tránsito. Sin embargo, ningún método de transmisión o almacenamiento es completamente seguro, y no podemos garantizar una seguridad absoluta.",
    zh: "我们采取商业上合理的措施保护你的信息，包括在原生应用中使用安全存储保存地址（网页版使用浏览器本地存储），以及对传输中的数据进行加密。但任何传输或存储方式都无法做到绝对安全，我们无法保证绝对的安全性。",
  },
  "terms.p10Title": {
    en: "10. Children's Privacy",
    es: "10. Privacidad de los menores",
    zh: "10. 儿童隐私",
  },
  "terms.p10Body": {
    en: "Our services are not directed to children under 13, and we do not knowingly collect personal information from children under 13. If we learn that we have collected such information, we will delete it promptly.",
    es: "Nuestros servicios no están dirigidos a menores de 13 años, y no recopilamos a sabiendas información personal de menores de 13 años. Si descubrimos que hemos recopilado dicha información, la eliminaremos de inmediato.",
    zh: "我们的服务不面向 13 岁以下的儿童，我们也不会在知情的情况下收集 13 岁以下儿童的个人信息。如果我们发现收集了此类信息，将立即删除。",
  },
  "terms.p11Title": {
    en: "13. Changes to This Policy",
    es: "13. Cambios en esta política",
    zh: "13. 本政策的变更",
  },
  "terms.p11Body": {
    en: "We may update this Privacy Policy from time to time. When we do, we will revise the 'Last updated' date shown above, and where we have your contact information — for example, if you joined our waitlist — we may notify you by email.",
    es: "Es posible que actualicemos esta Política de privacidad periódicamente. Cuando lo hagamos, modificaremos la fecha de “Última actualización” que aparece arriba y, si tenemos tu información de contacto (por ejemplo, si te uniste a nuestra lista de espera), podremos avisarte por correo electrónico.",
    zh: "我们可能会不时更新本隐私政策。届时我们将修改上方显示的“最后更新”日期；如果我们有你的联系方式——例如你加入了候补名单——可能会通过电子邮件通知你。",
  },
  "terms.p12Title": {
    en: "14. Contact",
    es: "14. Contacto",
    zh: "14. 联系方式",
  },
  "terms.p12Body": {
    en: "Questions about this Privacy Policy or your data? Email us at {email}.",
    es: "¿Tienes preguntas sobre esta Política de privacidad o tus datos? Escríbenos a {email}.",
    zh: "对本隐私政策或你的数据有疑问？请发送邮件至 {email}。",
  },
  "theme.row": { en: "Color", es: "Color", zh: "颜色" },
  "theme.title": { en: "Your color", es: "Tu color", zh: "你的颜色" },
  "theme.intro": {
    en: "Pick the color Billion uses. The app restarts for a moment to apply it.",
    es: "Elige el color de Billion. La app se reinicia un momento para aplicarlo.",
    zh: "选择 Billion 使用的颜色。应用会短暂重启以生效。",
  },
  "theme.name.gold": { en: "Gold", es: "Dorado", zh: "金色" },
  "theme.name.ivory": { en: "Ivory", es: "Marfil", zh: "象牙白" },
  "theme.name.tangerine": { en: "Tangerine", es: "Mandarina", zh: "橘色" },
  "theme.name.rose": { en: "Rose", es: "Rosa", zh: "玫瑰粉" },
  "theme.name.leaf": { en: "Leaf", es: "Hoja", zh: "嫩绿" },
  "theme.name.lime": { en: "Lime", es: "Lima", zh: "青柠" },
  "theme.reopenTitle": {
    en: "Almost there",
    es: "Casi listo",
    zh: "即将完成",
  },
  "theme.reopenBody": {
    en: "Close the app and open it again to see your new color.",
    es: "Cierra la app y vuelve a abrirla para ver tu nuevo color.",
    zh: "关闭应用后重新打开即可看到新颜色。",
  },
} satisfies Catalog;
