/** The Elections tab, address ballot, results, representatives, and the process guide. */
import type { Catalog } from "./types";

export const electionStrings = {
  "See {count} matches in all offices": {
    en: {
      one: "See {count} match in all offices",
      other: "See {count} matches in all offices",
    },
    es: {
      one: "Ver {count} resultado en todos los cargos",
      other: "Ver {count} resultados en todos los cargos",
    },
    zh: "在全部职位中查看 {count} 个结果",
  },
  "The Supreme Court is the state’s highest court. The appellate districts are its Courts of Appeal, one level below.":
    {
      en: "The Supreme Court is the state’s highest court. The appellate districts are its Courts of Appeal, one level below.",
      es: "La Corte Suprema es el tribunal más alto del estado. Los distritos de apelación son sus Cortes de Apelaciones, un nivel por debajo.",
      zh: "州最高法院是本州最高级别的法院。各上诉分区是其下一级的上诉法院。",
    },
  "Who ran in California": {
    en: "Who ran in California",
    es: "Quién compitió en California",
    zh: "加州有哪些人参选",
  },
  "Who’s running in California": {
    en: "Who’s running in California",
    es: "Quién compite en California",
    zh: "加州谁在参选",
  },
  "{count} candidates. Election Day was {date}.": {
    en: {
      one: "{count} candidate. Election Day was {date}.",
      other: "{count} candidates. Election Day was {date}.",
    },
    es: {
      one: "{count} candidato. El día de las elecciones fue el {date}.",
      other: "{count} candidatos. El día de las elecciones fue el {date}.",
    },
    zh: "共 {count} 位候选人。选举日是{date}。",
  },
  "{count} candidates. Election Day is {date}.": {
    en: {
      one: "{count} candidate. Election Day is {date}.",
      other: "{count} candidates. Election Day is {date}.",
    },
    es: {
      one: "{count} candidato. El día de las elecciones es el {date}.",
      other: "{count} candidatos. El día de las elecciones es el {date}.",
    },
    zh: "共 {count} 位候选人。选举日为{date}。",
  },
  "Names come from the official list. {count} have research Billion has reviewed.":
    {
      en: {
        one: "Names come from the official list. {count} has research Billion has reviewed.",
        other:
          "Names come from the official list. {count} have research Billion has reviewed.",
      },
      es: {
        one: "Los nombres vienen de la lista oficial. {count} tiene investigación revisada por Billion.",
        other:
          "Los nombres vienen de la lista oficial. {count} tienen investigación revisada por Billion.",
      },
      zh: "姓名来自官方名单。其中 {count} 人有经 Billion 审核的研究。",
    },
  "Names come from the official list. Billion hasn’t reviewed research on them yet.":
    {
      en: "Names come from the official list. Billion hasn’t reviewed research on them yet.",
      es: "Los nombres vienen de la lista oficial. Billion aún no ha revisado investigación sobre ellos.",
      zh: "姓名来自官方名单。Billion 尚未审核有关他们的研究。",
    },
  "Billion hasn’t reviewed research on any of these people yet. A name here only means the official list has it.":
    {
      en: "Billion hasn’t reviewed research on any of these people yet. A name here only means the official list has it.",
      es: "Billion aún no ha revisado investigación sobre ninguna de estas personas. Que un nombre aparezca aquí solo significa que está en la lista oficial.",
      zh: "Billion 尚未审核其中任何人的研究。姓名出现在这里，仅表示官方名单列有此人。",
    },
  "What this list covers": {
    en: "What this list covers",
    es: "Qué incluye esta lista",
    zh: "本名单的覆盖范围",
  },
  "Districts are in number order. Names in each race are in alphabetical order.":
    {
      en: "Districts are in number order. Names in each race are in alphabetical order.",
      es: "Los distritos están en orden numérico. Los nombres de cada contienda están en orden alfabético.",
      zh: "选区按编号排列。每场选举内的姓名按字母顺序排列。",
    },
  "Clear search": { en: "Clear search", es: "Borrar búsqueda", zh: "清除搜索" },
  Judges: { en: "Judges", es: "Jueces", zh: "法官" },
  "Supreme Court": {
    en: "Supreme Court",
    es: "Corte Suprema",
    zh: "州最高法院",
  },
  "Non-Partisan": { en: "Non-Partisan", es: "Sin partido", zh: "无党派" },
  "The circled number is the district.": {
    en: "The circled number is the district.",
    es: "El número en el círculo es el distrito.",
    zh: "圆圈里的数字是选区编号。",
  },
  "Write-in: the name is not printed on the ballot": {
    en: "Write-in: the name is not printed on the ballot",
    es: "Por escrito: el nombre no está impreso en la boleta",
    zh: "手写候选人：姓名未印在选票上",
  },
  "Only races in the San José area are listed. SD means school district, HSD high school district, CCD community college district, and TA trustee area.":
    {
      en: "Only races in the San José area are listed. SD means school district, HSD high school district, CCD community college district, and TA trustee area.",
      es: "Solo se incluyen contiendas del área de San José. SD significa distrito escolar; HSD, distrito de escuelas preparatorias; CCD, distrito de colegios comunitarios; y TA, área de un miembro de la junta.",
      zh: "仅列出圣何塞地区的选举。SD 指学区，HSD 指高中学区，CCD 指社区学院学区，TA 指理事选区。",
    },
  "Every California voter picks these.": {
    en: "Every California voter picks these.",
    es: "Todos los votantes de California eligen estos cargos.",
    zh: "加州每位选民都参与选出这些职位。",
  },
  "Writes the country’s laws in Washington.": {
    en: "Writes the country’s laws in Washington.",
    es: "Redacta las leyes del país en Washington.",
    zh: "在华盛顿制定全国性法律。",
  },
  "One of the two groups that write California’s laws.": {
    en: "One of the two groups that write California’s laws.",
    es: "Uno de los dos grupos que redactan las leyes de California.",
    zh: "制定加州法律的两院之一。",
  },
  "The larger of the two groups that write California’s laws.": {
    en: "The larger of the two groups that write California’s laws.",
    es: "El más grande de los dos grupos que redactan las leyes de California.",
    zh: "制定加州法律的两院中人数较多的一院。",
  },
  "Helps oversee how property is taxed.": {
    en: "Helps oversee how property is taxed.",
    es: "Ayuda a supervisar cómo se cobran impuestos sobre las propiedades.",
    zh: "协助监督房产税的征收方式。",
  },
  "School boards, city councils, water boards and more.": {
    en: "School boards, city councils, water boards and more.",
    es: "Juntas escolares, concejos municipales, juntas de agua y más.",
    zh: "学区委员会、市议会、水务委员会等。",
  },
  "Nobody runs against them. Voters answer yes or no: should this judge stay?":
    {
      en: "Nobody runs against them. Voters answer yes or no: should this judge stay?",
      es: "Nadie compite contra ellos. Los votantes responden sí o no: ¿debe seguir este juez?",
      zh: "没有对手参选。选民投赞成或反对：这位法官是否应当留任？",
    },
  "Runs the state government and signs or rejects new laws.": {
    en: "Runs the state government and signs or rejects new laws.",
    es: "Dirige el gobierno estatal y firma o rechaza las nuevas leyes.",
    zh: "领导州政府，签署或否决新法律。",
  },
  "Takes over if the governor can’t serve.": {
    en: "Takes over if the governor can’t serve.",
    es: "Asume el cargo si el gobernador no puede ejercerlo.",
    zh: "在州长无法履职时接任。",
  },
  "Runs elections and keeps state records.": {
    en: "Runs elections and keeps state records.",
    es: "Organiza las elecciones y guarda los registros del estado.",
    zh: "主管选举并保管州政府档案。",
  },
  "Pays the state’s bills and checks how money is spent.": {
    en: "Pays the state’s bills and checks how money is spent.",
    es: "Paga las cuentas del estado y revisa cómo se gasta el dinero.",
    zh: "支付州政府账单，并审查资金使用情况。",
  },
  "Manages the state’s cash and borrowing.": {
    en: "Manages the state’s cash and borrowing.",
    es: "Administra el efectivo y los préstamos del estado.",
    zh: "管理州政府的现金与借款。",
  },
  "The state’s top lawyer.": {
    en: "The state’s top lawyer.",
    es: "El principal abogado del estado.",
    zh: "州政府的首席律师。",
  },
  "Polices insurance companies.": {
    en: "Polices insurance companies.",
    es: "Vigila a las compañías de seguros.",
    zh: "监管保险公司。",
  },
  "Leads California’s public schools.": {
    en: "Leads California’s public schools.",
    es: "Dirige las escuelas públicas de California.",
    zh: "领导加州公立学校。",
  },
  "Regional measure information could not load.": {
    en: "Regional measure information could not load.",
    es: "No se pudo cargar la información de la medida regional.",
    zh: "无法加载地区性提案信息。",
  },
  "Bay Area regional measure": {
    en: "Bay Area regional measure",
    es: "Medida regional del Área de la Bahía",
    zh: "湾区地区性提案",
  },
  "Alameda, Contra Costa, San Francisco, San Mateo and Santa Clara counties. Check your county ballot.":
    {
      en: "Alameda, Contra Costa, San Francisco, San Mateo and Santa Clara counties. Check your county ballot.",
      es: "Condados de Alameda, Contra Costa, San Francisco, San Mateo y Santa Clara. Consulte la boleta de su condado.",
      zh: "适用于阿拉米达、康特拉科斯塔、旧金山、圣马特奥和圣克拉拉县。请核对您所在县的选票。",
    },
  "About this regional measure": {
    en: "About this regional measure",
    es: "Acerca de esta medida regional",
    zh: "关于此地区性提案",
  },
  "Official measure text is shown as published.": {
    en: "Official measure text is shown as published.",
    es: "El texto oficial de la medida se muestra tal como fue publicado.",
    zh: "官方提案文本按发布原文显示。",
  },
  "Statewide propositions": {
    en: "Statewide propositions",
    es: "Propuestas estatales",
    zh: "全州提案",
  },
  "Official ballot question": {
    en: "Official ballot question",
    es: "Pregunta oficial de la boleta",
    zh: "官方选票问题",
  },
  "Official impartial analysis": {
    en: "Official impartial analysis",
    es: "Análisis imparcial oficial",
    zh: "官方公正分析",
  },
  "Official argument in favor": {
    en: "Official argument in favor",
    es: "Argumento oficial a favor",
    zh: "官方支持论点",
  },
  "Official argument against": {
    en: "Official argument against",
    es: "Argumento oficial en contra",
    zh: "官方反对论点",
  },

  "Source dated {date}": {
    en: "Source dated {date}",
    es: "Fuente fechada el {date}",
    zh: "来源日期：{date}",
  },
  "Statements and campaign material": {
    en: "Statements and campaign material",
    es: "Declaraciones y material de campaña",
    zh: "候选人声明与竞选材料",
  },
  "Source passage": {
    en: "Source passage",
    es: "Pasaje de la fuente",
    zh: "来源原文",
  },
  "Attribution context": {
    en: "Attribution context",
    es: "Contexto de atribución",
    zh: "归属上下文",
  },
  "Published by {publisher}": {
    en: "Published by {publisher}",
    es: "Publicado por {publisher}",
    zh: "发布方：{publisher}",
  },
  "Speaker or author not established": {
    en: "Speaker or author not established",
    es: "No se ha determinado quién habla o escribe",
    zh: "尚未确定发言者或作者",
  },
  Reporting: {
    en: "Reporting",
    es: "Información periodística",
    zh: "新闻报道",
  },
  "Original record": {
    en: "Original record",
    es: "Registro original",
    zh: "原始记录",
  },
  "Candidate-related material": {
    en: "Candidate-related material",
    es: "Material sobre la candidatura",
    zh: "候选人相关材料",
  },
  "Campaign publication": {
    en: "Campaign publication",
    es: "Publicación de campaña",
    zh: "竞选团队发布的材料",
  },
  "Judicial background": {
    en: "Judicial background",
    es: "Trayectoria judicial",
    zh: "司法背景",
  },
  "Court authority": {
    en: "Court authority",
    es: "Facultades del tribunal",
    zh: "法院职权",
  },
  Considerations: {
    en: "Considerations",
    es: "Consideraciones",
    zh: "考量因素",
  },
  "Showing the last loaded results.": {
    en: "Showing the last loaded results.",
    es: "Se muestran los últimos resultados cargados.",
    zh: "正在显示上次加载的结果。",
  },
  "Local offices": {
    en: "Local offices",
    es: "Cargos locales",
    zh: "地方职位",
  },
  "Qualified write-in": {
    en: "Qualified write-in",
    es: "Candidatura por escrito habilitada",
    zh: "合格的手写候选人",
  },
  "County and city offices": {
    en: "County and city offices",
    es: "Cargos de condados y ciudades",
    zh: "县市职位",
  },
  "Roster retrieved {date}": {
    en: "Roster retrieved {date}",
    es: "Lista consultada el {date}",
    zh: "名册获取时间：{date}",
  },
  "State Assembly": {
    en: "State Assembly",
    es: "Asamblea estatal",
    zh: "州众议院",
  },
  "State Senate": { en: "State Senate", es: "Senado estatal", zh: "州参议院" },
  "U.S. House": {
    en: "U.S. House",
    es: "Cámara de Representantes de EE. UU.",
    zh: "美国众议院",
  },
  "Board of Equalization": {
    en: "Board of Equalization",
    es: "Junta de Igualación",
    zh: "税务平衡委员会",
  },
  "Statewide offices": {
    en: "Statewide offices",
    es: "Cargos estatales",
    zh: "全州职位",
  },
  "No reviewed judicial record sources are available yet.": {
    en: "No reviewed judicial record sources are available yet.",
    es: "Aún no hay fuentes revisadas sobre su historial judicial.",
    zh: "目前尚无经过审核的司法履历来源。",
  },
  "Reviewed research is not yet available for this candidate.": {
    en: "Reviewed research is not yet available for this candidate.",
    es: "Aún no hay investigación revisada para este candidato.",
    zh: "此候选人尚无可用的已审核研究。",
  },
  "Research not yet published": {
    en: "Research not yet published",
    es: "Investigación aún no publicada",
    zh: "研究尚未发布",
  },
  "Judicial record": {
    en: "Judicial record",
    es: "Historial judicial",
    zh: "司法履历",
  },
  "Judicial retention": {
    en: "Judicial retention",
    es: "Retención judicial",
    zh: "法官留任投票",
  },
  "Browse the candidate roster": {
    en: "Browse the candidate roster",
    es: "Explorar la lista de candidatos",
    zh: "浏览候选人名册",
  },
  "Local coverage is partial. Check your official ballot.": {
    en: "Local coverage is partial. Check your official ballot.",
    es: "La cobertura local es parcial. Consulta tu boleta oficial.",
    zh: "地方选举覆盖不完整。请查看官方选票。",
  },
  "{count} candidates with reviewed research": {
    en: "{count} candidates with reviewed research",
    es: "{count} candidatos con investigación revisada",
    zh: "{count} 位候选人有已审核研究",
  },
  "{candidates} candidates · {contests} contests": {
    en: "{candidates} candidates · {contests} contests",
    es: "{candidates} candidatos · {contests} contiendas",
    zh: "{candidates} 位候选人 · {contests} 场选举",
  },
  "Check your official ballot for the contests you can vote in.": {
    en: "Check your official ballot for the contests you can vote in.",
    es: "Consulta tu boleta oficial para ver en qué contiendas puedes votar.",
    zh: "请查看官方选票，确认您可以投票的选举。",
  },
  "Try another name, office or district.": {
    en: "Try another name, office or district.",
    es: "Prueba otro nombre, cargo o distrito.",
    zh: "请尝试其他姓名、职位或选区。",
  },
  "No candidates match these filters.": {
    en: "No candidates match these filters.",
    es: "Ningún candidato coincide con estos filtros.",
    zh: "没有符合这些筛选条件的候选人。",
  },
  "Reviewed research": {
    en: "Reviewed research",
    es: "Investigación revisada",
    zh: "已审核研究",
  },
  "Candidate catalog unavailable": {
    en: "Candidate catalog unavailable",
    es: "Catálogo de candidatos no disponible",
    zh: "候选人目录暂不可用",
  },
  "Loading candidates": {
    en: "Loading candidates",
    es: "Cargando candidatos",
    zh: "正在加载候选人",
  },
  "Clear search and filters": {
    en: "Clear search and filters",
    es: "Borrar búsqueda y filtros",
    zh: "清除搜索和筛选",
  },
  "Name, office or district": {
    en: "Name, office or district",
    es: "Nombre, cargo o distrito",
    zh: "姓名、职位或选区",
  },
  "Show polls": { en: "Show polls", es: "Mostrar encuestas", zh: "显示民调" },
  "California · General election": {
    en: "California · General election",
    es: "California · Elección general",
    zh: "加州 · 普选",
  },
  "{date} · {count} days away": {
    en: {
      one: "{date} · {count} day away",
      other: "{date} · {count} days away",
    },
    es: {
      one: "{date} · falta {count} día",
      other: "{date} · faltan {count} días",
    },
    zh: "{date} · 还有 {count} 天",
  },
  "Plan how you’ll vote": {
    en: "Plan how you’ll vote",
    es: "Planifica cómo votarás",
    zh: "规划你的投票方式",
  },
  "Mail, drop box, early, or Election Day": {
    en: "Mail, drop box, early, or Election Day",
    es: "Por correo, en buzón, anticipadamente o el Día de la Elección",
    zh: "邮寄、投递箱、提前投票或选举日投票",
  },
  "Offices {count}": {
    en: "Offices {count}",
    es: "Cargos {count}",
    zh: "职位 {count}",
  },
  "All races and candidates": {
    en: "All races and candidates",
    es: "Todas las contiendas y candidaturas",
    zh: "所有选举与候选人",
  },
  "District, judicial and local contests": {
    en: "District, judicial and local contests",
    es: "Contiendas de distrito, judiciales y locales",
    zh: "选区、司法和地方选举",
  },
  "Find my full ballot": {
    en: "Find my full ballot",
    es: "Buscar mi boleta completa",
    zh: "查找我的完整选票",
  },
  "Local races and measures depend on your address.": {
    en: "Local races and measures depend on your address.",
    es: "Las contiendas y medidas locales dependen de tu dirección.",
    zh: "地方选举和提案取决于你的地址。",
  },
  "Checking polls…": {
    en: "Checking polls…",
    es: "Consultando encuestas…",
    zh: "正在查询民调…",
  },
  "Polling unavailable": {
    en: "Polling unavailable",
    es: "Encuestas no disponibles",
    zh: "无法获取民调",
  },
  "{rank} of {total}": {
    en: "{rank} of {total}",
    es: "{rank} de {total}",
    zh: "第 {rank} 名，共 {total} 名",
  },
  Candidates: { en: "Candidates", es: "Candidatos", zh: "候选人" },
  Governor: { en: "Governor", es: "Gobernador", zh: "州长" },
  "Governor poll": {
    en: "Governor poll",
    es: "Encuesta de gobernador",
    zh: "州长民调",
  },
  "No poll available in our sources": {
    en: "No poll available in our sources",
    es: "No hay encuestas disponibles en nuestras fuentes",
    zh: "我们的来源暂无相关民调",
  },
  "Reported results": {
    en: "Reported results",
    es: "Resultados reportados",
    zh: "已报告结果",
  },
  Poll: { en: "Poll", es: "Encuesta", zh: "民调" },
  Polls: { en: "Polls", es: "Encuestas", zh: "民调" },
  Close: { en: "Close", es: "Cerrar", zh: "关闭" },
  "Expand poll": {
    en: "Expand poll",
    es: "Ver encuesta",
    zh: "展开民调",
  },
  "Collapse poll": {
    en: "Collapse poll",
    es: "Ocultar encuesta",
    zh: "收起民调",
  },
  "Yes/No only": {
    en: "Yes/No only",
    es: "Solo Sí/No",
    zh: "仅含赞成／反对",
  },
  "Poll details": {
    en: "Poll details",
    es: "Detalles de la encuesta",
    zh: "民调详情",
  },
  "in this poll": {
    en: "in this poll",
    es: "en esta encuesta",
    zh: "在本次民调中",
  },
  Undecided: { en: "Undecided", es: "Indecisos", zh: "未决定" },
  Neither: { en: "Neither", es: "Ninguno", zh: "均不支持" },
  "Equal in this poll": {
    en: "Equal in this poll",
    es: "Iguales en esta encuesta",
    zh: "本次民调支持率相同",
  },
  "{name} ahead by {points} points in this poll": {
    en: "{name} ahead by {points} points in this poll",
    es: "{name} lleva {points} puntos de ventaja en esta encuesta",
    zh: "{name} 在本次民调中领先 {points} 个百分点",
  },
  "Not reported": { en: "Not reported", es: "No reportado", zh: "未报告" },
  Publisher: { en: "Publisher", es: "Editor", zh: "发布机构" },
  Pollster: { en: "Pollster", es: "Encuestadora", zh: "民调机构" },
  Sponsor: { en: "Sponsor", es: "Patrocinador", zh: "赞助方" },
  "Field dates": {
    en: "Field dates",
    es: "Fechas de entrevistas",
    zh: "调查日期",
  },
  Published: { en: "Published", es: "Publicación", zh: "发布日期" },
  Population: { en: "Population", es: "Población", zh: "调查对象" },
  "California statewide likely voters": {
    en: "California statewide likely voters",
    es: "Probables votantes de todo California",
    zh: "加州全州可能投票者",
  },
  "Question sample": {
    en: "Question sample",
    es: "Muestra de esta pregunta",
    zh: "本题样本数",
  },
  "Survey likely voters": {
    en: "Survey likely voters",
    es: "Probables votantes de la encuesta",
    zh: "调查中的可能投票者样本数",
  },
  "Survey margin of error": {
    en: "Survey margin of error",
    es: "Margen de error de la encuesta",
    zh: "调查误差范围",
  },
  "percentage points": {
    en: "percentage points",
    es: "puntos porcentuales",
    zh: "个百分点",
  },
  "Margin of error scope": {
    en: "Margin of error scope",
    es: "Alcance del margen de error",
    zh: "误差范围适用对象",
  },
  Method: { en: "Method", es: "Método", zh: "调查方法" },
  Question: { en: "Question", es: "Pregunta", zh: "题号" },
  "A poll measures opinions. It is not counted votes.": {
    en: "A poll measures opinions. It is not counted votes.",
    es: "Una encuesta mide opiniones. No son votos contados.",
    zh: "民调反映意见，并非已统计的选票。",
  },
  "Published percentages may total 99% or 101% because of rounding. Bars use the published values.":
    {
      en: "Published percentages may total 99% or 101% because of rounding. Bars use the published values.",
      es: "Los porcentajes publicados pueden sumar 99% o 101% por redondeo. Las barras usan los valores publicados.",
      zh: "由于四舍五入，公布的百分比合计可能为 99% 或 101%。条形图使用公布数值。",
    },
  "Read the poll source": {
    en: "Read the poll source",
    es: "Leer la fuente de la encuesta",
    zh: "阅读民调来源",
  },
  "Results pending": {
    en: "Results pending",
    es: "Resultados pendientes",
    zh: "结果待公布",
  },
  "Checking results…": {
    en: "Checking results…",
    es: "Consultando resultados…",
    zh: "正在查询结果…",
  },
  "Results unavailable": {
    en: "Results unavailable",
    es: "Resultados no disponibles",
    zh: "结果暂不可用",
  },
  "No votes counted yet": {
    en: "No votes counted yet",
    es: "Aún no se han contado votos",
    zh: "尚未计票",
  },
  "Yes is ahead": {
    en: "Yes is ahead",
    es: "El sí va adelante",
    zh: "赞成票领先",
  },
  "No is ahead": {
    en: "No is ahead",
    es: "El no va adelante",
    zh: "反对票领先",
  },
  Tied: { en: "Tied", es: "Empate", zh: "平票" },
  Leading: { en: "Leading", es: "En cabeza", zh: "领先" },
  ahead: { en: "ahead", es: "adelante", zh: "领先" },
  "No polls in our sources": {
    en: "No polls in our sources",
    es: "No hay encuestas en nuestras fuentes",
    zh: "我们的来源暂无民调",
  },
  "No other polls in our sources": {
    en: "No other polls in our sources",
    es: "No hay otras encuestas en nuestras fuentes",
    zh: "我们的来源暂无其他民调",
  },
  "{count} votes": {
    en: "{count} votes",
    es: "{count} votos",
    zh: "{count} 票",
  },
  "Official election results": {
    en: "Official election results",
    es: "Resultados electorales oficiales",
    zh: "官方选举结果",
  },

  // Election types
  "elections.type.primary": { en: "Primary", es: "Primaria", zh: "初选" },
  "elections.type.general": { en: "General", es: "General", zh: "普选" },
  "elections.type.special": { en: "Special", es: "Especial", zh: "特别选举" },
  "elections.type.recall": { en: "Recall", es: "Revocatoria", zh: "罢免" },
  "elections.type.runoff": {
    en: "Runoff",
    es: "Segunda vuelta",
    zh: "决选",
  },
  "elections.type.other": { en: "Election", es: "Elección", zh: "选举" },

  // Contest fallbacks
  "elections.contestFallback": { en: "Contest", es: "Contienda", zh: "竞选" },
  "elections.mailBallot": {
    en: "Mail ballot",
    es: "Boleta por correo",
    zh: "邮寄选票",
  },
  "elections.electionDay": {
    en: "Election Day",
    es: "Día de la Elección",
    zh: "选举日",
  },

  // Elections tab
  "elections.tabTitle": { en: "Elections", es: "Elecciones", zh: "选举" },

  // Address-based ballot
  "elections.editAddressA11y": {
    en: "Edit registered address",
    es: "Editar la dirección registrada",
    zh: "编辑登记地址",
  },

  // Banner, calendar, address cluster
  "elections.banner.days": {
    en: { one: "{count} day", other: "{count} days" },
    es: { one: "{count} día", other: "{count} días" },
    zh: "{count} 天",
  },
  "elections.banner.until": {
    en: "until {election}",
    es: "para {election}",
    zh: "后举行 {election}",
  },
  "elections.banner.sub": {
    en: "Know what's on your ballot",
    es: "Conoce lo que hay en tu boleta",
    zh: "了解你选票上的内容",
  },
  "elections.banner.cta": {
    en: "See My Ballot",
    es: "Ver mi boleta",
    zh: "查看我的选票",
  },
  "elections.keyDates.calendar": {
    en: "Calendar",
    es: "Calendario",
    zh: "日程",
  },
  "elections.keyDates.registerBy": {
    en: "Register by",
    es: "Inscríbete antes del",
    zh: "登记截止",
  },
  "elections.keyDates.earlyVoting": {
    en: "Early voting",
    es: "Votación anticipada",
    zh: "提前投票",
  },
  "elections.keyDates.passed": { en: "Passed", es: "Pasó", zh: "已过" },
  "elections.keyDates.days": {
    en: { one: "{count} day", other: "{count} days" },
    es: { one: "{count} día", other: "{count} días" },
    zh: "{count} 天",
  },
  "elections.myBallot.address": { en: "Address", es: "Dirección", zh: "地址" },
  "elections.myBallot.whereYouVote": {
    en: "Where you vote",
    es: "Dónde votas",
    zh: "你的投票地点",
  },
  "elections.myBallot.fullBallot": {
    en: "Full ballot",
    es: "Boleta completa",
    zh: "完整选票",
  },

  // Live results
  "elections.results.live": {
    en: "Live results",
    es: "Resultados en vivo",
    zh: "实时结果",
  },
  "elections.results.title": { en: "Results", es: "Resultados", zh: "结果" },
  "elections.results.badge.primary": {
    en: "CA Primary",
    es: "Primaria de CA",
    zh: "加州初选",
  },
  "elections.results.badge.general": {
    en: "CA General",
    es: "General de CA",
    zh: "加州普选",
  },
  "elections.results.badge.special": {
    en: "CA Special",
    es: "Especial de CA",
    zh: "加州特别选举",
  },
  "elections.results.badge.other": {
    en: "CA Election",
    es: "Elección de CA",
    zh: "加州选举",
  },
  "elections.results.statewide": {
    en: "Statewide",
    es: "Estatal",
    zh: "全州",
  },
  "elections.results.district": {
    en: "Your district races",
    es: "Contiendas de tu distrito",
    zh: "你所在选区的竞选",
  },
  "elections.results.attribution": {
    en: "Source: California Secretary of State",
    es: "Fuente: Secretaría de Estado de California",
    zh: "来源：加州州务卿",
  },
  "elections.results.incumbent": {
    en: "INCUMBENT",
    es: "EN EL CARGO",
    zh: "现任",
  },
  "elections.results.advances": {
    en: "Advances",
    es: "Avanza",
    zh: "晋级",
  },
  "elections.results.votes": {
    en: { one: "{count} vote", other: "{count} votes" },
    es: { one: "{count} voto", other: "{count} votos" },
    zh: "{count} 票",
  },
  "elections.results.districtTitle": {
    en: "{chamber} · District {district}",
    es: "{chamber} · Distrito {district}",
    zh: "{chamber} · 第 {district} 选区",
  },
  "elections.results.reporting": {
    en: "{percent}% reporting · as of {asOf}",
    es: "{percent}% escrutado · al {asOf}",
    zh: "已统计 {percent}% · 截至 {asOf}",
  },
  "elections.results.asOf": {
    en: "As of {asOf}",
    es: "Al {asOf}",
    zh: "截至 {asOf}",
  },
  "elections.results.moreCandidates": {
    en: { one: "+{count} more candidate", other: "+{count} more candidates" },
    es: { one: "+{count} candidato más", other: "+{count} candidatos más" },
    zh: "另有 {count} 名候选人",
  },
  "elections.results.viewOfficial": {
    en: "View official results",
    es: "Ver resultados oficiales",
    zh: "查看官方结果",
  },
  "elections.chamber.us-house": {
    en: "U.S. House",
    es: "Cámara de Representantes de EE. UU.",
    zh: "美国众议院",
  },
  "elections.chamber.state-senate": {
    en: "State Senate",
    es: "Senado estatal",
    zh: "州参议院",
  },
  "elections.chamber.state-assembly": {
    en: "State Assembly",
    es: "Asamblea estatal",
    zh: "州众议会",
  },

  // Representatives
  "elections.reps.title": {
    en: "Representatives",
    es: "Representantes",
    zh: "民意代表",
  },
  "elections.reps.error": {
    en: "Couldn't load officials for this address.",
    es: "No se pudieron cargar los funcionarios de esta dirección.",
    zh: "无法加载此地址的官员信息。",
  },
  "elections.reps.source": {
    en: "Current legislator data: Open States",
    es: "Datos actuales de legisladores: Open States",
    zh: "现任议员数据：Open States",
  },
  "elections.reps.call": { en: "Call", es: "Llamar", zh: "致电" },
  "elections.reps.email": { en: "Email", es: "Correo", zh: "邮件" },
  "elections.reps.website": { en: "Website", es: "Sitio web", zh: "网站" },
  "elections.reps.callA11y": {
    en: "Call {name}",
    es: "Llamar a {name}",
    zh: "致电 {name}",
  },
  "elections.reps.emailA11y": {
    en: "Email {name}",
    es: "Enviar un correo a {name}",
    zh: "给 {name} 发邮件",
  },
  "elections.reps.websiteA11y": {
    en: "Open {name}'s website",
    es: "Abrir el sitio web de {name}",
    zh: "打开 {name} 的网站",
  },
  "All offices": {
    en: "All offices",
    es: "Todos los cargos",
    zh: "全部职位",
  },
  "Opens the candidate page": {
    en: "Opens the candidate page",
    es: "Abre la página del candidato",
    zh: "打开候选人页面",
  },
  Compare: { en: "Compare", es: "Comparar", zh: "比较" },
  "Yes ahead": { en: "Yes ahead", es: "Gana el Sí", zh: "赞成领先" },
  "No ahead": { en: "No ahead", es: "Gana el No", zh: "反对领先" },
  "days to Election Day": {
    en: "days to Election Day",
    es: "días para el día de las elecciones",
    zh: "天后是选举日",
  },
  "Today is Election Day": {
    en: "Today is Election Day",
    es: "Hoy es el día de las elecciones",
    zh: "今天是选举日",
  },
  "Election Day was {date}": {
    en: "Election Day was {date}",
    es: "El día de las elecciones fue el {date}",
    zh: "选举日是 {date}",
  },
  "How voting works": {
    en: "How voting works",
    es: "Cómo se vota",
    zh: "投票流程",
  },
  "Bay Area only": {
    en: "Bay Area only",
    es: "Solo en el Área de la Bahía",
    zh: "仅限湾区",
  },
  "Yes ahead on {count}": {
    en: "Yes ahead on {count}",
    es: "Gana el Sí en {count}",
    zh: "赞成领先 {count} 项",
  },
  "No ahead on {count}": {
    en: "No ahead on {count}",
    es: "Gana el No en {count}",
    zh: "反对领先 {count} 项",
  },
  Questions: { en: "Questions", es: "Preguntas", zh: "议题" },
  People: { en: "People", es: "Personas", zh: "候选人" },
  Closest: { en: "Closest", es: "La más reñida", zh: "差距最小" },
  "The line is half the votes": {
    en: "The line is half the votes",
    es: "La línea es la mitad de los votos",
    zh: "横线代表一半选票",
  },
  "Longer stick, bigger lead.": {
    en: "Longer stick, bigger lead.",
    es: "Más largo, mayor ventaja.",
    zh: "线越长，领先越多。",
  },
  "Slide to read each one.": {
    en: "Slide to read each one.",
    es: "Desliza para ver cada una.",
    zh: "滑动查看每一项。",
  },
  "Who’s ahead": {
    en: "Who’s ahead",
    es: "Quién va ganando",
    zh: "目前谁领先",
  },
  "Photo: {credit}": {
    en: "Photo: {credit}",
    es: "Foto: {credit}",
    zh: "照片：{credit}",
  },
  "Photos: California voter guide. {others}": {
    en: "Photos: California voter guide. {others}",
    es: "Fotos: guía electoral de California. {others}",
    zh: "照片来源：加州选民指南。{others}",
  },
  "Not in Billion yet": {
    en: "Not in Billion yet",
    es: "Aún no está en Billion",
    zh: "Billion 暂无",
  },
  "What do they want?": {
    en: "What do they want?",
    es: "¿Qué quieren?",
    zh: "他们想要什么？",
  },
  "What have they done?": {
    en: "What have they done?",
    es: "¿Qué han hecho?",
    zh: "他们做过什么？",
  },
  "Who pays for it?": {
    en: "Who pays for it?",
    es: "¿Quién lo paga?",
    zh: "谁出钱？",
  },
  "What can this job do?": {
    en: "What can this job do?",
    es: "¿Qué puede hacer este cargo?",
    zh: "这个职位能做什么？",
  },
  "Sources and corrections": {
    en: "Sources and corrections",
    es: "Fuentes y correcciones",
    zh: "来源与更正",
  },
  "A donation does not show how someone will vote.": {
    en: "A donation does not show how someone will vote.",
    es: "Una donación no muestra cómo votará alguien.",
    zh: "捐款并不能说明某人会如何投票。",
  },
} satisfies Catalog;
