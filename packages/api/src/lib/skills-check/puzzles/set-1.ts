import type { Puzzle, Text } from "../bank";

const t = (en: string, es: string, zh: string): Text => ({ en, es, zh });

export const SET_1: readonly Puzzle[] = [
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
        feedback: t(
          "If they’re still at work at 5, the library is closed by the time they’re free.",
          "Si a las 5 siguen trabajando, la biblioteca ya cerró cuando salen.",
          "如果5点时他们还在上班，等他们下班图书馆已经关了。",
        ),
      },
      {
        id: "children",
        text: t(
          "The library has a big children’s section.",
          "La biblioteca tiene una gran sección infantil.",
          "图书馆有个很大的儿童区。",
        ),
        feedback: t(
          "This tells us what’s inside the library, not who can get there before it closes.",
          "Esto dice qué hay dentro de la biblioteca, no quién llega antes de que cierre.",
          "这说的是图书馆里有什么，不是谁能在关门前赶到。",
        ),
      },
      {
        id: "night",
        text: t(
          "Some people like to read at night.",
          "A algunas personas les gusta leer de noche.",
          "有些人喜欢晚上看书。",
        ),
        feedback: t(
          "Liking to read at night is about taste, not about whether work keeps people away.",
          "Que a alguien le guste leer de noche es cuestión de gusto, no de si el trabajo se lo impide.",
          "喜欢晚上看书是个人习惯，跟上班会不会让人去不了无关。",
        ),
      },
      {
        id: "online",
        text: t(
          "Most people prefer to borrow books online.",
          "La mayoría de la gente prefiere pedir libros prestados en línea.",
          "大多数人更愿意在网上借书。",
        ),
        feedback: t(
          "Where people prefer to borrow books doesn’t say whether work keeps them from the library.",
          "Dónde prefiere la gente pedir libros no dice si el trabajo les impide ir a la biblioteca.",
          "人们更爱在哪儿借书，说明不了上班会不会让人去不了图书馆。",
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
        feedback: t(
          "Looks may be a fair reason, but it doesn’t say the cooling is worth the cost.",
          "Que se vean bien puede ser una razón, pero no dice que el fresco valga el costo.",
          "好看也许是个理由，但它没说降温值得花这笔钱。",
        ),
      },
      {
        id: "cooler",
        text: t(
          "Making Main Street cooler in summer is worth what trees cost.",
          "Que la calle Main esté más fresca en verano vale lo que cuestan los árboles.",
          "让主街夏天更凉快，值得种树的花费。",
        ),
        feedback: t(
          "Trees cool the street, and the cooling is worth the cost, so planting them makes sense.",
          "Los árboles refrescan la calle y ese fresco vale el costo, así que plantarlos tiene sentido.",
          "树能让街道降温，而降温值得花这笔钱，所以种树说得通。",
        ),
      },
      {
        id: "shops",
        text: t(
          "Main Street has many shops.",
          "La calle Main tiene muchas tiendas.",
          "主街上有很多商店。",
        ),
        feedback: t(
          "The shops describe Main Street, but they don’t say cooling it is worth paying for.",
          "Las tiendas describen la calle Main, pero no dicen que valga la pena pagar por refrescarla.",
          "商店说明了主街的样子，但没说为降温花钱值得。",
        ),
      },
      {
        id: "leaves",
        text: t(
          "Trees lose their leaves in the fall.",
          "Los árboles pierden las hojas en otoño.",
          "树到秋天会落叶。",
        ),
        feedback: t(
          "That’s true, but it says nothing about whether cooler summers are worth what trees cost.",
          "Es cierto, pero no dice si vale la pena el costo de los árboles por un verano más fresco.",
          "这是真的，但它没说凉快的夏天值不值得种树的花费。",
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
        feedback: t(
          "Lower cost is a reason to take the bus, so it pulls away from driving.",
          "Un precio más bajo es una razón para tomar el autobús, así que aleja del auto.",
          "更便宜是坐公交的理由，反而不支持开车。",
        ),
      },
      {
        id: "long",
        text: t(
          "Oak Street is long.",
          "La calle Oak es larga.",
          "橡树街很长。",
        ),
        feedback: t(
          "The street’s length doesn’t say how people feel about a long wait.",
          "Lo larga que es la calle no dice qué piensa la gente de esperar mucho.",
          "街道长短说明不了人们愿不愿意久等。",
        ),
      },
      {
        id: "wait",
        text: t(
          "People who can drive won’t wait up to an hour for a bus.",
          "Quien puede ir en auto no espera hasta una hora por un autobús.",
          "能开车的人不会等上一小时公交。",
        ),
        feedback: t(
          "If people won’t wait that long, a bus once an hour sends them to their cars.",
          "Si la gente no espera tanto, un autobús por hora la lleva a usar el auto.",
          "如果人们不愿等那么久，一小时一趟的公交就会让他们去开车。",
        ),
      },
      {
        id: "stops",
        text: t(
          "Oak Street has a bus stop on every corner.",
          "La calle Oak tiene una parada de autobús en cada esquina.",
          "橡树街每个街角都有公交站。",
        ),
        feedback: t(
          "More stops don’t tell us whether people choose to wait for the bus or drive.",
          "Más paradas no dicen si la gente elige esperar el autobús o manejar.",
          "站多不多，说明不了人们是愿意等公交还是选择开车。",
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
        feedback: t(
          "This says the waste comes from making more than students eat, which is too much food.",
          "Esto dice que se tira porque se prepara más de lo que comen, y eso es demasiada comida.",
          "这说明浪费来自做得比学生吃的多，也就是做多了。",
        ),
      },
      {
        id: "daily",
        text: t(
          "The cafeteria serves lunch every day.",
          "El comedor sirve almuerzo todos los días.",
          "食堂每天都供应午餐。",
        ),
        feedback: t(
          "Serving every day tells us how often, not why the food gets thrown away.",
          "Servir todos los días dice con qué frecuencia, no por qué se tira la comida.",
          "每天供应说的是频率，不是食物为什么被扔掉。",
        ),
      },
      {
        id: "pizza",
        text: t(
          "Students like pizza.",
          "A los alumnos les gusta la pizza.",
          "学生喜欢吃比萨。",
        ),
        feedback: t(
          "Knowing a food students like doesn’t say the leftovers come from making too much.",
          "Saber qué comida les gusta no dice que las sobras vengan de preparar demasiado.",
          "知道学生爱吃什么，说明不了剩饭是因为做多了。",
        ),
      },
      {
        id: "packed",
        text: t(
          "Some students bring lunch from home.",
          "Algunos estudiantes traen el almuerzo de casa.",
          "有些学生从家里带午饭。",
        ),
        feedback: t(
          "Packed lunches might explain some waste, but this doesn’t show the cafeteria makes more than students eat.",
          "Los almuerzos de casa podrían explicar parte del desperdicio, pero no muestran que la cafetería prepare más de lo que comen los estudiantes.",
          "自带午饭也许能解释一部分浪费，但这并不说明食堂做的比学生吃的多。",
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
        feedback: t(
          "Old lights might be worth replacing, but that doesn’t say darkness causes the crashes.",
          "Quizá convenga cambiar las farolas viejas, pero eso no dice que la oscuridad cause los choques.",
          "旧路灯也许该换，但这没说明事故是因为天黑。",
        ),
      },
      {
        id: "dark",
        text: t(
          "The night crashes happen because drivers can’t see well in the dark.",
          "Los choques nocturnos ocurren porque los conductores no ven bien en la oscuridad.",
          "夜里出事故，是因为司机在黑暗中看不清。",
        ),
        feedback: t(
          "If darkness causes the crashes, more light takes away that cause.",
          "Si la oscuridad causa los choques, más luz quita esa causa.",
          "如果事故是黑暗造成的，更多灯光就能消除这个原因。",
        ),
      },
      {
        id: "cost",
        text: t(
          "Streetlights cost money.",
          "Las farolas cuestan dinero.",
          "路灯要花钱。",
        ),
        feedback: t(
          "Cost matters when deciding to buy lights, but it doesn’t say whether they would work.",
          "El costo importa para decidir comprarlas, pero no dice si funcionarían.",
          "花多少钱影响买不买，但说明不了路灯有没有用。",
        ),
      },
      {
        id: "faster",
        text: t(
          "Many drivers on Elm Street go faster at night.",
          "Muchos conductores de la calle Elm van más rápido de noche.",
          "榆树街上很多司机晚上开得更快。",
        ),
        feedback: t(
          "Speed could be the cause instead, and then brighter lights wouldn’t prevent the crashes.",
          "La velocidad podría ser la causa, y entonces unas luces más brillantes no evitarían los choques.",
          "原因也可能是车速，那样的话路灯再亮也防不住这些事故。",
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
        feedback: t(
          "When it opened tells us its age, not whether anyone gets left out.",
          "Cuándo abrió dice cuánto tiempo tiene, no si alguien se queda fuera.",
          "什么时候开放只说明它开了多久，不说明有没有人进不去。",
        ),
      },
      {
        id: "exercise",
        text: t(
          "Dogs need exercise.",
          "Los perros necesitan ejercicio.",
          "狗需要运动。",
        ),
        feedback: t(
          "Dogs do need exercise, but this doesn’t say the full area turns anyone away.",
          "Los perros sí necesitan ejercicio, pero esto no dice que la zona llena deje a alguien fuera.",
          "狗确实需要运动，但这没说满员会把人挡在外面。",
        ),
      },
      {
        id: "turned",
        text: t(
          "When it’s full, people with dogs are turned away, and the park should make room for them.",
          "Cuando se llena, la gente con perros se queda fuera, y el parque debería hacerles lugar.",
          "满了以后，带狗的人只能离开，而公园应该给他们腾出地方。",
        ),
        feedback: t(
          "People are left out, and the park should fit them, so it needs more room.",
          "Hay gente que se queda fuera y el parque debería hacerle lugar, así que necesita más espacio.",
          "有人被挡在外面，而公园又该容纳他们，所以需要更大的地方。",
        ),
      },
      {
        id: "smaller",
        text: t(
          "Dog areas in other parks are smaller.",
          "Las áreas para perros de otros parques son más pequeñas.",
          "别的公园的遛狗区更小。",
        ),
        feedback: t(
          "Other parks’ dog areas don’t show that people are being turned away here.",
          "Las áreas de otros parques no muestran que aquí se esté rechazando a gente.",
          "别的公园的遛狗区大小，说明不了这里有人被拒之门外。",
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
        feedback: t(
          "The length shows how much she read, not that reading it was enough to understand it.",
          "La extensión muestra cuánto leyó, no que leerlo bastara para entenderlo.",
          "页数说明她读了多少，不说明读完就足以理解。",
        ),
      },
      {
        id: "council",
        text: t(
          "Ms. Park is on the town council.",
          "La Sra. Park está en el concejo del pueblo.",
          "朴女士是镇议会成员。",
        ),
        feedback: t(
          "Her job says why she might read it, not that reading it lets her explain it.",
          "Su cargo dice por qué podría leerlo, no que leerlo le permita explicarlo.",
          "她的职务说明她为什么会读，不说明读了就能讲清。",
        ),
      },
      {
        id: "understand",
        text: t(
          "Anyone who has read every page of a bill can explain what it does.",
          "Quien leyó todas las páginas de un proyecto de ley puede explicar qué hace.",
          "读完一份法案每一页的人，都能讲清它做什么。",
        ),
        feedback: t(
          "She read every page, and that is enough to explain a bill, so she can explain this one.",
          "Leyó todas las páginas, y eso basta para explicar un proyecto de ley, así que puede explicar este.",
          "她读完了每一页，而这足以讲清一份法案，所以她能讲清这份。",
        ),
      },
      {
        id: "before",
        text: t(
          "Ms. Park has read many bills before.",
          "La Sra. Park ha leído muchos proyectos de ley antes.",
          "朴女士以前读过很多法案。",
        ),
        feedback: t(
          "Having read other bills doesn’t show that reading every page lets someone explain this one.",
          "Haber leído otros proyectos no muestra que leer cada página permita explicar este.",
          "读过别的法案，并不能说明每页都读过的人就能讲清这一份。",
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
