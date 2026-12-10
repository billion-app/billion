/**
 * The skills check's lessons, question bank and daily puzzles.
 *
 * Questions test how someone argues, never what they believe. Real
 * measures appear with both sides' views described the way their holders
 * would. Bump BANK_VERSION when a question's wording or answer changes, so
 * every stored attempt names the bank it was graded against.
 */
import type { Framework, Skill } from "@acme/validators";

export const BANK_VERSION = "2026-12-09.1";

export const CHECK_LANGUAGES = ["en", "es", "zh"] as const;
export type CheckLanguage = (typeof CHECK_LANGUAGES)[number];
export type Text = Readonly<Record<CheckLanguage, string>>;

const t = (en: string, es: string, zh: string): Text => ({ en, es, zh });

export interface Option {
  id: string;
  text: Text;
}

export interface ChoiceQuestion {
  id: string;
  skill: Skill;
  type: "choice";
  prompt: Text;
  context?: Text;
  options: readonly Option[];
  answerId: string;
  why: Text;
}

/** Which written task a prompt sets; each belongs to one skill. */
export const WRITTEN_KINDS = [
  "missing_step",
  "before_deciding",
  "moral",
] as const;
export type WrittenKind = (typeof WRITTEN_KINDS)[number];

export interface WrittenQuestion {
  id: string;
  skill: Skill;
  type: "written";
  kind: WrittenKind;
  prompt: Text;
  context?: Text;
  /** One answer that holds together, shown only after a miss. */
  example: Text;
}

export type BankQuestion = ChoiceQuestion | WrittenQuestion;

/** A "find the missing step" puzzle. Only one option makes the "So" follow. */
export interface Puzzle {
  id: string;
  given: Text;
  conclusion: Text;
  options: readonly Option[];
  answerId: string;
  why: Text;
}

export const FRAMEWORK_TEXT: Record<
  Framework,
  { name: Text; gloss: Text; note: Text }
> = {
  consequences: {
    name: t("Consequences", "Consecuencias", "后果"),
    gloss: t(
      "Judge an act by what it does to everyone it affects.",
      "Juzga un acto por lo que causa a todos los que afecta.",
      "看一个行为给所有受影响的人带来什么。",
    ),
    note: t(
      "Also called utilitarianism.",
      "También se llama utilitarismo.",
      "也叫功利主义。",
    ),
  },
  rights: {
    name: t("Rights and duties", "Derechos y deberes", "权利与义务"),
    gloss: t(
      "Some things are wrong no matter how well they turn out.",
      "Algunas cosas están mal aunque salgan bien.",
      "有些事无论结果多好都是错的。",
    ),
    note: t(
      "Like “never use a person just as a tool.”",
      "Como “nunca uses a una persona solo como herramienta”.",
      "比如“绝不能把人仅仅当作工具”。",
    ),
  },
  fairness: {
    name: t("Fairness", "Justicia", "公平"),
    gloss: t(
      "Treat people as equals and share burdens fairly.",
      "Trata a las personas como iguales y reparte las cargas con justicia.",
      "平等待人，公平分担负担。",
    ),
    note: t(
      "Often asks “would you accept this if you didn’t know your place?”",
      "Suele preguntar: “¿lo aceptarías si no supieras qué lugar te toca?”.",
      "常会问：“如果不知道自己会处在哪个位置，你会接受吗？”",
    ),
  },
  character: {
    name: t("Character", "Carácter", "品格"),
    gloss: t(
      "Ask what a good, honest, brave person would do.",
      "Pregunta qué haría una persona buena, honesta y valiente.",
      "问一个善良、诚实、勇敢的人会怎么做。",
    ),
    note: t(
      "Also called virtue ethics.",
      "También se llama ética de la virtud.",
      "也叫美德伦理。",
    ),
  },
  faith: {
    name: t("Faith", "Fe", "信仰"),
    gloss: t(
      "Right and wrong come from God or a religious tradition.",
      "El bien y el mal vienen de Dios o de una tradición religiosa.",
      "对错来自上帝或某个宗教传统。",
    ),
    note: t(
      "Many traditions also use the four above.",
      "Muchas tradiciones también usan las otras cuatro.",
      "许多传统也会用到上面四种。",
    ),
  },
};

export type LessonId = Skill | "policy_and_moral" | "right_and_wrong";

export interface Lesson {
  id: LessonId;
  /** The skill the lesson prepares for; the two lessons on right and wrong serve facts or values. */
  skill: Skill;
  title: Text;
  gloss: Text;
  teaching: readonly Text[];
  /** Set on the right-and-wrong lesson only. */
  frameworks?: readonly Framework[];
  practice: {
    post: { author: string; text: Text };
    prompt: Text;
    options: readonly (Option & { why: Text })[];
    answerId: string;
  };
}

