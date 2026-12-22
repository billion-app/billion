import type { Catalog } from "./types";

export const billPendingStrings = {
  "billPending.title": {
    en: "What Congress did",
    es: "Lo que hizo el Congreso",
    zh: "国会做了什么",
  },
  "billPending.passed.House": {
    en: "The House passed this on {date}.",
    es: "La Cámara de Representantes aprobó esto el {date}.",
    zh: "众议院在{date}通过了这项议案。",
  },
  "billPending.passed.Senate": {
    en: "The Senate passed this on {date}.",
    es: "El Senado aprobó esto el {date}.",
    zh: "参议院在{date}通过了这项议案。",
  },
  "billPending.agreed.House": {
    en: "The House agreed to this on {date}.",
    es: "La Cámara de Representantes aprobó esta resolución el {date}.",
    zh: "众议院在{date}通过了这项决议。",
  },
  "billPending.agreed.Senate": {
    en: "The Senate agreed to this on {date}.",
    es: "El Senado aprobó esta resolución el {date}.",
    zh: "参议院在{date}通过了这项决议。",
  },
  "billPending.failed.House": {
    en: "The House voted this down on {date}.",
    es: "La Cámara de Representantes rechazó esto el {date}.",
    zh: "众议院在{date}否决了这项提案。",
  },
  "billPending.failed.Senate": {
    en: "The Senate voted this down on {date}.",
    es: "El Senado rechazó esto el {date}.",
    zh: "参议院在{date}否决了这项提案。",
  },
  "billPending.noPassage": {
    en: "{bill} is new, and we have no details yet.",
    es: "{bill} es nuevo y todavía no tenemos detalles.",
    zh: "{bill}是新提案，我们还没有详细信息。",
  },
  "billPending.method.unanimous-consent": {
    en: "It was approved by unanimous consent. That means no one objected, so there was no recorded vote.",
    es: "Se aprobó por consentimiento unánime. Eso significa que nadie se opuso, así que no hubo votación registrada.",
    zh: "这项提案经一致同意获得通过。意思是没有人反对，所以没有记录投票。",
  },
  "billPending.method.without-objection": {
    en: "It was approved without objection. That means no one objected, so there was no recorded vote.",
    es: "Se aprobó sin objeciones. Eso significa que nadie se opuso, así que no hubo votación registrada.",
    zh: "这项提案在无人反对的情况下获得通过。所以没有记录投票。",
  },
  "billPending.method.voice-vote": {
    en: "It was approved by voice vote. Members called out yes or no, and no one recorded each name.",
    es: "Se aprobó por votación oral. Los miembros dijeron sí o no en voz alta, y no se anotó el nombre de cada uno.",
    zh: "这项提案经口头表决通过。议员们大声喊出赞成或反对，没有记录每个人的名字。",
  },
  "billPending.tally": {
    en: "The vote was {yeas} yes to {nays} no.",
    es: "El voto fue {yeas} a favor y {nays} en contra.",
    zh: "投票结果是{yeas}票赞成，{nays}票反对。",
  },
  "billPending.suspension.passed": {
    en: "It used a fast process that needs two thirds of members to agree.",
    es: "Usó un proceso rápido que necesita el acuerdo de dos tercios de los miembros.",
    zh: "它使用了快速程序，需要三分之二的议员同意。",
  },
  "billPending.suspension.failed": {
    en: "It did not get the two thirds that a fast process needs.",
    es: "No obtuvo los dos tercios que necesita un proceso rápido.",
    zh: "它没有得到快速程序所需的三分之二票数。",
  },
  "billPending.from.floor-log.House": {
    en: "This comes from the House floor log.",
    es: "Esto viene del registro de actividad de la Cámara de Representantes.",
    zh: "这条信息来自众议院的议程记录。",
  },
  "billPending.from.floor-log.Senate": {
    en: "This comes from the Senate floor log.",
    es: "Esto viene del registro de actividad del Senado.",
    zh: "这条信息来自参议院的议程记录。",
  },
  "billPending.from.congress.gov": {
    en: "This comes from Congress.gov.",
    es: "Esto viene de Congress.gov.",
    zh: "这条信息来自 Congress.gov。",
  },
  "billPending.textMissing": {
    en: "The text is not published yet.",
    es: "El texto aún no se ha publicado.",
    zh: "文本还没有公布。",
  },
  "billPending.textOut": {
    en: "The text is out.",
    es: "El texto ya está disponible.",
    zh: "文本已经公布。",
  },
  "billPending.writing": {
    en: "We are writing a plain explanation.",
    es: "Estamos escribiendo una explicación sencilla.",
    zh: "我们正在撰写通俗易懂的说明。",
  },
  "billPending.whenText": {
    en: "It will appear here once the text is printed, usually within a day.",
    es: "Aparecerá aquí cuando se imprima el texto, normalmente en un día.",
    zh: "文本印出后，说明会出现在这里，通常在一天之内。",
  },
  "billPending.whenSoon": {
    en: "It will appear here soon.",
    es: "Aparecerá aquí pronto.",
    zh: "说明很快会出现在这里。",
  },
  "billPending.readRecord": {
    en: "Read the text as printed in the Congressional Record",
    es: "Leer el texto tal como se imprimió en el Registro del Congreso",
    zh: "阅读《国会记录》中印出的文本",
  },
  "billPending.readOfficial": {
    en: "Read the official text",
    es: "Leer el texto oficial",
    zh: "阅读官方文本",
  },
  "billPending.readText": {
    en: "Read the text",
    es: "Leer el texto",
    zh: "阅读文本",
  },
  "billPending.openCongress": {
    en: "See this on Congress.gov",
    es: "Ver esto en Congress.gov",
    zh: "在 Congress.gov 上查看",
  },
  "billText.caption.congressional-record": {
    en: "Text as printed in the Congressional Record, {label}. Congress has not published its official version yet.",
    es: "Texto tal como se imprimió en el Registro del Congreso, {label}. El Congreso aún no ha publicado su versión oficial.",
    zh: "《国会记录》中印出的文本，{label}。国会还没有公布官方版本。",
  },
  "billText.caption.congressional-record.bare": {
    en: "Text as printed in the Congressional Record. Congress has not published its official version yet.",
    es: "Texto tal como se imprimió en el Registro del Congreso. El Congreso aún no ha publicado su versión oficial.",
    zh: "《国会记录》中印出的文本。国会还没有公布官方版本。",
  },
  "billText.caption.official": {
    en: "Official text from Congress.gov, {label}.",
    es: "Texto oficial de Congress.gov, {label}.",
    zh: "来自 Congress.gov 的官方文本，{label}。",
  },
  "billText.briefFromRecord": {
    en: "Explained from the Congressional Record. Congress has not published its official version yet.",
    es: "Explicado a partir del Registro del Congreso. El Congreso aún no ha publicado su versión oficial.",
    zh: "说明依据《国会记录》撰写。国会还没有公布官方版本。",
  },
  "billTimeline.floorLog": {
    en: "From the floor log",
    es: "Del registro de actividad del pleno",
    zh: "来自议程记录",
  },
  "billTimeline.floorLog.House": {
    en: "From the House floor log",
    es: "Del registro de actividad de la Cámara",
    zh: "来自众议院议程记录",
  },
  "billTimeline.floorLog.Senate": {
    en: "From the Senate floor log",
    es: "Del registro de actividad del Senado",
    zh: "来自参议院议程记录",
  },
} satisfies Catalog;
