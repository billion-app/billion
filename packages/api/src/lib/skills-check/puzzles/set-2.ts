import type { Puzzle, Text } from "../bank";

const t = (en: string, es: string, zh: string): Text => ({ en, es, zh });

export const SET_2: readonly Puzzle[] = [
  {
    id: "pz-a-early-swim",
    given: t(
      "The town pool opens at 6 am on school days.",
      "La piscina del pueblo abre a las 6 am los días de escuela.",
      "镇上的游泳池上学日早上6点开门。",
    ),
    conclusion: t(
      "Lena can swim before school.",
      "Lena puede nadar antes de la escuela.",
      "莉娜可以在上学前去游泳。",
    ),
    options: [
      {
        id: "strong",
        text: t(
          "Lena is a strong swimmer.",
          "Lena nada muy bien.",
          "莉娜游得很好。",
        ),
        feedback: t(
          "This is about her skill, but it doesn’t say she can get to the pool that early.",
          "Esto habla de cómo nada, pero no dice que pueda llegar a la piscina tan temprano.",
          "这说的是她的水平，但没说她能那么早到泳池。",
        ),
      },
      {
        id: "time",
        text: t(
          "Lena can be at the pool by 6 am and still get to school on time.",
          "Lena puede estar en la piscina a las 6 am y aun así llegar a tiempo a la escuela.",
          "莉娜能6点到泳池，而且还能按时到学校。",
        ),
        feedback: t(
          "Yes. An early pool helps Lena only if she can get there and still make it to school.",
          "Sí. Que la piscina abra temprano le sirve a Lena solo si puede llegar y aun así ir a la escuela.",
          "对。泳池开得早，只有她能赶到、又不耽误上学，才对她有用。",
        ),
      },
      {
        id: "heated",
        text: t(
          "The pool water is heated.",
          "El agua de la piscina es climatizada.",
          "泳池的水是加热的。",
        ),
        feedback: t(
          "Warm water is nice, but it doesn’t tell us Lena can be there before school.",
          "El agua tibia es agradable, pero no nos dice que Lena pueda ir antes de la escuela.",
          "水温舒服是好事，但没说明莉娜上学前能去。",
        ),
      },
      {
        id: "friends",
        text: t(
          "Lena’s friends swim at the pool on weekends.",
          "Las amigas de Lena nadan en la piscina los fines de semana.",
          "莉娜的朋友周末会去泳池游泳。",
        ),
        feedback: t(
          "Her friends’ weekends don’t say whether Lena can be at the pool by 6 on a school day.",
          "Los fines de semana de sus amigas no dicen si Lena puede estar en la piscina a las 6 un día de clases.",
          "朋友们周末的安排，说明不了莉娜上学日能不能6点到泳池。",
        ),
      },
    ],
    answerId: "time",
    why: t(
      "A pool that opens early helps only someone who can get there early and still be on time for school.",
      "Una piscina que abre temprano solo le sirve a quien puede llegar temprano y aun así llegar a tiempo a la escuela.",
      "泳池开得早，只对能早早赶到、又不耽误上学的人有用。",
    ),
  },
  {
    id: "pz-a-early-bakery",
    given: t(
      "Since the bakery started opening at 6 am, it sells twice as much bread.",
      "Desde que la panadería empezó a abrir a las 6 am, vende el doble de pan.",
      "自从面包店改成早上6点开门，面包卖出了两倍。",
    ),
    conclusion: t(
      "Opening early is why the bakery sells more bread.",
      "Abrir temprano es la razón por la que la panadería vende más pan.",
      "面包店卖得多，是因为开门早。",
    ),
    options: [
      {
        id: "nothing-else",
        text: t(
          "Nothing else at the bakery changed when it started opening early.",
          "Nada más cambió en la panadería cuando empezó a abrir temprano.",
          "面包店改早开门的时候，别的都没变。",
        ),
        feedback: t(
          "Yes. If nothing else changed, the early hours are left as the reason.",
          "Sí. Si nada más cambió, el horario temprano queda como la razón.",
          "对。别的都没变，原因就只剩开门早了。",
        ),
      },
      {
        id: "fresh",
        text: t(
          "The bakery makes its bread fresh every morning.",
          "La panadería hace su pan fresco cada mañana.",
          "面包店每天早上现烤面包。",
        ),
        feedback: t(
          "This is about the bread, but it doesn’t rule out some other change behind the sales.",
          "Esto habla del pan, pero no descarta otro cambio detrás de las ventas.",
          "这说的是面包本身，但没排除销量背后有别的变化。",
        ),
      },
      {
        id: "others",
        text: t(
          "Many bakeries open early.",
          "Muchas panaderías abren temprano.",
          "很多面包店都开得早。",
        ),
        feedback: t(
          "Other bakeries’ hours don’t tell us what caused this bakery’s sales to grow.",
          "El horario de otras panaderías no nos dice qué hizo crecer las ventas de esta.",
          "别家的营业时间，说明不了这家销量增长的原因。",
        ),
      },
      {
        id: "popular",
        text: t(
          "The bakery’s bread is popular with tourists.",
          "El pan de la panadería gusta mucho a los turistas.",
          "面包店的面包很受游客欢迎。",
        ),
        feedback: t(
          "How popular the bread is doesn’t show that opening early, and not something else, caused the jump.",
          "Lo popular que sea el pan no muestra que abrir temprano, y no otra cosa, causó el aumento.",
          "面包多受欢迎，说明不了销量猛增是因为早开门，而不是别的原因。",
        ),
      },
    ],
    answerId: "nothing-else",
    why: t(
      "Sales could have grown for another reason, like a new road or a new recipe. Only this step leaves the early hours as the cause.",
      "Las ventas pudieron crecer por otra razón, como una calle nueva o una receta nueva. Solo este paso deja el horario temprano como la causa.",
      "销量也可能因为别的原因上涨，比如修了新路、换了新配方。只有这一步让开门早成为唯一原因。",
    ),
  },
  {
    id: "pz-a-line-four",
    given: t(
      "Each bus on Line 4 carries fewer riders than last year.",
      "Cada autobús de la línea 4 lleva menos pasajeros que el año pasado.",
      "4路车每辆车载的乘客都比去年少。",
    ),
    conclusion: t(
      "Fewer people ride Line 4 than last year.",
      "Menos personas viajan en la línea 4 que el año pasado.",
      "坐4路车的人比去年少了。",
    ),
    options: [
      {
        id: "new-buses",
        text: t(
          "Line 4 got new buses this year.",
          "La línea 4 recibió autobuses nuevos este año.",
          "4路车今年换了新车。",
        ),
        feedback: t(
          "New buses don’t tell us how many buses run, so the total could still be the same or higher.",
          "Que los autobuses sean nuevos no dice cuántos circulan, así que el total podría ser igual o mayor.",
          "换了新车不代表车的数量，总人数仍可能持平或更多。",
        ),
      },
      {
        id: "more-buses",
        text: t(
          "Line 4 added more buses this year.",
          "La línea 4 sumó más autobuses este año.",
          "4路车今年加了更多车。",
        ),
        feedback: t(
          "More buses could carry as many people in total, even with fewer on each one.",
          "Más autobuses podrían llevar a la misma cantidad de gente en total, aunque cada uno lleve menos.",
          "车多了，即使每辆人少，总人数也可能不变。",
        ),
      },
      {
        id: "same-count",
        text: t(
          "Line 4 runs the same number of buses as last year.",
          "La línea 4 tiene la misma cantidad de autobuses que el año pasado.",
          "4路车的车辆数和去年一样。",
        ),
        feedback: t(
          "Yes. With the same number of buses, fewer riders on each means fewer riders in total.",
          "Sí. Con la misma cantidad de autobuses, menos pasajeros en cada uno significa menos en total.",
          "对。车辆数一样，每辆人少，总人数就少。",
        ),
      },
      {
        id: "frequent",
        text: t(
          "Line 4 buses run every fifteen minutes.",
          "Los autobuses de la Línea 4 pasan cada quince minutos.",
          "4路公交每十五分钟一班。",
        ),
        feedback: t(
          "How often the buses run doesn’t tell us how many buses there are compared with last year.",
          "Cada cuánto pasan no dice cuántos autobuses hay comparado con el año pasado.",
          "发车多频繁，说明不了车的数量和去年比有没有变。",
        ),
      },
    ],
    answerId: "same-count",
    why: t(
      "Fewer riders per bus means fewer riders in total only if the number of buses didn’t grow.",
      "Menos pasajeros por autobús significa menos en total solo si no aumentó la cantidad de autobuses.",
      "只有车辆数没有增加，每辆车人少才意味着总人数少。",
    ),
  },
  {
    id: "pz-a-practice-snack",
    given: t(
      "The coach gives a snack to every player who comes to practice.",
      "El entrenador le da una merienda a cada jugador que va a la práctica.",
      "教练给每个来训练的队员发零食。",
    ),
    conclusion: t(
      "Every player on the team got a snack on Monday.",
      "Todos los jugadores del equipo recibieron merienda el lunes.",
      "周一队里每个队员都拿到了零食。",
    ),
    options: [
      {
        id: "some-came",
        text: t(
          "Some of the players came to practice on Monday, as they do most weeks.",
          "Algunos jugadores fueron a la práctica el lunes, como casi todas las semanas.",
          "周一有些队员来训练了，大多数星期都是这样。",
        ),
        feedback: t(
          "Some players coming means some got a snack, not every player.",
          "Que algunos fueran significa que algunos recibieron merienda, no todos.",
          "有些人来了，只说明有些人拿到零食，不是每个人。",
        ),
      },
      {
        id: "all-came",
        text: t(
          "Every player on the team came to practice on Monday.",
          "Todos los jugadores del equipo fueron a la práctica el lunes.",
          "周一队里每个队员都来训练了。",
        ),
        feedback: t(
          "Yes. If every player came, the coach’s rule gives every player a snack.",
          "Sí. Si todos fueron, la regla del entrenador les da merienda a todos.",
          "对。每个人都来了，按教练的规矩每个人都有零食。",
        ),
      },
      {
        id: "apples",
        text: t(
          "The snacks on Monday were apples.",
          "La merienda del lunes fueron manzanas.",
          "周一的零食是苹果。",
        ),
        feedback: t(
          "This says what the snack was, not who came to get one.",
          "Esto dice qué fue la merienda, no quién fue a recibirla.",
          "这说的是零食是什么，不是谁来领了。",
        ),
      },
      {
        id: "buys",
        text: t(
          "The coach buys the snacks on Sunday night.",
          "El entrenador compra las meriendas el domingo por la noche.",
          "教练周日晚上买点心。",
        ),
        feedback: t(
          "When the snacks are bought doesn’t tell us who came to practice to get one.",
          "Cuándo se compran las meriendas no dice quién fue al entrenamiento a recibir una.",
          "点心什么时候买，说明不了谁来了训练、拿到了点心。",
        ),
      },
    ],
    answerId: "all-came",
    why: t(
      "The snack goes to players who come. It reaches every player only if every player came.",
      "La merienda es para los que van. Llega a todos solo si todos fueron.",
      "零食只发给来训练的人。只有每个人都来了，才是人人都有。",
    ),
  },
  {
    id: "pz-a-rainy-picnic",
    given: t(
      "The class picnic moves to the gym whenever it rains.",
      "El pícnic de la clase se pasa al gimnasio siempre que llueve.",
      "只要下雨，班级野餐就改到体育馆。",
    ),
    conclusion: t(
      "Friday’s class picnic will be in the gym.",
      "El pícnic de la clase del viernes será en el gimnasio.",
      "周五的班级野餐会在体育馆办。",
    ),
    options: [
      {
        id: "rain-friday",
        text: t(
          "It will rain on Friday.",
          "Va a llover el viernes.",
          "周五会下雨。",
        ),
        feedback: t(
          "Yes. Rain is what moves the picnic, so rain on Friday puts it in the gym.",
          "Sí. La lluvia es lo que cambia el pícnic de lugar, así que si llueve el viernes será en el gimnasio.",
          "对。下雨才会改地方，周五下雨，野餐就在体育馆。",
        ),
      },
      {
        id: "big-gym",
        text: t(
          "The gym is big enough for the whole class.",
          "El gimnasio es lo bastante grande para toda la clase.",
          "体育馆装得下全班。",
        ),
        feedback: t(
          "The gym could hold the picnic, but the picnic moves there only when it rains.",
          "El gimnasio podría servir, pero el pícnic se pasa allí solo cuando llueve.",
          "体育馆能办野餐，但只有下雨才会搬过去。",
        ),
      },
      {
        id: "last-year",
        text: t(
          "It rained at last year’s class picnic.",
          "Llovió en el pícnic de la clase del año pasado.",
          "去年班级野餐那天下雨了。",
        ),
        feedback: t(
          "Last year’s weather doesn’t tell us whether it will rain this Friday.",
          "El clima del año pasado no nos dice si lloverá este viernes.",
          "去年的天气说明不了这个周五会不会下雨。",
        ),
      },
      {
        id: "across",
        text: t(
          "The gym is right across from the picnic field.",
          "El gimnasio está justo enfrente del campo del picnic.",
          "体育馆就在野餐场地对面。",
        ),
        feedback: t(
          "Where the gym is doesn’t tell us whether it will rain on Friday.",
          "Dónde está el gimnasio no dice si lloverá el viernes.",
          "体育馆在哪儿，说明不了周五会不会下雨。",
        ),
      },
    ],
    answerId: "rain-friday",
    why: t(
      "The rule moves the picnic only when it rains. So we need to know it will rain on Friday.",
      "La regla cambia el pícnic de lugar solo cuando llueve. Por eso hace falta saber que lloverá el viernes.",
      "按规矩，只有下雨野餐才搬地方。所以得知道周五会下雨。",
    ),
  },
  {
    id: "pz-a-muffins",
    given: t(
      "Ana’s bakery sells 200 muffins a day.",
      "La panadería de Ana vende 200 muffins al día.",
      "安娜的面包店每天卖200个松饼。",
    ),
    conclusion: t(
      "Ana’s bakery sells more muffins than Ben’s bakery.",
      "La panadería de Ana vende más muffins que la de Ben.",
      "安娜的店比本的店卖的松饼多。",
    ),
    options: [
      {
        id: "older",
        text: t(
          "Ben’s bakery has been open for more years than Ana’s.",
          "La panadería de Ben lleva más años abierta que la de Ana.",
          "本的面包店开得比安娜的店早好几年。",
        ),
        feedback: t(
          "How long a shop has been open doesn’t tell us how many muffins it sells.",
          "Cuánto tiempo lleva abierta una tienda no nos dice cuántos muffins vende.",
          "开了多少年，说明不了每天卖多少松饼。",
        ),
      },
      {
        id: "price",
        text: t(
          "Ana’s muffins cost $3 each.",
          "Los muffins de Ana cuestan $3 cada uno.",
          "安娜的松饼每个3美元。",
        ),
        feedback: t(
          "The price is about Ana’s muffins, but it says nothing about Ben’s sales.",
          "El precio habla de los muffins de Ana, pero no dice nada de las ventas de Ben.",
          "价格说的是安娜的松饼，对本卖多少只字未提。",
        ),
      },
      {
        id: "ben-fewer",
        text: t(
          "Ben’s bakery sells fewer than 200 muffins a day.",
          "La panadería de Ben vende menos de 200 muffins al día.",
          "本的店每天卖不到200个松饼。",
        ),
        feedback: t(
          "Yes. Now we have Ben’s number to compare, and it’s lower.",
          "Sí. Ahora tenemos el número de Ben para comparar, y es menor.",
          "对。有了本的数字来比，而且更少。",
        ),
      },
      {
        id: "street",
        text: t(
          "Ben’s bakery is on a busier street than Ana’s.",
          "La panadería de Ben está en una calle más concurrida que la de Ana.",
          "本的面包店比安娜的开在更热闹的街上。",
        ),
        feedback: t(
          "A busier street might help Ben, but it doesn’t tell us how many muffins he sells.",
          "Una calle más concurrida podría ayudar a Ben, pero no dice cuántos muffins vende.",
          "街热闹也许对本有利，但说明不了他每天卖多少松饼。",
        ),
      },
    ],
    answerId: "ben-fewer",
    why: t(
      "One number can’t show “more than.” We need Ben’s number too.",
      "Un solo número no puede mostrar “más que”. También hace falta el número de Ben.",
      "光有一个数字比不出“更多”，还得知道本的数字。",
    ),
  },
  {
    id: "pz-a-pool-season",
    given: t(
      "Most people asked at the town pool said the pool season should be longer.",
      "La mayoría de las personas consultadas en la piscina del pueblo dijo que la temporada de piscina debería ser más larga.",
      "在镇游泳池被问到的人，大多说泳池开放季应该更长。",
    ),
    conclusion: t(
      "Most people in town want a longer pool season.",
      "La mayoría de la gente del pueblo quiere una temporada de piscina más larga.",
      "镇上大多数人希望泳池开放季更长。",
    ),
    options: [
      {
        id: "hundred",
        text: t(
          "One hundred people were asked.",
          "Se consultó a cien personas.",
          "一共问了一百个人。",
        ),
        feedback: t(
          "A hundred is a fair number, but they were all at the pool, so they may not speak for everyone.",
          "Cien es bastante, pero todos estaban en la piscina, así que quizá no hablen por todos.",
          "一百人不算少，但他们都在泳池，未必能代表所有人。",
        ),
      },
      {
        id: "same-views",
        text: t(
          "People at the pool feel about the pool season the same way as the rest of the town.",
          "La gente en la piscina opina sobre la temporada igual que el resto del pueblo.",
          "泳池里的人对开放季的看法，和镇上其他人一样。",
        ),
        feedback: t(
          "Yes. If pool-goers think like everyone else, their answers stand for the town.",
          "Sí. Si quienes van a la piscina piensan como los demás, sus respuestas representan al pueblo.",
          "对。去泳池的人想法和别人一样，他们的回答就能代表全镇。",
        ),
      },
      {
        id: "september",
        text: t(
          "The pool closes in early September.",
          "La piscina cierra a principios de septiembre.",
          "泳池九月初关门。",
        ),
        feedback: t(
          "This tells us when the season ends, not what the rest of the town thinks.",
          "Esto dice cuándo termina la temporada, no qué piensa el resto del pueblo.",
          "这说的是开放季何时结束，不是镇上其他人怎么想。",
        ),
      },
      {
        id: "weekly",
        text: t(
          "The people asked all swim at the pool every week.",
          "Todas las personas encuestadas nadan en la piscina cada semana.",
          "被问到的人每周都来泳池游泳。",
        ),
        feedback: t(
          "Regular swimmers are the people we can’t assume speak for the whole town.",
          "Los nadadores habituales son justo quienes no podemos suponer que hablen por todo el pueblo.",
          "常客恰恰是我们不能想当然地认为能代表全镇的人。",
        ),
      },
    ],
    answerId: "same-views",
    why: t(
      "People who go to the pool may like it more than others. Their answers speak for the town only if they think like everyone else.",
      "Quienes van a la piscina quizá la disfrutan más que otros. Sus respuestas hablan por el pueblo solo si piensan como los demás.",
      "常去泳池的人可能比别人更喜欢游泳。只有他们和大家想法一样，他们的回答才能代表全镇。",
    ),
  },
  {
    id: "pz-a-club-website",
    given: t(
      "A new website would let club members sign up for events in one minute instead of ten.",
      "Un sitio web nuevo permitiría a los miembros del club anotarse a eventos en un minuto en vez de diez.",
      "新网站能让俱乐部成员报名活动只用一分钟，而不是十分钟。",
    ),
    conclusion: t(
      "The club should pay for the new website.",
      "El club debería pagar el sitio web nuevo.",
      "俱乐部应该花钱做这个新网站。",
    ),
    options: [
      {
        id: "worth",
        text: t(
          "Saving members that time is worth what the website costs.",
          "Ahorrarles ese tiempo a los miembros vale lo que cuesta el sitio web.",
          "给成员省下这些时间，值得网站的花费。",
        ),
        feedback: t(
          "Yes. A faster sign-up leads to paying only if the time saved is worth the price.",
          "Sí. Anotarse más rápido lleva a pagar solo si el tiempo ahorrado vale el precio.",
          "对。只有省下的时间值这个价，报名更快才推出该花钱。",
        ),
      },
      {
        id: "phones",
        text: t(
          "Most club members have phones that can open websites.",
          "La mayoría de los miembros del club tiene un teléfono que puede abrir sitios web.",
          "大多数成员的手机都能上网。",
        ),
        feedback: t(
          "This says members could use the site, not that it’s worth paying for.",
          "Esto dice que los miembros podrían usar el sitio, no que valga la pena pagarlo.",
          "这说明成员能用网站，不说明值得花这笔钱。",
        ),
      },
      {
        id: "costs-more",
        text: t(
          "The website costs more than the paper forms the club uses now.",
          "El sitio web cuesta más que los formularios de papel que usa el club ahora.",
          "网站比俱乐部现在用的纸质表格贵。",
        ),
        feedback: t(
          "This names a cost, which is a reason to hold back, not a reason to pay.",
          "Esto menciona un costo, que es una razón para dudar, no para pagar.",
          "这说的是成本，是犹豫的理由，不是花钱的理由。",
        ),
      },
      {
        id: "others",
        text: t(
          "Other clubs in town have websites.",
          "Otros clubes del pueblo tienen sitio web.",
          "镇上别的社团也有网站。",
        ),
        feedback: t(
          "What other clubs have doesn’t show that this club’s website is worth what it costs.",
          "Lo que tengan otros clubes no muestra que el sitio de este club valga lo que cuesta.",
          "别的社团有什么，说明不了这个社团的网站值不值这笔钱。",
        ),
      },
    ],
    answerId: "worth",
    why: t(
      "Saving time is a fact. Paying for it follows only if that time is worth the cost.",
      "Ahorrar tiempo es un hecho. Pagar por eso tiene sentido solo si ese tiempo vale el costo.",
      "省时间是事实。只有这些时间值这个价，才推出该花钱。",
    ),
  },
];