export const LESSONS: readonly Lesson[] = [
  {
    id: "answer_the_point",
    skill: "answer_the_point",
    title: t("Answer the point", "Responde al argumento", "回应论点"),
    gloss: t(
      "Reply to what was said, not who said it.",
      "Responde a lo que se dijo, no a quién lo dijo.",
      "回应说了什么，而不是谁说的。",
    ),
    teaching: [
      t(
        "A good reply says what’s wrong with the claim itself, not with the person who made it.",
        "Una buena respuesta dice qué falla en la afirmación, no en la persona que la hizo.",
        "好的回复指出说法本身的问题，而不是说话人的问题。",
      ),
      t(
        "Even if something about the person is true, the claim could still be right.",
        "Aunque algo sobre la persona sea cierto, la afirmación podría seguir siendo correcta.",
        "即使关于这个人的某件事是真的，这个说法仍可能是对的。",
      ),
    ],
    practice: {
      post: {
        author: "Lee W.",
        text: t(
          "Our town should build a new library. The old one is too small for the kids’ reading programs.",
          "Nuestro pueblo debería construir una biblioteca nueva. La vieja es demasiado pequeña para los programas de lectura infantil.",
          "我们镇应该建一座新图书馆。旧馆太小，放不下孩子们的阅读活动。",
        ),
      },
      prompt: t(
        "Which reply answers the point?",
        "¿Qué respuesta va al punto?",
        "哪条回复回应了论点？",
      ),
      options: [
        {
          id: "job",
          text: t(
            "You just want a job at the new library.",
            "Tú solo quieres un trabajo en la biblioteca nueva.",
            "你就是想在新图书馆找份工作。",
          ),
          why: t(
            "It’s about the person’s motive. It doesn’t say whether the library is too small.",
            "Habla del motivo de la persona. No dice si la biblioteca es demasiado pequeña.",
            "它说的是这个人的动机，没说图书馆是不是太小。",
          ),
        },
        {
          id: "half",
          text: t(
            "The programs only fill half the old building most days.",
            "Casi todos los días, los programas solo llenan la mitad del edificio viejo.",
            "大多数日子里，这些活动只占旧馆的一半。",
          ),
          why: t(
            "It takes on “too small” and gives a reason.",
            "Responde a “demasiado pequeña” y da una razón.",
            "它直接回应“太小”，并给出理由。",
          ),
        },
        {
          id: "kids",
          text: t(
            "My kids don’t even like reading.",
            "A mis hijos ni siquiera les gusta leer.",
            "我家孩子根本不喜欢读书。",
          ),
          why: t(
            "It’s about one family, not the library. It doesn’t answer the claim.",
            "Habla de una familia, no de la biblioteca. No responde a la afirmación.",
            "它说的是一户人家，不是图书馆，没有回应论点。",
          ),
        },
      ],
      answerId: "half",
    },
  },
  {
    id: "check_the_source",
    skill: "check_the_source",
    title: t("Check the source", "Revisa la fuente", "核对来源"),
    gloss: t(
      "Does the source really say that?",
      "¿De verdad dice eso la fuente?",
      "来源真的这么说吗？",
    ),
    teaching: [
      t(
        "When a post cites a source, read what the source actually says.",
        "Cuando una publicación cita una fuente, lee lo que la fuente dice de verdad.",
        "帖子引用来源时，去读来源原本怎么说。",
      ),
      t(
        "Look for a number that changed, a word that got stronger, or a claim the source never made.",
        "Busca un número que cambió, una palabra que se hizo más fuerte o algo que la fuente nunca dijo.",
        "留意被改动的数字、被说重的词，或来源从没说过的话。",
      ),
    ],
    practice: {
      post: {
        author: "Sam R.",
        text: t(
          "Everyone wants the pool open in winter. The town survey says: “58% of people who answered want winter hours.”",
          "Todos quieren la piscina abierta en invierno. La encuesta del pueblo dice: “El 58% de quienes respondieron quiere horario de invierno”.",
          "大家都希望泳池冬天开放。镇上的调查说：“58%的答卷人希望冬季开放。”",
        ),
      },
      prompt: t(
        "What’s wrong with the post?",
        "¿Qué falla en la publicación?",
        "这条帖子哪里有问题？",
      ),
      options: [
        {
          id: "everyone",
          text: t(
            "It says everyone, but the survey says 58% of those who answered.",
            "Dice “todos”, pero la encuesta dice el 58% de quienes respondieron.",
            "它说“大家”，但调查说的是58%的答卷人。",
          ),
          why: t(
            "The source says 58% of people who answered. “Everyone” is a stronger claim it never made.",
            "La fuente dice el 58% de quienes respondieron. “Todos” es algo más fuerte que nunca dijo.",
            "来源说的是58%的答卷人。“大家”是它从没说过的更强说法。",
          ),
        },
        {
          id: "never",
          text: t(
            "Surveys are never right.",
            "Las encuestas nunca aciertan.",
            "调查从来都不准。",
          ),
          why: t(
            "That throws out the survey instead of reading it. This one has a number you can check.",
            "Descarta la encuesta en vez de leerla. Esta tiene un número que se puede comprobar.",
            "这是把调查整个丢掉，而不是去读它。这份调查有个数字可以核对。",
          ),
        },
        {
          id: "fine",
          text: t(
            "Nothing. 58% is most people.",
            "Nada. El 58% es la mayoría.",
            "没问题，58%就是大多数。",
          ),
          why: t(
            "58% is more than half. But the post says “everyone”, and the source never says that.",
            "El 58% es más de la mitad. Pero la publicación dice “todos”, y la fuente nunca dice eso.",
            "58%确实过半。但帖子说的是“大家”，来源从没这么说。",
          ),
        },
      ],
      answerId: "everyone",
    },
  },
  {
    id: "find_the_missing_step",
    skill: "find_the_missing_step",
    title: t(
      "Find the missing step",
      "Encuentra el paso que falta",
      "找出缺失的一步",
    ),
    gloss: t(
      "What does the argument need but never say?",
      "¿Qué necesita el argumento sin decirlo?",
      "论证需要、却没说出来的是什么？",
    ),
    teaching: [
      t(
        "An argument often skips a step that has to be true for its “So” to follow.",
        "Un argumento a menudo se salta un paso que tiene que ser cierto para llegar a su “Entonces”.",
        "论证常常跳过一步，而这一步必须成立，“所以”才能推出来。",
      ),
      t(
        "Find it by asking: what else would I need to believe?",
        "Para encontrarlo, pregúntate: ¿qué más tendría que creer?",
        "找它的办法是问自己：我还得相信什么？",
      ),
    ],
    practice: {
      post: {
        author: "Jo K.",
        text: t(
          "Kids are tired in first period. So school should start later.",
          "Los niños están cansados en la primera hora. Entonces la escuela debería empezar más tarde.",
          "孩子们第一节课都很累。所以学校应该晚点上课。",
        ),
      },
      prompt: t("Which step is missing?", "¿Qué paso falta?", "缺了哪一步？"),
      options: [
        {
          id: "phones",
          text: t(
            "Many kids have phones in bed.",
            "Muchos niños tienen el teléfono en la cama.",
            "很多孩子在床上玩手机。",
          ),
          why: t(
            "It might explain the tiredness. It doesn’t show that a later start would help.",
            "Podría explicar el cansancio. No muestra que empezar más tarde ayude.",
            "它也许能解释为什么累，但没有说明晚点上课会有帮助。",
          ),
        },
        {
          id: "sleep",
          text: t(
            "Starting later would let kids sleep more and be less tired.",
            "Empezar más tarde dejaría dormir más a los niños y estarían menos cansados.",
            "晚点上课能让孩子多睡一会儿，就不那么累了。",
          ),
          why: t(
            "Without it, a later start might not help at all. It links “tired” to “start later”.",
            "Sin ese paso, empezar más tarde podría no ayudar. Une “cansados” con “empezar más tarde”.",
            "没有这一步，晚点上课可能毫无帮助。它把“累”和“晚点上课”连了起来。",
          ),
        },
        {
          id: "math",
          text: t(
            "First period is math.",
            "La primera hora es matemáticas.",
            "第一节是数学课。",
          ),
          why: t(
            "That’s a detail about one class. It doesn’t link tired kids to a later start.",
            "Es un detalle de una clase. No une el cansancio con empezar más tarde.",
            "这只是这节课的细节，没有把“累”和“晚点上课”连起来。",
          ),
        },
      ],
      answerId: "sleep",
    },
  },
  {
    id: "facts_or_values",
    skill: "facts_or_values",
    title: t("Facts or values?", "¿Hechos o valores?", "事实还是价值？"),
    gloss: t(
      "Is the fight about what’s true, or what matters?",
      "¿La discusión es sobre lo que es cierto o sobre lo que importa?",
      "争的是什么是真的，还是什么更重要？",
    ),
    teaching: [
      t(
        "A fact can be checked, at least in principle.",
        "Un hecho se puede comprobar, al menos en principio.",
        "事实是可以核实的，至少原则上可以。",
      ),
      t(
        "A value is about what matters more. Evidence alone can’t settle it.",
        "Un valor trata de qué importa más. Las pruebas solas no lo resuelven.",
        "价值关乎什么更重要。光靠证据解决不了。",
      ),
    ],
    practice: {
      post: {
        author: "Mia T.",
        text: t(
          "Two parents argue about a four-day school week.",
          "Dos padres discuten sobre una semana escolar de cuatro días.",
          "两位家长在争论每周上四天学的事。",
        ),
      },
      prompt: t(
        "Which line is about values, not facts?",
        "¿Qué frase trata de valores, no de hechos?",
        "哪句话讲的是价值，而不是事实？",
      ),
      options: [
        {
          id: "scores",
          text: t(
            "“Kids score lower on tests with a four-day week.”",
            "“Con cuatro días, los niños sacan notas más bajas en los exámenes.”",
            "“上四天学，孩子考试分数更低。”",
          ),
          why: t(
            "Test scores can be checked. That makes it a fact.",
            "Las notas se pueden comprobar. Eso lo vuelve un hecho.",
            "考试分数可以核实，所以这是事实。",
          ),
        },
        {
          id: "family",
          text: t(
            "“A day with family is worth more than a day in class.”",
            "“Un día en familia vale más que un día de clase.”",
            "“和家人待一天比上一天课更有价值。”",
          ),
          why: t(
            "What a day is worth is about what matters most. Evidence alone can’t settle it.",
            "Lo que vale un día trata de qué importa más. Las pruebas solas no lo resuelven.",
            "一天值多少，讲的是什么更重要。光靠证据解决不了。",
          ),
        },
        {
          id: "buses",
          text: t(
            "“Districts that switched saved money on buses.”",
            "“Los distritos que cambiaron ahorraron en autobuses.”",
            "“改制的学区省下了校车开支。”",
          ),
          why: t(
            "Bus costs can be checked. That makes it a fact.",
            "El costo de los autobuses se puede comprobar. Eso lo vuelve un hecho.",
            "校车开支可以核实，所以这是事实。",
          ),
        },
      ],
      answerId: "family",
    },
  },
  {
    id: "policy_and_moral",
    skill: "facts_or_values",
    title: t(
      "Policy or moral question?",
      "¿Pregunta de política o moral?",
      "政策问题，还是道德问题？",
    ),
    gloss: t(
      "Two kinds of question, settled in different ways.",
      "Dos clases de pregunta, que se resuelven de formas distintas.",
      "两类问题，解决的办法不同。",
    ),
    teaching: [
      t(
        "A policy question asks what a rule will do, and whether it works.",
        "Una pregunta de política pregunta qué hará una regla y si funciona.",
        "政策问题问的是：一条规则会带来什么，行不行得通。",
      ),
      t(
        "You settle it with evidence about its effects. Did theft rise after Prop 47 made some theft a misdemeanor? Crime records can show that.",
        "Se resuelve con pruebas sobre sus efectos. ¿Subieron los robos después de que la Prop 47 volvió algunos robos delitos menores? Los registros de delitos lo pueden mostrar.",
        "要用它产生的效果来证明。47号提案把部分盗窃改为轻罪之后，盗窃增多了吗？犯罪记录能回答。",
      ),
      t(
        "A moral question asks what is right. You settle it by reasoning from a framework, a way of judging right and wrong.",
        "Una pregunta moral pregunta qué es lo correcto. Se resuelve razonando desde un marco, una forma de juzgar el bien y el mal.",
        "道德问题问的是什么是对的。要从某个思路出发来推理，也就是一种判断对错的方式。",
      ),
      t(
        "Prop 40 would tax billionaires’ wealth once. Is it fair to tax what people own, not what they earn? No data can answer that alone.",
        "La Prop 40 cobraría una vez un impuesto sobre la riqueza de los multimillonarios. ¿Es justo gravar lo que la gente tiene, no lo que gana? Ningún dato lo responde por sí solo.",
        "40号提案要对亿万富翁的财富一次性征税。对人们拥有的东西征税，而不是对收入征税，公平吗？光靠数据回答不了。",
      ),
      t(
        "Many ballot questions mix the two. Name which part you are arguing.",
        "Muchas preguntas de las boletas mezclan las dos. Di cuál de las partes estás argumentando.",
        "许多选票上的问题两者兼有。说清楚你在论证的是哪一部分。",
      ),
    ],
    practice: {
      post: {
        author: "Ana P.",
        text: t(
          "Two voters talk about Prop 40, a one-time tax on billionaires’ wealth.",
          "Dos votantes hablan de la Prop 40, un impuesto único sobre la riqueza de los multimillonarios.",
          "两位选民在谈40号提案，一次性对亿万富翁的财富征税。",
        ),
      },
      prompt: t(
        "Which reply argues the policy question?",
        "¿Qué respuesta argumenta la pregunta de política?",
        "哪条回复论证的是政策问题？",
      ),
      options: [
        {
          id: "move",
          text: t(
            "Billionaires would move away first, so it would raise much less.",
            "Los multimillonarios se irían antes, así que recaudaría mucho menos.",
            "亿万富翁会先搬走，所以征到的钱会少得多。",
          ),
          why: t(
            "It claims what the tax would do. Records of who moves and how much is raised can test that.",
            "Afirma lo que haría el impuesto. Los registros de quién se muda y cuánto se recauda pueden comprobarlo.",
            "它说的是这项税会带来什么。谁搬走了、征到多少钱，这些记录可以检验。",
          ),
        },
        {
          id: "share",
          text: t(
            "The richest should pay their fair share.",
            "Los más ricos deberían pagar lo que les corresponde.",
            "最富的人应该承担公平的份额。",
          ),
          why: t(
            "It asks what is fair. That is a moral question, settled by reasoning, not by counting effects.",
            "Pregunta qué es justo. Es una pregunta moral: se resuelve razonando, no contando efectos.",
            "它问的是什么算公平。这是道德问题，要靠推理，而不是数效果。",
          ),
        },
        {
          id: "earned",
          text: t(
            "People earned that money, so taxing it is wrong.",
            "Esa gente ganó ese dinero, así que gravarlo está mal.",
            "这些钱是他们挣来的，所以对它征税是不对的。",
          ),
          why: t(
            "It asks what people deserve. That is a moral question too, even though it argues against the tax.",
            "Pregunta qué merece la gente. También es una pregunta moral, aunque argumente contra el impuesto.",
            "它问的是人们应得什么。这同样是道德问题，尽管它反对这项税。",
          ),
        },
      ],
      answerId: "move",
    },
  },
  {
    id: "right_and_wrong",
    skill: "facts_or_values",
    title: t("Right and wrong", "El bien y el mal", "对与错"),
    gloss: t(
      "Several ways, none of them official.",
      "Varias formas, ninguna oficial.",
      "有好几种，没有哪一种是官方答案。",
    ),
    teaching: [
      t(
        "When people argue about right and wrong, most reason in one of these ways.",
        "Cuando la gente discute sobre el bien y el mal, casi siempre razona de una de estas formas.",
        "人们争论对错时，大多用下面某一种方式思考。",
      ),
      t(
        "None is the official answer. Each has thoughtful people behind it.",
        "Ninguna es la respuesta oficial. Cada una tiene gente reflexiva detrás.",
        "没有哪一种是官方答案。每一种背后都有认真思考的人。",
      ),
    ],
    frameworks: ["consequences", "rights", "fairness", "character", "faith"],
    practice: {
      post: {
        author: "Kim L.",
        text: t(
          "I promised to help a friend move on Saturday. Now I’ve been invited to a concert. Should I keep my promise?",
          "Prometí ayudar a un amigo a mudarse el sábado. Ahora me invitaron a un concierto. ¿Debo cumplir mi promesa?",
          "我答应了周六帮朋友搬家。现在有人请我去听音乐会。我该守约吗？",
        ),
      },
      prompt: t(
        "Each reply reasons a different way. Which one reasons from fairness?",
        "Cada respuesta razona de una forma distinta. ¿Cuál razona desde la justicia?",
        "每条回复的思路都不同。哪一条是从公平出发的？",
      ),
      options: [
        {
          id: "harder",
          text: t(
            "Breaking it would make your friend’s day much harder.",
            "Romperla le haría el día mucho más difícil a tu amigo.",
            "失约会让你朋友那天难过得多。",
          ),
          why: t(
            "It looks at what happens to your friend. That reasons from consequences.",
            "Mira lo que le pasa a tu amigo. Eso es razonar desde las consecuencias.",
            "它看的是朋友会受到什么影响，这是从后果出发。",
          ),
        },
        {
          id: "same",
          text: t(
            "You’d be upset if a friend broke a promise to you, so don’t break yours.",
            "Te molestaría que un amigo rompiera una promesa contigo, así que no rompas la tuya.",
            "朋友对你失约你会不高兴，所以你也别失约。",
          ),
          why: t(
            "It holds you to the rule you’d want others to follow. That reasons from fairness.",
            "Te pide seguir la regla que querrías que otros siguieran. Eso es razonar desde la justicia.",
            "它要求你遵守你希望别人遵守的规则，这是从公平出发。",
          ),
        },
        {
          id: "word",
          text: t(
            "Honest people keep their word.",
            "Las personas honestas cumplen su palabra.",
            "诚实的人说话算数。",
          ),
          why: t(
            "It looks at the kind of person you want to be. That reasons from character.",
            "Mira qué clase de persona quieres ser. Eso es razonar desde el carácter.",
            "它看的是你想成为什么样的人，这是从品格出发。",
          ),
        },
      ],
      answerId: "same",
    },
  },
  {
    id: "describe_fairly",
    skill: "describe_fairly",
    title: t(
      "Describe the other side fairly",
      "Describe al otro lado con justicia",
      "公正地描述对方",
    ),
    gloss: t(
      "Say it the way the people who hold it would.",
      "Dilo como lo diría quien lo piensa.",
      "用持这种观点的人自己会用的说法。",
    ),
    teaching: [
      t(
        "Describe a view the way the people who hold it would describe it.",
        "Describe una postura como la describirían quienes la sostienen.",
        "描述一种观点时，要像持这种观点的人那样描述。",
      ),
      t(
        "If they’d read your summary and say “yes, that’s it,” you’ve got it.",
        "Si al leer tu resumen dirían “sí, eso es”, lo lograste.",
        "如果他们读了你的概括会说“对，就是这样”，你就做到了。",
      ),
    ],
    practice: {
      post: {
        author: "Dev P.",
        text: t(
          "Some neighbors oppose the new apartment building on Oak Street.",
          "Algunos vecinos se oponen al nuevo edificio de apartamentos en la calle Oak.",
          "一些邻居反对在橡树街新建公寓楼。",
        ),
      },
      prompt: t(
        "Which describes their view the way they would?",
        "¿Cuál describe su postura como ellos lo harían?",
        "哪一条是按他们自己的说法描述他们的观点？",
      ),
      options: [
        {
          id: "people",
          text: t(
            "They don’t want new people moving in.",
            "No quieren que llegue gente nueva.",
            "他们不想让新人搬进来。",
          ),
          why: t(
            "That guesses at a motive they wouldn’t claim. They’d give their own reason.",
            "Les atribuye un motivo que no reconocerían. Ellos darían su propia razón.",
            "这是在揣测他们不会承认的动机。他们会说出自己的理由。",
          ),
        },
        {
          id: "change",
          text: t(
            "They just hate change.",
            "Simplemente odian los cambios.",
            "他们就是讨厌变化。",
          ),
          why: t(
            "That’s a label, not their reason. They wouldn’t put it that way.",
            "Es una etiqueta, no su razón. Ellos no lo dirían así.",
            "这是个标签，不是他们的理由。他们不会这样说。",
          ),
        },
        {
          id: "street",
          text: t(
            "They worry more traffic and a taller building will change the street they live on.",
            "Les preocupa que más tráfico y un edificio más alto cambien la calle donde viven.",
            "他们担心车流增多、楼更高，会改变他们住的这条街。",
          ),
          why: t(
            "It gives their reason in words they’d use.",
            "Da su razón con palabras que ellos usarían.",
            "它用他们自己会用的话说出理由。",
          ),
        },
      ],
      answerId: "street",
    },
  },
];

const ANSWER_THE_POINT_PROMPT = t(
  "Which reply answers the point?",
  "¿Qué respuesta va al punto?",
  "哪条回复回应了论点？",
);
const VALUES_PROMPT = t(
  "Which line is about values, not facts?",
  "¿Qué frase trata de valores, no de hechos?",
  "哪句话讲的是价值，而不是事实？",
);
const MISSING_STEP_PROMPT = t(
  "Which step has to be true for the “So” to follow?",
  "¿Qué paso tiene que ser cierto para llegar al “Entonces”?",
  "哪一步必须成立，“所以”才能推出来？",
);
const FAIR_PROMPT = t(
  "Which describes their view the way they would?",
  "¿Cuál describe su postura como ellos lo harían?",
  "哪一条是按他们自己的说法描述他们的观点？",
);
const DISAGREE_PROMPT = t(
  "What are they disagreeing about?",
  "¿En qué no están de acuerdo?",
  "他们分歧在哪里？",
);

/** A three-line argument with its middle step hidden. */
const steps = (first: Text, so: Text): Text => ({
  en: `1. ${first.en}\n2. ?\nSo: ${so.en}`,
  es: `1. ${first.es}\n2. ?\nEntonces: ${so.es}`,
  zh: `1. ${first.zh}\n2. ？\n所以：${so.zh}`,
});

export const QUESTIONS: readonly BankQuestion[] = [
  {
    id: "atp-bike-lanes",
    skill: "answer_the_point",
    type: "choice",
    context: t(
      "“Main Street should get bike lanes. Fewer cars would make it safer for kids walking to school.”",
      "“La calle Main debería tener carriles para bicicletas. Menos autos la harían más segura para los niños que van a pie a la escuela.”",
      "“主街应该修自行车道。车少了，走路上学的孩子更安全。”",
    ),
    prompt: ANSWER_THE_POINT_PROMPT,
    options: [
      {
        id: "car",
        text: t(
          "You only say that because you don’t own a car.",
          "Lo dices solo porque no tienes auto.",
          "你这么说只是因为你没车。",
        ),
      },
      {
        id: "oak",
        text: t(
          "Most kids walk to school on Oak Street, not Main Street, so the lanes wouldn’t help them.",
          "La mayoría de los niños va a la escuela por la calle Oak, no por Main, así que los carriles no los ayudarían.",
          "大多数孩子走橡树街上学，不走主街，所以车道帮不到他们。",
        ),
      },
      {
        id: "ugly",
        text: t(
          "Bike lanes are ugly.",
          "Los carriles para bicicletas son feos.",
          "自行车道很难看。",
        ),
      },
    ],
    answerId: "oak",
    why: t(
      "It takes on the reason given, kids’ safety, and says why it may not hold.",
      "Responde a la razón dada, la seguridad de los niños, y dice por qué podría no sostenerse.",
      "它回应了给出的理由，也就是孩子的安全，并说明为什么可能站不住。",
    ),
  },
  {
    id: "atp-four-day",
    skill: "answer_the_point",
    type: "choice",
    context: t(
      "“Our school should move to a four-day week. Fewer teachers would quit.”",
      "“Nuestra escuela debería pasar a una semana de cuatro días. Renunciarían menos maestros.”",
      "“我们学校应该改成每周上四天。辞职的老师会变少。”",
    ),
    prompt: ANSWER_THE_POINT_PROMPT,
    options: [
      {
        id: "fridays",
        text: t(
          "You’re a teacher, so of course you want Fridays off.",
          "Eres maestro, claro que quieres los viernes libres.",
          "你是老师，当然想周五放假。",
        ),
      },
      {
        id: "kid",
        text: t(
          "I liked school when I was a kid.",
          "A mí me gustaba la escuela de niño.",
          "我小时候挺喜欢上学的。",
        ),
      },
      {
        id: "districts",
        text: t(
          "Two nearby districts switched, and just as many teachers quit there.",
          "Dos distritos cercanos cambiaron, y allí renunciaron igual de maestros.",
          "附近两个学区改了，辞职的老师一样多。",
        ),
      },
    ],
    answerId: "districts",
    why: t(
      "It tests the claim that fewer teachers would quit. The others are about people, not the claim.",
      "Pone a prueba la idea de que renunciarían menos maestros. Las otras hablan de personas, no de la idea.",
      "它检验了“辞职的老师会变少”这个说法。其他两条说的是人，不是这个说法。",
    ),
  },
  {
    id: "atp-prop-22",
    skill: "answer_the_point",
    type: "choice",
    context: t(
      "“Prop 22 (California, 2020) was good for app drivers. It let them keep choosing their own hours.”",
      "“La Prop 22 (California, 2020) fue buena para los conductores de apps. Les permitió seguir eligiendo sus horarios.”",
      "“22号提案（加州，2020年）对网约车司机有好处。它让司机继续自己选工作时间。”",
    ),
    prompt: ANSWER_THE_POINT_PROMPT,
    options: [
      {
        id: "funded",
        text: t(
          "App companies paid for the Yes campaign, so of course you’d hear that.",
          "Las empresas de apps pagaron la campaña del Sí, así que claro que oirías eso.",
          "支持方的竞选是网约车公司出的钱，你当然会听到这种话。",
        ),
      },
      {
        id: "employees",
        text: t(
          "Employees can have flexible hours too, so the choice wasn’t only between flexibility and none.",
          "Los empleados también pueden tener horarios flexibles, así que no se elegía solo entre flexibilidad y nada.",
          "雇员也可以有弹性工时，所以选择并不只是“有弹性”和“没弹性”。",
        ),
      },
      {
        id: "friends",
        text: t(
          "Most people I know don’t drive for apps.",
          "Casi nadie que conozco conduce para apps.",
          "我认识的人大多不开网约车。",
        ),
      },
    ],
    answerId: "employees",
    why: t(
      "It questions the reason given, flexible hours. Who paid for a campaign doesn’t show whether the claim is true.",
      "Cuestiona la razón dada, el horario flexible. Quién pagó una campaña no muestra si la idea es cierta.",
      "它质疑了给出的理由，也就是弹性工时。谁出钱搞竞选，并不能说明这个说法真不真。",
    ),
  },
  {
    id: "atp-winter-pool",
    skill: "answer_the_point",
    type: "choice",
    context: t(
      "“The town should keep the pool open in winter. Older people swim there when it’s too icy to walk outside.”",
      "“El pueblo debería mantener la piscina abierta en invierno. Las personas mayores nadan allí cuando hay demasiado hielo para caminar afuera.”",
      "“镇上冬天应该继续开放泳池。路上结冰没法散步时，老人会去那儿游泳。”",
    ),
    prompt: ANSWER_THE_POINT_PROMPT,
    options: [
      {
        id: "center",
        text: t(
          "The senior center already runs indoor exercise classes all winter.",
          "El centro para mayores ya tiene clases de ejercicio bajo techo todo el invierno.",
          "老年活动中心整个冬天都有室内锻炼课。",
        ),
      },
      {
        id: "fans",
        text: t(
          "Pool fans always want more money.",
          "Los fanáticos de la piscina siempre quieren más dinero.",
          "泳池爱好者总想多要钱。",
        ),
      },
      {
        id: "summer",
        text: t(
          "The pool is more fun in summer.",
          "La piscina es más divertida en verano.",
          "泳池夏天更好玩。",
        ),
      },
    ],
    answerId: "center",
    why: t(
      "It answers the reason given: older people would still have a place to exercise.",
      "Responde a la razón dada: las personas mayores seguirían teniendo dónde hacer ejercicio.",
      "它回应了给出的理由：老人仍然有地方锻炼。",
    ),
  },
  {
    id: "atp-phones",
    skill: "answer_the_point",
    type: "choice",
    context: t(
      "“We should ban phones in class. Students who use phones in class get lower grades.”",
      "“Deberíamos prohibir los teléfonos en clase. Los alumnos que los usan en clase sacan peores notas.”",
      "“上课应该禁止用手机。上课用手机的学生成绩更差。”",
    ),
    prompt: ANSWER_THE_POINT_PROMPT,
    options: [
      {
        id: "old",
        text: t(
          "You’re just too old to get phones.",
          "Es que eres demasiado mayor para entender los teléfonos.",
          "你就是年纪太大，不懂手机。",
        ),
      },
      {
        id: "cause",
        text: t(
          "Maybe students who are already struggling reach for their phones more, so phones might not be the cause.",
          "Quizá los alumnos a los que ya les va mal usan más el teléfono, así que el teléfono podría no ser la causa.",
          "也许本来就吃力的学生更爱拿手机，所以手机未必是原因。",
        ),
      },
      {
        id: "mine",
        text: t(
          "I like my phone.",
          "Me gusta mi teléfono.",
          "我喜欢我的手机。",
        ),
      },
    ],
    answerId: "cause",
    why: t(
      "It tests whether phones cause the lower grades, which is the post’s reason.",
      "Pone a prueba si los teléfonos causan las notas bajas, que es la razón de la publicación.",
      "它检验了手机是否导致成绩差，这正是帖子的理由。",
    ),
  },

  {
    id: "cts-crash-report",
    skill: "check_the_source",
    type: "choice",
    context: t(
      "A post says: “Bike lanes cut crashes in half, says the city’s traffic report.” The report says: “Crashes on streets with new bike lanes fell 12% in two years.”",
      "Una publicación dice: “Los carriles para bicicletas redujeron los choques a la mitad, según el informe de tráfico de la ciudad”. El informe dice: “Los choques en calles con carriles nuevos bajaron un 12% en dos años”.",
      "一条帖子说：“市交通报告说，自行车道让事故减少了一半。”报告原文是：“新建自行车道的街道，两年内事故下降了12%。”",
    ),
    prompt: t(
      "What’s wrong with the post?",
      "¿Qué falla en la publicación?",
      "这条帖子哪里有问题？",
    ),
    options: [
      {
        id: "city",
        text: t(
          "The report is from the city, so it can’t be trusted.",
          "El informe es de la ciudad, así que no es confiable.",
          "报告是市政府出的，所以不可信。",
        ),
      },
      {
        id: "number",
        text: t(
          "The report says 12%, not half.",
          "El informe dice 12%, no la mitad.",
          "报告说的是12%，不是一半。",
        ),
      },
      {
        id: "fine",
        text: t(
          "Nothing. The post quotes the report correctly.",
          "Nada. La publicación cita bien el informe.",
          "没问题，帖子引用得没错。",
        ),
      },
    ],
    answerId: "number",
    why: t(
      "The number changed between the source and the post.",
      "El número cambió entre la fuente y la publicación.",
      "数字从来源到帖子变了。",
    ),
  },
  {
    id: "cts-library-visits",
    skill: "check_the_source",
    type: "choice",
    context: t(
      "A post says: “The library is the most used building in town, per the town website.” The website says: “The library had 40,000 visits last year.”",
      "Una publicación dice: “La biblioteca es el edificio más usado del pueblo, según la web del pueblo”. La web dice: “La biblioteca tuvo 40,000 visitas el año pasado”.",
      "一条帖子说：“镇政府网站说，图书馆是镇上用得最多的建筑。”网站原文是：“图书馆去年有4万人次到访。”",
    ),
    prompt: t(
      "What should you ask?",
      "¿Qué deberías preguntar?",
      "你该问什么？",
    ),
    options: [
      {
        id: "compare",
        text: t(
          "Did other buildings have fewer visits? The website doesn’t compare.",
          "¿Otros edificios tuvieron menos visitas? La web no compara.",
          "其他建筑的到访更少吗？网站并没有比较。",
        ),
      },
      {
        id: "lot",
        text: t(
          "Nothing. 40,000 is a lot.",
          "Nada. 40,000 es mucho.",
          "不用问，4万已经很多了。",
        ),
      },
      {
        id: "writer",
        text: t(
          "Does the writer even go to the library?",
          "¿El autor siquiera va a la biblioteca?",
          "发帖的人自己去图书馆吗？",
        ),
      },
    ],
    answerId: "compare",
    why: t(
      "“Most used” is a comparison. The source gives one number and compares nothing.",
      "“El más usado” es una comparación. La fuente da un número y no compara nada.",
      "“用得最多”是比较。来源只给了一个数字，没有比较。",
    ),
  },
  {
    id: "cts-guide-yes",
    skill: "check_the_source",
    type: "choice",
    context: t(
      "A post says: “The official voter guide says Prop 40 will raise $100 billion.” In the guide, that number appears in the argument written by the measure’s supporters.",
      "Una publicación dice: “La guía oficial para votantes dice que la Prop 40 recaudará $100 mil millones”. En la guía, ese número aparece en el argumento escrito por quienes apoyan la medida.",
      "一条帖子说：“官方选民指南说，40号提案能筹到1000亿美元。”在指南里，这个数字出现在支持方写的论点中。",
    ),
    prompt: t("What’s the problem?", "¿Cuál es el problema?", "问题在哪里？"),
    options: [
      {
        id: "never",
        text: t(
          "Voter guides are never reliable.",
          "Las guías para votantes nunca son confiables.",
          "选民指南从来都不可靠。",
        ),
      },
      {
        id: "fine",
        text: t(
          "Nothing. If it’s printed in the guide, the guide says it.",
          "Nada. Si está impreso en la guía, la guía lo dice.",
          "没问题，印在指南里就是指南说的。",
        ),
      },
      {
        id: "side",
        text: t(
          "The number comes from one side’s argument, not from the guide itself.",
          "El número viene del argumento de un lado, no de la guía misma.",
          "这个数字来自一方的论点，不是指南本身的说法。",
        ),
      },
    ],
    answerId: "side",
    why: t(
      "The guide prints each side’s argument. A number in one side’s argument is that side’s claim.",
      "La guía publica el argumento de cada lado. Un número en el argumento de un lado es lo que afirma ese lado.",
      "指南会刊登双方各自的论点。出现在一方论点里的数字，是那一方的说法。",
    ),
  },
  {
    id: "cts-guide-no",
    skill: "check_the_source",
    type: "choice",
    context: t(
      "A post says: “The official voter guide says Prop 40 will cost California $25 billion.” In the guide, that number appears in the argument written by the measure’s opponents, citing a study.",
      "Una publicación dice: “La guía oficial para votantes dice que la Prop 40 le costará a California $25 mil millones”. En la guía, ese número aparece en el argumento de quienes se oponen, citando un estudio.",
      "一条帖子说：“官方选民指南说，40号提案会让加州损失250亿美元。”在指南里，这个数字出现在反对方的论点中，引用的是一项研究。",
    ),
    prompt: t("What’s the problem?", "¿Cuál es el problema?", "问题在哪里？"),
    options: [
      {
        id: "side",
        text: t(
          "The guide is printing one side’s argument, which cites a study. The guide itself doesn’t say it.",
          "La guía publica el argumento de un lado, que cita un estudio. La guía misma no lo dice.",
          "指南刊登的是一方引用研究的论点，指南本身并没这么说。",
        ),
      },
      {
        id: "studies",
        text: t(
          "Studies can always be bought.",
          "Los estudios siempre se pueden comprar.",
          "研究总是可以花钱买到的。",
        ),
      },
      {
        id: "fine",
        text: t(
          "Nothing. A study is a fact.",
          "Nada. Un estudio es un hecho.",
          "没问题，研究就是事实。",
        ),
      },
    ],
    answerId: "side",
    why: t(
      "The number is the opponents’ claim, based on a study. To check it, read the study.",
      "El número es lo que afirman los opositores, basado en un estudio. Para comprobarlo, lee el estudio.",
      "这个数字是反对方依据研究提出的说法。要核实，就去读那项研究。",
    ),
  },
  {
    id: "cts-parent-poll",
    skill: "check_the_source",
    type: "choice",
    context: t(
      "A post says: “A survey shows most parents want a four-day week.” The survey says: “62% of the 50 parents who answered our newsletter poll said yes.”",
      "Una publicación dice: “Una encuesta muestra que la mayoría de los padres quiere la semana de cuatro días”. La encuesta dice: “El 62% de los 50 padres que respondieron la encuesta del boletín dijo que sí”.",
      "一条帖子说：“调查显示多数家长想要每周上四天。”调查原文是：“回答我们通讯问卷的50位家长中，62%表示支持。”",
    ),
    prompt: t(
      "What would you want to check?",
      "¿Qué querrías comprobar?",
      "你会想核实什么？",
    ),
    options: [
      {
        id: "kids",
        text: t(
          "Whether the writer has kids.",
          "Si el autor tiene hijos.",
          "发帖人有没有孩子。",
        ),
      },
      {
        id: "sample",
        text: t(
          "Whether the 50 who answered are like the district’s other parents.",
          "Si los 50 que respondieron se parecen a los demás padres del distrito.",
          "答卷的50位家长和学区其他家长是否相似。",
        ),
      },
      {
        id: "fine",
        text: t(
          "Nothing. 62% is most.",
          "Nada. El 62% es la mayoría.",
          "不用核实，62%就是多数。",
        ),
      },
    ],
    answerId: "sample",
    why: t(
      "The survey covers 50 parents who chose to answer. “Most parents” claims more than that.",
      "La encuesta cubre a 50 padres que decidieron responder. “La mayoría de los padres” afirma más que eso.",
      "调查只覆盖了主动作答的50位家长。“多数家长”说得比这更多。",
    ),
  },

  {
    id: "fms-bike-parking",
    skill: "find_the_missing_step",
    type: "choice",
    context: steps(
      t(
        "Bike lanes make streets safer.",
        "Los carriles para bicicletas hacen más seguras las calles.",
        "自行车道让街道更安全。",
      ),
      t(
        "Main Street should replace its parking with bike lanes.",
        "La calle Main debería cambiar su estacionamiento por carriles para bicicletas.",
        "主街应该把停车位改成自行车道。",
      ),
    ),
    prompt: MISSING_STEP_PROMPT,
    options: [
      {
        id: "crashes",
        text: t(
          "Main Street has more crashes than any other street.",
          "La calle Main tiene más choques que cualquier otra.",
          "主街的事故比其他街都多。",
        ),
      },
      {
        id: "worth",
        text: t(
          "Safer streets are worth losing the parking.",
          "Que las calles sean más seguras vale perder el estacionamiento.",
          "街道更安全，值得失去停车位。",
        ),
      },
      {
        id: "switch",
        text: t(
          "Most drivers on Main Street would switch to bikes.",
          "La mayoría de los conductores de la calle Main se pasaría a la bicicleta.",
          "主街上的大多数司机会改骑自行车。",
        ),
      },
    ],
    answerId: "worth",
    why: t(
      "The “So” gives up parking. Only this step says the safety is worth that cost.",
      "El “Entonces” renuncia al estacionamiento. Solo este paso dice que la seguridad vale ese costo.",
      "“所以”意味着放弃停车位。只有这一步说明安全值得这个代价。",
    ),
  },
  {
    id: "fms-four-day",
    skill: "find_the_missing_step",
    type: "choice",
    context: steps(
      t(
        "A four-day week would save the district money on buses.",
        "La semana de cuatro días ahorraría dinero al distrito en autobuses.",
        "每周上四天能给学区省下校车开支。",
      ),
      t(
        "The district should switch to a four-day week.",
        "El distrito debería pasar a la semana de cuatro días.",
        "学区应该改成每周上四天。",
      ),
    ),
    prompt: MISSING_STEP_PROMPT,
    options: [
      {
        id: "others",
        text: t(
          "Other districts have switched.",
          "Otros distritos ya cambiaron.",
          "别的学区已经改了。",
        ),
      },
      {
        id: "buses",
        text: t(
          "Buses are expensive to run.",
          "Los autobuses cuestan mucho.",
          "校车运营很贵。",
        ),
      },
      {
        id: "worth",
        text: t(
          "Saving that money matters more than anything the district would lose.",
          "Ahorrar ese dinero importa más que cualquier cosa que el distrito perdería.",
          "省下这笔钱，比学区会失去的任何东西都重要。",
        ),
      },
    ],
    answerId: "worth",
    why: t(
      "Saving money leads to switching only if the saving outweighs what’s lost.",
      "Ahorrar lleva a cambiar solo si el ahorro pesa más que lo que se pierde.",
      "只有省下的钱比失去的更重要，省钱才能推出要改制。",
    ),
  },
  {
    id: "fms-prop-47",
    skill: "find_the_missing_step",
    type: "choice",
    context: steps(
      t(
        "Prop 47 (California, 2014) turned some theft and drug crimes from felonies into misdemeanors.",
        "La Prop 47 (California, 2014) convirtió algunos robos y delitos de drogas de delitos graves en delitos menores.",
        "47号提案（加州，2014年）把部分盗窃和毒品罪从重罪改为轻罪。",
      ),
      t(
        "Prop 47 led to more theft.",
        "La Prop 47 provocó más robos.",
        "47号提案导致盗窃增多。",
      ),
    ),
    prompt: MISSING_STEP_PROMPT,
    options: [
      {
        id: "voters",
        text: t(
          "Most voters supported Prop 47.",
          "La mayoría de los votantes apoyó la Prop 47.",
          "大多数选民支持了47号提案。",
        ),
      },
      {
        id: "penalties",
        text: t(
          "Lighter penalties lead people to commit more theft.",
          "Las penas más leves llevan a la gente a robar más.",
          "处罚变轻会让人偷得更多。",
        ),
      },
      {
        id: "crime",
        text: t("Theft is a crime.", "Robar es un delito.", "盗窃是犯罪。"),
      },
    ],
    answerId: "penalties",
    why: t(
      "The first step changes penalties. Only this step connects lighter penalties to more theft.",
      "El primer paso cambia las penas. Solo este paso une penas más leves con más robos.",
      "第一步改变的是处罚。只有这一步把处罚变轻和盗窃增多连起来。",
    ),
  },
  {
    id: "fms-prop-36",
    skill: "find_the_missing_step",
    type: "choice",
    context: steps(
      t(
        "Prop 36 (California, 2024) made some theft and drug crimes felonies again.",
        "La Prop 36 (California, 2024) volvió a convertir algunos robos y delitos de drogas en delitos graves.",
        "36号提案（加州，2024年）把部分盗窃和毒品罪重新定为重罪。",
      ),
      t(
        "More people will go to prison under Prop 36.",
        "Con la Prop 36, más personas irán a prisión.",
        "36号提案实施后，会有更多人进监狱。",
      ),
    ),
    prompt: MISSING_STEP_PROMPT,
    options: [
      {
        id: "felony",
        text: t(
          "People convicted of felonies are more likely to go to prison than people convicted of misdemeanors.",
          "Quien es condenado por un delito grave tiene más probabilidad de ir a prisión que quien lo es por uno menor.",
          "被判重罪的人比被判轻罪的人更可能进监狱。",
        ),
      },
      {
        id: "margin",
        text: t(
          "Prop 36 passed by a wide margin.",
          "La Prop 36 ganó por amplio margen.",
          "36号提案以大比分通过。",
        ),
      },
      {
        id: "cost",
        text: t(
          "Prisons are expensive.",
          "Las prisiones son caras.",
          "监狱开销很大。",
        ),
      },
    ],
    answerId: "felony",
    why: t(
      "The first step changes how crimes are classed. Only this step connects that to prison.",
      "El primer paso cambia cómo se clasifican los delitos. Solo este paso lo une con la prisión.",
      "第一步改变的是罪名等级。只有这一步把它和进监狱连起来。",
    ),
  },
  {
    id: "fms-pool-money",
    skill: "find_the_missing_step",
    type: "choice",
    context: steps(
      t(
        "The town pool loses money every winter.",
        "La piscina del pueblo pierde dinero cada invierno.",
        "镇上的泳池每年冬天都亏钱。",
      ),
      t(
        "The town should close the pool in winter.",
        "El pueblo debería cerrar la piscina en invierno.",
        "镇上应该在冬天关闭泳池。",
      ),
    ),
    prompt: MISSING_STEP_PROMPT,
    options: [
      {
        id: "fewer",
        text: t(
          "Fewer people swim in winter.",
          "En invierno nada menos gente.",
          "冬天游泳的人更少。",
        ),
      },
      {
        id: "rule",
        text: t(
          "The town shouldn’t keep running services that lose money.",
          "El pueblo no debería mantener servicios que pierden dinero.",
          "镇上不该继续开办亏钱的服务。",
        ),
      },
      {
        id: "built",
        text: t(
          "The pool was built in 1975.",
          "La piscina se construyó en 1975.",
          "泳池建于1975年。",
        ),
      },
    ],
    answerId: "rule",
    why: t(
      "Losing money leads to closing only if losing money is a reason to stop.",
      "Perder dinero lleva a cerrar solo si perder dinero es razón para dejar de hacerlo.",
      "只有亏钱本身就是停办的理由，亏钱才能推出要关闭。",
    ),
  },

  {
    id: "fov-pool-worth",
    skill: "facts_or_values",
    type: "choice",
    context: t(
      "Neighbors argue about heating the town pool in winter.",
      "Unos vecinos discuten si calentar la piscina del pueblo en invierno.",
      "邻居们在争论冬天要不要给镇上泳池供暖。",
    ),
    prompt: VALUES_PROMPT,
    options: [
      {
        id: "cost",
        text: t(
          "“Heating the pool costs $80,000 a year.”",
          "“Calentar la piscina cuesta $80,000 al año.”",
          "“给泳池供暖一年要8万美元。”",
        ),
      },
      {
        id: "health",
        text: t(
          "“Older people’s health is worth more than $80,000.”",
          "“La salud de las personas mayores vale más que $80,000.”",
          "“老人的健康比8万美元更重要。”",
        ),
      },
      {
        id: "swimmers",
        text: t(
          "“About 60 people swim there each winter week.”",
          "“Unas 60 personas nadan allí cada semana de invierno.”",
          "“冬天每周大约有60人去那儿游泳。”",
        ),
      },
    ],
    answerId: "health",
    why: t(
      "The cost and the number of swimmers can be checked. What health is worth is about what matters.",
      "El costo y el número de nadadores se pueden comprobar. Lo que vale la salud trata de lo que importa.",
      "开销和游泳人数都能核实。健康值多少，讲的是什么更重要。",
    ),
  },
  {
    id: "fov-bike-fact",
    skill: "facts_or_values",
    type: "choice",
    context: t(
      "Two neighbors argue about bike lanes on Main Street.",
      "Dos vecinos discuten sobre carriles para bicicletas en la calle Main.",
      "两位邻居在争论主街修自行车道的事。",
    ),
    prompt: t(
      "Which line is a fact someone could check?",
      "¿Qué frase es un hecho que alguien podría comprobar?",
      "哪句话是可以核实的事实？",
    ),
    options: [
      {
        id: "people",
        text: t(
          "“A street should belong to people, not cars.”",
          "“Una calle debería ser de la gente, no de los autos.”",
          "“街道应该属于人，而不是车。”",
        ),
      },
      {
        id: "parking",
        text: t(
          "“Parking matters more than speed.”",
          "“El estacionamiento importa más que la velocidad.”",
          "“停车比车速更重要。”",
        ),
      },
      {
        id: "shops",
        text: t(
          "“Shops on streets that got bike lanes lost customers.”",
          "“Las tiendas de calles que recibieron carriles perdieron clientes.”",
          "“修了自行车道的街上，商店顾客变少了。”",
        ),
      },
    ],
    answerId: "shops",
    why: t(
      "Customer numbers can be counted. The other two say what matters more.",
      "Los clientes se pueden contar. Las otras dos dicen qué importa más.",
      "顾客数量可以统计。另外两句讲的是什么更重要。",
    ),
  },
  {
    id: "fov-sunday-hours",
    skill: "facts_or_values",
    type: "choice",
    context: t(
      "Ana says the library should open on Sundays. Ben says it costs too much. Both agree it would cost $40,000 a year.",
      "Ana dice que la biblioteca debería abrir los domingos. Ben dice que cuesta demasiado. Ambos aceptan que costaría $40,000 al año.",
      "安娜说图书馆应该周日开放。本说太花钱。两人都认同一年要花4万美元。",
    ),
    prompt: t(
      "What’s left to disagree about?",
      "¿En qué siguen sin estar de acuerdo?",
      "他们还剩什么分歧？",
    ),
    options: [
      {
        id: "cost",
        text: t(
          "How much Sunday hours would cost.",
          "Cuánto costaría abrir los domingos.",
          "周日开放要花多少钱。",
        ),
      },
      {
        id: "worth",
        text: t(
          "Whether Sunday hours are worth $40,000.",
          "Si abrir los domingos vale $40,000.",
          "周日开放值不值4万美元。",
        ),
      },
      {
        id: "now",
        text: t(
          "Whether the library opens on Sundays now.",
          "Si la biblioteca abre los domingos ahora.",
          "图书馆现在周日开不开门。",
        ),
      },
    ],
    answerId: "worth",
    why: t(
      "They agree on the fact, the cost. What’s left is a values question: is it worth it?",
      "Coinciden en el hecho, el costo. Lo que queda es una cuestión de valores: ¿vale la pena?",
      "他们在事实（开销）上已有共识。剩下的是价值问题：值不值得？",
    ),
  },
  {
    id: "fov-prop-40",
    skill: "facts_or_values",
    type: "choice",
    context: t(
      "Two voters discuss Prop 40, a 2026 California measure for a one-time tax on billionaires’ wealth. A: “It would raise a lot of money for the state.” B: “Billionaires would move away first, so it would raise much less.”",
      "Dos votantes hablan de la Prop 40, una medida de California de 2026 para un impuesto único sobre la riqueza de los multimillonarios. A: “Recaudaría mucho dinero para el estado”. B: “Los multimillonarios se irían antes, así que recaudaría mucho menos”.",
      "两位选民在讨论40号提案，这是加州2026年对亿万富翁财富一次性征税的提案。A：“它能给州里筹到很多钱。”B：“亿万富翁会先搬走，所以筹到的会少得多。”",
    ),
    prompt: DISAGREE_PROMPT,
    options: [
      {
        id: "facts",
        text: t(
          "Facts: how much money it would raise.",
          "Hechos: cuánto dinero recaudaría.",
          "事实：能筹到多少钱。",
        ),
      },
      {
        id: "values",
        text: t(
          "Values: whether taxing wealth is fair.",
          "Valores: si es justo gravar la riqueza.",
          "价值：对财富征税是否公平。",
        ),
      },
      {
        id: "nothing",
        text: t(
          "Nothing. They agree.",
          "Nada. Están de acuerdo.",
          "没有分歧，他们意见一致。",
        ),
      },
    ],
    answerId: "facts",
    why: t(
      "Both talk about how much money comes in. That’s a prediction evidence can test.",
      "Los dos hablan de cuánto dinero entraría. Es una predicción que las pruebas pueden poner a prueba.",
      "两人说的都是能进账多少钱。这是可以用证据检验的预测。",
    ),
  },
  {
    id: "fov-phones-decide",
    skill: "facts_or_values",
    type: "choice",
    context: t(
      "A: “Kids need a break from phones at school.” B: “Parents, not schools, should decide what kids carry.”",
      "A: “Los niños necesitan un descanso del teléfono en la escuela”. B: “Los padres, no las escuelas, deberían decidir qué llevan los niños”.",
      "A：“孩子在学校需要远离手机。”B：“孩子带什么，应该由家长决定，而不是学校。”",
    ),
    prompt: DISAGREE_PROMPT,
    options: [
      {
        id: "use",
        text: t(
          "Facts: how much kids use phones.",
          "Hechos: cuánto usan el teléfono los niños.",
          "事实：孩子用手机用得多不多。",
        ),
      },
      {
        id: "now",
        text: t(
          "Facts: whether phones are allowed now.",
          "Hechos: si ahora se permiten los teléfonos.",
          "事实：现在允不允许带手机。",
        ),
      },
      {
        id: "who",
        text: t(
          "Values: who should get to decide.",
          "Valores: a quién le toca decidir.",
          "价值：该由谁来决定。",
        ),
      },
    ],
    answerId: "who",
    why: t(
      "B doesn’t dispute any fact. B says who should decide, which is about what matters.",
      "B no discute ningún hecho. B dice quién debería decidir, y eso trata de lo que importa.",
      "B没有争论任何事实。B说的是该由谁决定，这关乎什么更重要。",
    ),
  },

  {
    id: "df-library",
    skill: "describe_fairly",
    type: "choice",
    context: t(
      "Lee wants the town to build a bigger library.",
      "Lee quiere que el pueblo construya una biblioteca más grande.",
      "李希望镇上建一座更大的图书馆。",
    ),
    prompt: t(
      "Which describes Lee’s view the way Lee would?",
      "¿Cuál describe la postura de Lee como Lee lo haría?",
      "哪一条是按李自己的说法描述李的观点？",
    ),
    options: [
      {
        id: "room",
        text: t(
          "Lee thinks the kids’ programs need more room than the old building has.",
          "Lee cree que los programas infantiles necesitan más espacio del que tiene el edificio viejo.",
          "李认为孩子们的活动需要的空间比旧馆大。",
        ),
      },
      {
        id: "waste",
        text: t(
          "Lee wants to spend tax money on a fancy building.",
          "Lee quiere gastar dinero de impuestos en un edificio lujoso.",
          "李想把税金花在一座豪华建筑上。",
        ),
      },
      {
        id: "taxes",
        text: t(
          "Lee doesn’t care what things cost.",
          "A Lee no le importa lo que cuestan las cosas.",
          "李不在乎花多少钱。",
        ),
      },
    ],
    answerId: "room",
    why: t(
      "It gives Lee’s own reason. The others describe Lee the way a critic would.",
      "Da la razón de Lee. Las otras describen a Lee como lo haría un crítico.",
      "它说出了李自己的理由。另外两条是批评者口中的李。",
    ),
  },
  {
    id: "df-store-owners",
    skill: "describe_fairly",
    type: "choice",
    context: t(
      "Store owners oppose replacing Main Street’s parking with bike lanes.",
      "Los dueños de tiendas se oponen a cambiar el estacionamiento de la calle Main por carriles para bicicletas.",
      "店主们反对把主街的停车位改成自行车道。",
    ),
    prompt: FAIR_PROMPT,
    options: [
      {
        id: "hate",
        text: t(
          "They hate people on bikes.",
          "Odian a los ciclistas.",
          "他们讨厌骑车的人。",
        ),
      },
      {
        id: "money",
        text: t(
          "They only care about money.",
          "Solo les importa el dinero.",
          "他们只在乎钱。",
        ),
      },
      {
        id: "customers",
        text: t(
          "They worry customers who drive will have nowhere to park and will shop elsewhere.",
          "Les preocupa que los clientes que llegan en auto no tengan dónde estacionar y compren en otro lado.",
          "他们担心开车来的顾客没处停车，会去别处购物。",
        ),
      },
    ],
    answerId: "customers",
    why: t(
      "It states their worry in their own terms. The other two assign a motive they’d reject.",
      "Expone su preocupación en sus propios términos. Las otras dos les atribuyen un motivo que rechazarían.",
      "它用他们自己的话说出担忧。另外两条是给他们安上他们会否认的动机。",
    ),
  },
  {
    id: "df-prop-22-yes",
    skill: "describe_fairly",
    type: "choice",
    context: t(
      "Prop 22 (California, 2020) kept app-based drivers as independent contractors and added some new benefits.",
      "La Prop 22 (California, 2020) mantuvo a los conductores de apps como contratistas independientes y agregó algunos beneficios nuevos.",
      "22号提案（加州，2020年）让网约车司机继续做独立承包人，并增加了一些新福利。",
    ),
    prompt: t(
      "Which describes supporters’ view the way they would?",
      "¿Cuál describe la postura de quienes la apoyaron como ellos lo harían?",
      "哪一条是按支持者自己的说法描述他们的观点？",
    ),
    options: [
      {
        id: "flex",
        text: t(
          "Drivers should keep choosing when and how much they work, and get some new protections.",
          "Los conductores deberían seguir eligiendo cuándo y cuánto trabajan, y recibir algunas protecciones nuevas.",
          "司机应该继续自己决定何时工作、干多少，同时得到一些新的保障。",
        ),
      },
      {
        id: "avoid",
        text: t(
          "App companies should get to avoid paying drivers fairly.",
          "Las empresas de apps deberían poder evitar pagar bien a los conductores.",
          "网约车公司应该可以不公平地付钱给司机。",
        ),
      },
      {
        id: "matter",
        text: t(
          "Drivers don’t matter much.",
          "Los conductores no importan mucho.",
          "司机不太重要。",
        ),
      },
    ],
    answerId: "flex",
    why: t(
      "Supporters would say this themselves. The others are how opponents might put it.",
      "Así lo dirían los propios partidarios. Las otras son como lo dirían sus opositores.",
      "这是支持者自己会说的话。另外两条是反对者可能的说法。",
    ),
  },
  {
    id: "df-prop-22-no",
    skill: "describe_fairly",
    type: "choice",
    context: t(
      "Prop 22 (California, 2020) kept app-based drivers as independent contractors and added some new benefits.",
      "La Prop 22 (California, 2020) mantuvo a los conductores de apps como contratistas independientes y agregó algunos beneficios nuevos.",
      "22号提案（加州，2020年）让网约车司机继续做独立承包人，并增加了一些新福利。",
    ),
    prompt: t(
      "Which describes opponents’ view the way they would?",
      "¿Cuál describe la postura de quienes se opusieron como ellos lo harían?",
      "哪一条是按反对者自己的说法描述他们的观点？",
    ),
    options: [
      {
        id: "jobs",
        text: t(
          "They want to get rid of app jobs.",
          "Quieren acabar con los trabajos de apps.",
          "他们想让网约车工作消失。",
        ),
      },
      {
        id: "tech",
        text: t(
          "They are against new technology.",
          "Están en contra de la tecnología nueva.",
          "他们反对新技术。",
        ),
      },
      {
        id: "protections",
        text: t(
          "Drivers should get the full protections employees get, like a minimum wage for all their time on the job.",
          "Los conductores deberían tener todas las protecciones de los empleados, como un salario mínimo por todo su tiempo de trabajo.",
          "司机应该享有雇员的全部保障，比如整个工作时间都有最低工资。",
        ),
      },
    ],
    answerId: "protections",
    why: t(
      "Opponents would say this themselves. The others are how supporters might put it.",
      "Así lo dirían los propios opositores. Las otras son como lo dirían sus partidarios.",
      "这是反对者自己会说的话。另外两条是支持者可能的说法。",
    ),
  },
  {
    id: "df-four-day-parents",
    skill: "describe_fairly",
    type: "choice",
    context: t(
      "Some parents oppose a four-day school week.",
      "Algunos padres se oponen a la semana escolar de cuatro días.",
      "一些家长反对每周上四天学。",
    ),
    prompt: FAIR_PROMPT,
    options: [
      {
        id: "care",
        text: t(
          "They worry about finding care for their kids on the fifth day.",
          "Les preocupa encontrar quién cuide a sus hijos el quinto día.",
          "他们担心第五天找不到人照看孩子。",
        ),
      },
      {
        id: "babysit",
        text: t(
          "They just want the school to babysit for free.",
          "Solo quieren que la escuela cuide a sus hijos gratis.",
          "他们只是想让学校免费帮忙带孩子。",
        ),
      },
      {
        id: "trust",
        text: t(
          "They don’t trust teachers.",
          "No confían en los maestros.",
          "他们不信任老师。",
        ),
      },
    ],
    answerId: "care",
    why: t(
      "It names a concern they’d recognize. The other two put words in their mouths.",
      "Nombra una preocupación que reconocerían. Las otras dos les ponen palabras en la boca.",
      "它说出了他们会认同的担忧。另外两条是强加给他们的话。",
    ),
  },

  {
    id: "w-step-pool",
    skill: "find_the_missing_step",
    type: "written",
    kind: "missing_step",
    context: steps(
      t(
        "Heating the town pool in winter costs $80,000 a year.",
        "Calentar la piscina del pueblo en invierno cuesta $80,000 al año.",
        "冬天给镇上泳池供暖一年要8万美元。",
      ),
      t(
        "The town should close the pool in winter.",
        "El pueblo debería cerrar la piscina en invierno.",
        "镇上应该在冬天关闭泳池。",
      ),
    ),
    prompt: t(
      "Write the step that has to be true for the “So” to follow.",
      "Escribe el paso que tiene que ser cierto para llegar al “Entonces”.",
      "写出必须成立的那一步，让“所以”能推出来。",
    ),
    example: t(
      "Keeping the pool open in winter isn’t worth $80,000 a year to the town.",
      "Para el pueblo, mantener la piscina abierta en invierno no vale $80,000 al año.",
      "对镇上来说，冬天开放泳池不值每年8万美元。",
    ),
  },
  {
    id: "w-step-phones",
    skill: "find_the_missing_step",
    type: "written",
    kind: "missing_step",
    context: steps(
      t(
        "Phones distract students in class.",
        "Los teléfonos distraen a los alumnos en clase.",
        "手机会让学生上课分心。",
      ),
      t(
        "The school should ban phones in class.",
        "La escuela debería prohibir los teléfonos en clase.",
        "学校应该禁止上课用手机。",
      ),
    ),
    prompt: t(
      "Write the step that has to be true for the “So” to follow.",
      "Escribe el paso que tiene que ser cierto para llegar al “Entonces”.",
      "写出必须成立的那一步，让“所以”能推出来。",
    ),
    example: t(
      "The school should remove things that distract students in class when the cost of doing so is small.",
      "La escuela debería quitar lo que distrae a los alumnos en clase cuando hacerlo cuesta poco.",
      "只要代价不大，学校就应该去掉让学生上课分心的东西。",
    ),
  },
  {
    id: "w-decide-prop-40",
    skill: "check_the_source",
    type: "written",
    kind: "before_deciding",
    context: t(
      "Prop 40 (California, 2026), in one line: a one-time tax on the wealth of California billionaires.",
      "La Prop 40 (California, 2026), en una línea: un impuesto único sobre la riqueza de los multimillonarios de California.",
      "40号提案（加州，2026年）一句话概括：对加州亿万富翁的财富一次性征税。",
    ),
    prompt: t(
      "What would you need to find out before deciding? Name two things.",
      "¿Qué tendrías que averiguar antes de decidir? Nombra dos cosas.",
      "做决定前，你需要弄清什么？说出两点。",
    ),
    example: t(
      "How much it would really raise, since some billionaires might move first. What the money would pay for.",
      "Cuánto recaudaría de verdad, porque algunos multimillonarios podrían irse antes. En qué se gastaría el dinero.",
      "它实际能筹到多少，因为有些亿万富翁可能先搬走。这笔钱会用在哪里。",
    ),
  },
  {
    id: "w-decide-prop-22",
    skill: "check_the_source",
    type: "written",
    kind: "before_deciding",
    context: t(
      "Prop 22 (California, 2020), in one line: app-based drivers stay independent contractors, with some new benefits.",
      "La Prop 22 (California, 2020), en una línea: los conductores de apps siguen como contratistas independientes, con algunos beneficios nuevos.",
      "22号提案（加州，2020年）一句话概括：网约车司机继续做独立承包人，并获得一些新福利。",
    ),
    prompt: t(
      "What would you need to find out before deciding? Name two things.",
      "¿Qué tendrías que averiguar antes de decidir? Nombra dos cosas.",
      "做决定前，你需要弄清什么？说出两点。",
    ),
    example: t(
      "What the new benefits are worth compared with what employees get. Whether most drivers want to stay contractors.",
      "Cuánto valen los nuevos beneficios comparados con lo que reciben los empleados. Si la mayoría de los conductores quiere seguir como contratista.",
      "新福利和雇员待遇相比值多少。大多数司机是否想继续做承包人。",
    ),
  },
  {
    id: "w-moral-murder",
    skill: "facts_or_values",
    type: "written",
    kind: "moral",
    prompt: t(
      "Explain why murder is wrong.",
      "Explica por qué matar a alguien es malo.",
      "解释为什么谋杀是错的。",
    ),
    example: t(
      "It takes away everything a person would ever do or feel. If anyone could be killed, everyone would live afraid.",
      "Le quita a una persona todo lo que alguna vez haría o sentiría. Si a cualquiera pudieran matarlo, todos vivirían con miedo.",
      "它夺走了一个人以后会做的一切、会有的一切感受。如果谁都可能被杀，人人都会活在恐惧里。",
    ),
  },
  {
    id: "w-moral-lying",
    skill: "facts_or_values",
    type: "written",
    kind: "moral",
    prompt: t(
      "Explain why lying is usually wrong.",
      "Explica por qué mentir suele estar mal.",
      "解释为什么说谎通常是错的。",
    ),
    example: t(
      "People make choices based on what others tell them. A lie makes that choice for them without asking. That treats them as a tool, not a person.",
      "La gente decide según lo que otros le dicen. Una mentira decide por ellos sin preguntar. Eso los trata como herramienta, no como persona.",
      "人们根据别人告诉他们的话做选择。谎言不经同意就替他们做了选择。这是把人当工具，而不是当人。",
    ),
  },
];

/** Puzzles stay out of graded sittings, since anyone can try them without an account. */
export const PUZZLES: readonly Puzzle[] = [
  {
    id: "pz-library-hours",
    given: t(
      "The library closes at 5 pm on weekdays.",
      "La biblioteca cierra a las 5 pm entre semana.",
      "图书馆工作日下午5点关门。",
    ),
    conclusion: t(
      "Many people who work can’t use the library on weekdays.",
      "Mucha gente que trabaja no puede usar la biblioteca entre semana.",
      "很多上班的人工作日用不上图书馆。",
    ),
    options: [
      {
        id: "work",
        text: t(
          "Many people who work are at work until after 5 pm.",
          "Mucha gente que trabaja está en el trabajo hasta después de las 5 pm.",
          "很多上班的人要工作到下午5点以后。",
        ),
      },
      {
        id: "children",
        text: t(
          "The library has a big children’s section.",
          "La biblioteca tiene una gran sección infantil.",
          "图书馆有个很大的儿童区。",
        ),
      },
      {
        id: "night",
        text: t(
          "Some people like to read at night.",
          "A algunas personas les gusta leer de noche.",
          "有些人喜欢晚上看书。",
        ),
      },
    ],
    answerId: "work",
    why: t(
      "Closing at 5 shuts people out only if they’re still at work then.",
      "Cerrar a las 5 deja fuera a la gente solo si a esa hora sigue trabajando.",
      "只有那时人还在上班，5点关门才会把他们挡在门外。",
    ),
  },
  {
    id: "pz-street-trees",
    given: t(
      "Trees on a street lower its summer temperature.",
      "Los árboles en una calle bajan su temperatura en verano.",
      "街上种树能降低夏天的气温。",
    ),
    conclusion: t(
      "The town should plant trees on Main Street.",
      "El pueblo debería plantar árboles en la calle Main.",
      "镇上应该在主街种树。",
    ),
    options: [
      {
        id: "pretty",
        text: t("Trees are pretty.", "Los árboles son bonitos.", "树很好看。"),
      },
      {
        id: "cooler",
        text: t(
          "Making Main Street cooler in summer is worth what trees cost.",
          "Que la calle Main esté más fresca en verano vale lo que cuestan los árboles.",
          "让主街夏天更凉快，值得种树的花费。",
        ),
      },
      {
        id: "shops",
        text: t(
          "Main Street has many shops.",
          "La calle Main tiene muchas tiendas.",
          "主街上有很多商店。",
        ),
      },
    ],
    answerId: "cooler",
    why: t(
      "Cooler streets lead to planting only if the cooling is worth the cost.",
      "Calles más frescas llevan a plantar solo si el fresco vale el costo.",
      "只有降温值得花这笔钱，街道变凉快才能推出要种树。",
    ),
  },
  {
    id: "pz-hourly-bus",
    given: t(
      "Buses come only once an hour on Oak Street.",
      "En la calle Oak el autobús pasa solo una vez por hora.",
      "橡树街的公交车一小时才来一趟。",
    ),
    conclusion: t(
      "People on Oak Street mostly drive.",
      "La gente de la calle Oak casi siempre va en auto.",
      "橡树街的人大多开车。",
    ),
    options: [
      {
        id: "cheaper",
        text: t(
          "Buses are cheaper than cars.",
          "El autobús es más barato que el auto.",
          "坐公交比开车便宜。",
        ),
      },
      {
        id: "long",
        text: t(
          "Oak Street is long.",
          "La calle Oak es larga.",
          "橡树街很长。",
        ),
      },
      {
        id: "wait",
        text: t(
          "People who can drive won’t wait up to an hour for a bus.",
          "Quien puede ir en auto no espera hasta una hora por un autobús.",
          "能开车的人不会等上一小时公交。",
        ),
      },
    ],
    answerId: "wait",
    why: t(
      "A rare bus leads to driving only if people won’t wait for it.",
      "Un autobús poco frecuente lleva a usar el auto solo si la gente no lo espera.",
      "只有人们不愿等，班次少才会导致大家开车。",
    ),
  },
  {
    id: "pz-cafeteria",
    given: t(
      "The school cafeteria throws away half its food.",
      "El comedor escolar tira la mitad de su comida.",
      "学校食堂扔掉了一半的食物。",
    ),
    conclusion: t(
      "The cafeteria is making too much food.",
      "El comedor está preparando demasiada comida.",
      "食堂做的饭太多了。",
    ),
    options: [
      {
        id: "more",
        text: t(
          "The food is thrown away because there’s more than students eat.",
          "La comida se tira porque hay más de lo que comen los alumnos.",
          "食物被扔掉，是因为做得比学生吃的多。",
        ),
      },
      {
        id: "daily",
        text: t(
          "The cafeteria serves lunch every day.",
          "El comedor sirve almuerzo todos los días.",
          "食堂每天都供应午餐。",
        ),
      },
      {
        id: "pizza",
        text: t(
          "Students like pizza.",
          "A los alumnos les gusta la pizza.",
          "学生喜欢吃比萨。",
        ),
      },
    ],
    answerId: "more",
    why: t(
      "Food could be thrown away because students dislike it. Only this step says the amount is the reason.",
      "La comida podría tirarse porque no les gusta. Solo este paso dice que la causa es la cantidad.",
      "食物也可能因为学生不爱吃而被扔。只有这一步说明原因是量太多。",
    ),
  },
  {
    id: "pz-night-crashes",
    given: t(
      "Most crashes on Elm Street happen at night.",
      "La mayoría de los choques en la calle Elm ocurre de noche.",
      "榆树街的事故大多发生在夜里。",
    ),
    conclusion: t(
      "Brighter streetlights on Elm Street would prevent crashes.",
      "Farolas más brillantes en la calle Elm evitarían choques.",
      "榆树街装更亮的路灯能减少事故。",
    ),
    options: [
      {
        id: "old",
        text: t(
          "Elm Street’s streetlights are old.",
          "Las farolas de la calle Elm son viejas.",
          "榆树街的路灯很旧。",
        ),
      },
      {
        id: "dark",
        text: t(
          "The night crashes happen because drivers can’t see well in the dark.",
          "Los choques nocturnos ocurren porque los conductores no ven bien en la oscuridad.",
          "夜里出事故，是因为司机在黑暗中看不清。",
        ),
      },
      {
        id: "cost",
        text: t(
          "Streetlights cost money.",
          "Las farolas cuestan dinero.",
          "路灯要花钱。",
        ),
      },
    ],
    answerId: "dark",
    why: t(
      "Night crashes might have other causes. Light helps only if darkness is the cause.",
      "Los choques nocturnos podrían tener otras causas. La luz ayuda solo si la causa es la oscuridad.",
      "夜间事故可能另有原因。只有黑暗是原因时，灯光才有用。",
    ),
  },
  {
    id: "pz-dog-park",
    given: t(
      "The park’s dog area is full every evening.",
      "La zona para perros del parque se llena todas las tardes.",
      "公园的遛狗区每天傍晚都满。",
    ),
    conclusion: t(
      "The park needs a bigger dog area.",
      "El parque necesita una zona para perros más grande.",
      "公园需要更大的遛狗区。",
    ),
    options: [
      {
        id: "opened",
        text: t(
          "The dog area opened last spring.",
          "La zona para perros abrió la primavera pasada.",
          "遛狗区去年春天开放。",
        ),
      },
      {
        id: "exercise",
        text: t(
          "Dogs need exercise.",
          "Los perros necesitan ejercicio.",
          "狗需要运动。",
        ),
      },
      {
        id: "turned",
        text: t(
          "When it’s full, people with dogs are turned away, and the park should make room for them.",
          "Cuando se llena, la gente con perros se queda fuera, y el parque debería hacerles lugar.",
          "满了以后，带狗的人只能离开，而公园应该给他们腾出地方。",
        ),
      },
    ],
    answerId: "turned",
    why: t(
      "A full area needs to grow only if people are left out and the park should fit them.",
      "Una zona llena necesita crecer solo si alguien se queda fuera y el parque debería hacerle lugar.",
      "只有有人被挡在外面、而公园又该容纳他们时，满员才意味着要扩建。",
    ),
  },
  {
    id: "pz-read-the-bill",
    given: t(
      "Ms. Park read every page of the bill.",
      "La Sra. Park leyó todas las páginas del proyecto de ley.",
      "朴女士读完了这份法案的每一页。",
    ),
    conclusion: t(
      "Ms. Park can explain what the bill does.",
      "La Sra. Park puede explicar qué hace el proyecto de ley.",
      "朴女士能讲清这份法案做什么。",
    ),
    options: [
      {
        id: "pages",
        text: t(
          "The bill is 40 pages long.",
          "El proyecto de ley tiene 40 páginas.",
          "这份法案有40页。",
        ),
      },
      {
        id: "council",
        text: t(
          "Ms. Park is on the town council.",
          "La Sra. Park está en el concejo del pueblo.",
          "朴女士是镇议会成员。",
        ),
      },
      {
        id: "understand",
        text: t(
          "Anyone who has read every page of a bill can explain what it does.",
          "Quien leyó todas las páginas de un proyecto de ley puede explicar qué hace.",
          "读完一份法案每一页的人，都能讲清它做什么。",
        ),
      },
    ],
    answerId: "understand",
    why: t(
      "Reading leads to explaining only if reading every page is enough to understand it.",
      "Leer lleva a poder explicar solo si leer todas las páginas basta para entenderlo.",
      "只有读完每一页就足以理解，读过才能推出会讲解。",
    ),
  },
];

const byId = new Map(QUESTIONS.map((q) => [q.id, q]));

export function questionById(id: string): BankQuestion | undefined {
  return byId.get(id);
}
