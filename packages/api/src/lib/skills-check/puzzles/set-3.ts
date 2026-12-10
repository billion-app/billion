import type { Puzzle, Text } from "../bank";

const t = (en: string, es: string, zh: string): Text => ({ en, es, zh });

export const SET_3: readonly Puzzle[] = [
  {
    id: "pz-b-bakery-oven",
    given: t(
      "The bakery’s only oven broke early Monday morning.",
      "El único horno de la panadería se rompió temprano el lunes.",
      "面包店唯一的烤箱周一一早坏了。",
    ),
    conclusion: t(
      "The bakery had no fresh bread to sell on Monday.",
      "La panadería no tuvo pan fresco para vender el lunes.",
      "面包店周一没有新鲜面包可卖。",
    ),
    options: [
      {
        id: "age",
        text: t(
          "The oven was ten years old.",
          "El horno tenía diez años.",
          "这台烤箱已经用了十年。",
        ),
        feedback: t(
          "This says why the oven may have broken, not what happened to the bread.",
          "Esto explica por qué pudo romperse el horno, no qué pasó con el pan.",
          "这只说明烤箱为什么可能坏，没说面包怎么样了。",
        ),
      },
      {
        id: "bake",
        text: t(
          "Without its oven, the bakery could not bake any bread that day.",
          "Sin su horno, la panadería no pudo hornear pan ese día.",
          "没有烤箱，面包店那天一个面包也烤不了。",
        ),
        feedback: t(
          "This is the middle link: no oven, so no baking, so no fresh bread.",
          "Este es el eslabón del medio: sin horno no se hornea, y sin hornear no hay pan fresco.",
          "这是中间那一环：没有烤箱就烤不了，烤不了就没有新鲜面包。",
        ),
      },
      {
        id: "coffee",
        text: t(
          "The bakery also sells coffee.",
          "La panadería también vende café.",
          "面包店也卖咖啡。",
        ),
        feedback: t(
          "Coffee is a different product, so it says nothing about the bread.",
          "El café es otro producto, así que no dice nada sobre el pan.",
          "咖啡是另一种商品，跟面包无关。",
        ),
      },
      {
        id: "repair",
        text: t(
          "The owner called the repair shop on Monday.",
          "El dueño llamó al taller de reparaciones el lunes.",
          "老板周一给维修店打了电话。",
        ),
        feedback: t(
          "Calling for a repair doesn’t show the bakery could not bake any bread that day.",
          "Llamar para una reparación no muestra que la panadería no pudiera hornear pan ese día.",
          "打电话叫人修，说明不了面包店那天一个面包也烤不了。",
        ),
      },
    ],
    answerId: "bake",
    why: t(
      "A broken oven leads to no bread only if the bakery had no other way to bake.",
      "Un horno roto lleva a no tener pan solo si la panadería no tenía otra forma de hornear.",
      "只有面包店没有别的办法烤面包，烤箱坏了才会导致没面包。",
    ),
  },
  {
    id: "pz-b-pool-lifeguard",
    given: t(
      "After the pool added a second lifeguard in June, fewer swimmers got hurt.",
      "Después de que la piscina sumó un segundo salvavidas en junio, se lastimaron menos nadadores.",
      "游泳池六月加了第二名救生员之后，受伤的人少了。",
    ),
    conclusion: t(
      "The second lifeguard is why fewer swimmers got hurt.",
      "El segundo salvavidas es la razón de que se lastimaran menos nadadores.",
      "受伤的人变少，是因为多了第二名救生员。",
    ),
    options: [
      {
        id: "trained",
        text: t(
          "The new lifeguard finished training last year.",
          "El nuevo salvavidas terminó su capacitación el año pasado.",
          "新救生员去年完成了培训。",
        ),
        feedback: t(
          "This is about the lifeguard’s past, but something else could still explain the drop.",
          "Habla del pasado del salvavidas, pero otra cosa aún podría explicar la baja.",
          "这讲的是救生员的经历，但受伤减少仍可能另有原因。",
        ),
      },
      {
        id: "deep",
        text: t(
          "Most injuries at the pool happen in the deep end.",
          "La mayoría de las lesiones en la piscina ocurre en la parte honda.",
          "泳池里的受伤大多发生在深水区。",
        ),
        feedback: t(
          "This says where people get hurt, not why it happened less after June.",
          "Dice dónde se lastima la gente, no por qué pasó menos después de junio.",
          "这只说在哪里受伤，没说为什么六月后变少了。",
        ),
      },
      {
        id: "same",
        text: t(
          "Apart from the new lifeguard, nothing about the pool or its swimmers changed in June.",
          "Aparte del nuevo salvavidas, nada de la piscina ni de sus nadadores cambió en junio.",
          "除了新来的救生员，六月泳池和来游泳的人都没有别的变化。",
        ),
        feedback: t(
          "If nothing else changed, the new lifeguard is left as the reason.",
          "Si nada más cambió, el nuevo salvavidas queda como la razón.",
          "如果别的都没变，原因就只剩新救生员。",
        ),
      },
      {
        id: "pay",
        text: t(
          "Lifeguards at this pool are paid more than at other pools.",
          "Los salvavidas de esta piscina ganan más que en otras piscinas.",
          "这个泳池的救生员比别处的工资高。",
        ),
        feedback: t(
          "Pay doesn’t show that the second lifeguard, and not something else, made swimmers safer.",
          "El sueldo no muestra que el segundo salvavidas, y no otra cosa, hiciera más seguros a los nadadores.",
          "工资高低，说明不了是第二位救生员而不是别的原因让游泳的人更安全。",
        ),
      },
    ],
    answerId: "same",
    why: t(
      "A drop after a change points to that change only if nothing else changed too.",
      "Una baja después de un cambio apunta a ese cambio solo si nada más cambió.",
      "只有别的都没变，变化之后的减少才能归功于这个变化。",
    ),
  },
  {
    id: "pz-b-chess-dues",
    given: t(
      "Every member of the chess club pays $5 a month.",
      "Cada miembro del club de ajedrez paga $5 al mes.",
      "象棋俱乐部的每个成员每月交5美元。",
    ),
    conclusion: t(
      "Lena pays $5 a month.",
      "Lena paga $5 al mes.",
      "莉娜每月交5美元。",
    ),
    options: [
      {
        id: "member",
        text: t(
          "Lena is a member of the chess club.",
          "Lena es miembro del club de ajedrez.",
          "莉娜是象棋俱乐部的成员。",
        ),
        feedback: t(
          "This puts Lena under the rule, so the rule applies to her.",
          "Esto pone a Lena dentro de la regla, así que la regla vale para ella.",
          "这说明规定管得到莉娜，所以规定适用于她。",
        ),
      },
      {
        id: "plays",
        text: t(
          "Lena plays chess every day after school.",
          "Lena juega ajedrez todos los días después de clases.",
          "莉娜每天放学后都下象棋。",
        ),
        feedback: t(
          "Playing chess is not the same as being in the club, and the rule is only for members.",
          "Jugar ajedrez no es lo mismo que estar en el club, y la regla es solo para miembros.",
          "下象棋不等于是俱乐部成员，而规定只管成员。",
        ),
      },
      {
        id: "fridays",
        text: t(
          "The chess club meets on Fridays.",
          "El club de ajedrez se reúne los viernes.",
          "象棋俱乐部每周五聚会。",
        ),
        feedback: t(
          "This is about the club’s schedule and says nothing about Lena.",
          "Habla del horario del club y no dice nada sobre Lena.",
          "这讲的是俱乐部的时间，跟莉娜无关。",
        ),
      },
      {
        id: "brother",
        text: t(
          "Lena’s brother is in the chess club.",
          "El hermano de Lena está en el club de ajedrez.",
          "莉娜的哥哥在国际象棋社。",
        ),
        feedback: t(
          "A brother’s membership doesn’t make Lena pay the dues.",
          "Que su hermano sea socio no hace que Lena pague la cuota.",
          "哥哥是社员，并不意味着莉娜要交会费。",
        ),
      },
    ],
    answerId: "member",
    why: t(
      "A rule for members tells you about Lena only if she is a member.",
      "Una regla para miembros dice algo de Lena solo si ella es miembro.",
      "只有莉娜是成员，管成员的规定才说得到她。",
    ),
  },
  {
    id: "pz-b-running-group",
    given: t(
      "The running club’s Saturday group has grown by about five people every month this year.",
      "El grupo de los sábados del club de corredores ha crecido unas cinco personas cada mes este año.",
      "今年跑步俱乐部的周六小组每个月都多出大约五个人。",
    ),
    conclusion: t(
      "The Saturday group will be bigger next month than it is now.",
      "El grupo de los sábados será más grande el mes que viene que ahora.",
      "下个月周六小组的人会比现在多。",
    ),
    options: [
      {
        id: "miles",
        text: t(
          "The group runs five miles each Saturday.",
          "El grupo corre ocho kilómetros cada sábado.",
          "这个小组每周六跑八公里。",
        ),
        feedback: t(
          "This is how far they run, not whether more people will come.",
          "Es cuánto corren, no si vendrá más gente.",
          "这是跑多远，不是会不会有更多人来。",
        ),
      },
      {
        id: "keep",
        text: t(
          "The group will keep growing next month the way it has all year.",
          "El grupo seguirá creciendo el mes que viene como lo ha hecho todo el año.",
          "下个月小组会像今年一样继续壮大。",
        ),
        feedback: t(
          "This says the past pattern will hold, which turns the trend into a prediction.",
          "Dice que el patrón seguirá, y eso convierte la tendencia en una predicción.",
          "这说明过去的势头会延续，趋势才能变成预测。",
        ),
      },
      {
        id: "health",
        text: t(
          "Running is good for your health.",
          "Correr es bueno para la salud.",
          "跑步对身体有好处。",
        ),
        feedback: t(
          "This is true in general, but it doesn’t say the group will keep growing.",
          "Es cierto en general, pero no dice que el grupo seguirá creciendo.",
          "这话一般来说没错，但没说小组会继续壮大。",
        ),
      },
      {
        id: "thirty",
        text: t(
          "The group had thirty people at the start of the year.",
          "El grupo tenía treinta personas al empezar el año.",
          "年初时这个小组有三十个人。",
        ),
        feedback: t(
          "Where the group started doesn’t tell us that the growth will continue next month.",
          "De cuántos empezó el grupo no dice que el crecimiento vaya a seguir el mes que viene.",
          "年初有多少人，说明不了下个月还会继续增长。",
        ),
      },
    ],
    answerId: "keep",
    why: t(
      "Past growth predicts next month only if the pattern keeps going.",
      "El crecimiento pasado predice el mes que viene solo si el patrón continúa.",
      "只有势头延续，过去的增长才能预测下个月。",
    ),
  },
  {
    id: "pz-b-team-van",
    given: t(
      "Of the school’s two vans, only the red one seats all eleven players on the team.",
      "De las dos camionetas de la escuela, solo la roja tiene asiento para los once jugadores del equipo.",
      "学校的两辆面包车里，只有红色那辆坐得下全队十一名队员。",
    ),
    conclusion: t(
      "The red van is the best choice for the team’s trip.",
      "La camioneta roja es la mejor opción para el viaje del equipo.",
      "红色面包车是球队这次出行的最佳选择。",
    ),
    options: [
      {
        id: "fits",
        text: t(
          "For this trip, the best van is the one that fits the whole team.",
          "Para este viaje, la mejor camioneta es la que lleva a todo el equipo.",
          "这次出行，能装下全队的车就是最好的车。",
        ),
        feedback: t(
          "This names what “best” means here, and only the red van meets it.",
          "Esto dice qué significa “mejor” aquí, y solo la roja lo cumple.",
          "这说明了这里“最好”的标准，而只有红色那辆符合。",
        ),
      },
      {
        id: "gas",
        text: t(
          "The blue van uses less gas.",
          "La camioneta azul gasta menos gasolina.",
          "蓝色面包车更省油。",
        ),
        feedback: t(
          "This is a point for the blue van, so it pulls the other way.",
          "Esto es un punto a favor de la azul, así que tira para el otro lado.",
          "这是蓝色那辆的优点，反而往另一边拉。",
        ),
      },
      {
        id: "washed",
        text: t(
          "The red van was washed last week.",
          "La camioneta roja se lavó la semana pasada.",
          "红色面包车上周洗过。",
        ),
        feedback: t(
          "A clean van is nice, but this doesn’t say what makes a van the best.",
          "Una camioneta limpia está bien, pero no dice qué hace mejor a una camioneta.",
          "车干净是好事，但没说什么样的车才算最好。",
        ),
      },
      {
        id: "newer",
        text: t(
          "The blue van is newer than the red one.",
          "La camioneta azul es más nueva que la roja.",
          "蓝色的车比红色的新。",
        ),
        feedback: t(
          "Which van is newer doesn’t show which one fits the trip.",
          "Cuál camioneta es más nueva no muestra cuál sirve para el viaje.",
          "哪辆车更新，说明不了哪辆适合这次出行。",
        ),
      },
    ],
    answerId: "fits",
    why: t(
      "Calling one option the best needs a rule for “best.” Here the rule is fitting the whole team.",
      "Decir que una opción es la mejor necesita una regla para “mejor”. Aquí la regla es llevar a todo el equipo.",
      "说哪个最好，先要有“最好”的标准。这里的标准是装得下全队。",
    ),
  },
  {
    id: "pz-b-tomato-hose",
    given: t(
      "The tomato plants wilted in the same week the garden hose broke.",
      "Las plantas de tomate se marchitaron la misma semana en que se rompió la manguera del jardín.",
      "菜园水管坏掉的那一周，番茄苗蔫了。",
    ),
    conclusion: t(
      "The plants wilted because the broken hose left them without water.",
      "Las plantas se marchitaron porque la manguera rota las dejó sin agua.",
      "番茄苗蔫了，是因为水管坏了浇不上水。",
    ),
    options: [
      {
        id: "old",
        text: t(
          "The hose was five years old.",
          "La manguera tenía cinco años.",
          "这根水管用了五年。",
        ),
        feedback: t(
          "This may explain why the hose broke, but not why the plants wilted.",
          "Puede explicar por qué se rompió la manguera, pero no por qué se marchitaron las plantas.",
          "这能解释水管为什么坏，却解释不了番茄苗为什么蔫。",
        ),
      },
      {
        id: "hand",
        text: t(
          "Someone watered the plants by hand all that week.",
          "Alguien regó las plantas a mano toda esa semana.",
          "那一周有人一直用手浇水。",
        ),
        feedback: t(
          "This says the plants did get water, which works against the conclusion.",
          "Dice que las plantas sí recibieron agua, lo que va en contra de la conclusión.",
          "这说明番茄苗其实浇到了水，跟结论正好相反。",
        ),
      },
      {
        id: "other",
        text: t(
          "Nothing else harmed the plants that week, like bugs or a heat wave.",
          "Nada más dañó las plantas esa semana, como bichos o una ola de calor.",
          "那一周没有别的东西伤到番茄苗，比如虫子或热浪。",
        ),
        feedback: t(
          "This rules out other causes, so the missing water is left as the reason.",
          "Descarta otras causas, así que la falta de agua queda como la razón.",
          "这排除了别的原因，缺水就成了唯一的解释。",
        ),
      },
      {
        id: "planted",
        text: t(
          "The tomato plants were planted in May.",
          "Las plantas de tomate se sembraron en mayo.",
          "番茄是五月种下的。",
        ),
        feedback: t(
          "When they were planted doesn’t rule out other causes of the wilting that week.",
          "Cuándo se sembraron no descarta otras causas de que se marchitaran esa semana.",
          "什么时候种的，排除不了那周枯萎的其他原因。",
        ),
      },
    ],
    answerId: "other",
    why: t(
      "Two things in the same week don’t prove one caused the other. Ruling out other causes does.",
      "Dos cosas en la misma semana no prueban que una causó la otra. Descartar otras causas sí.",
      "同一周发生两件事，不能证明是一件导致另一件。排除别的原因才行。",
    ),
  },
  {
    id: "pz-b-bus-pass",
    given: t(
      "A monthly bus pass costs $40, and a single ride costs $2.",
      "Un pase mensual de autobús cuesta $40, y un solo viaje cuesta $2.",
      "公交月票40美元，单程票2美元。",
    ),
    conclusion: t(
      "Sam saves money by buying the monthly pass.",
      "Sam ahorra dinero si compra el pase mensual.",
      "萨姆买月票能省钱。",
    ),
    options: [
      {
        id: "often",
        text: t(
          "The bus comes every ten minutes.",
          "El autobús pasa cada diez minutos.",
          "公交车每十分钟一班。",
        ),
        feedback: t(
          "This is about how often the bus runs, not how often Sam rides it.",
          "Habla de cada cuánto pasa el autobús, no de cuánto lo usa Sam.",
          "这说的是车多久一班，不是萨姆坐几次。",
        ),
      },
      {
        id: "rides",
        text: t(
          "Sam takes more than 20 rides a month.",
          "Sam hace más de 20 viajes al mes.",
          "萨姆每月坐车超过20次。",
        ),
        feedback: t(
          "More than 20 rides at $2 costs more than $40, so the pass is cheaper.",
          "Más de 20 viajes a $2 cuestan más de $40, así que el pase sale más barato.",
          "每次2美元、超过20次就超过40美元，所以月票更便宜。",
        ),
      },
      {
        id: "few",
        text: t(
          "Sam takes the bus only a few times a month.",
          "Sam toma el autobús solo unas pocas veces al mes.",
          "萨姆每月只坐几次公交。",
        ),
        feedback: t(
          "A few rides cost less than $40, so this points away from the pass.",
          "Unos pocos viajes cuestan menos de $40, así que esto apunta contra el pase.",
          "坐几次花不到40美元，这反而说明不该买月票。",
        ),
      },
      {
        id: "library",
        text: t(
          "The bus pass can be bought at the library.",
          "El pase de autobús se puede comprar en la biblioteca.",
          "公交月票可以在图书馆买。",
        ),
        feedback: t(
          "Where the pass is sold doesn’t tell us how many rides Sam takes.",
          "Dónde se vende el pase no dice cuántos viajes hace Sam.",
          "月票在哪儿卖，说明不了山姆每月坐几次车。",
        ),
      },
    ],
    answerId: "rides",
    why: t(
      "The $40 pays off only if Sam would spend more than $40 on single rides.",
      "Los $40 valen la pena solo si Sam gastaría más de $40 en viajes sueltos.",
      "只有萨姆单程票会花超过40美元，月票才划算。",
    ),
  },
  {
    id: "pz-b-bakery-close",
    given: t(
      "The new bakery is a ten-minute walk from Ana’s house.",
      "La nueva panadería está a diez minutos a pie de la casa de Ana.",
      "新开的面包店离安娜家步行十分钟。",
    ),
    conclusion: t(
      "The new bakery is close to Ana’s house.",
      "La nueva panadería está cerca de la casa de Ana.",
      "新开的面包店离安娜家很近。",
    ),
    options: [
      {
        id: "counts",
        text: t(
          "Any place within a fifteen-minute walk counts as close.",
          "Cualquier lugar a menos de quince minutos a pie cuenta como cerca.",
          "步行十五分钟以内的地方都算近。",
        ),
        feedback: t(
          "This says what “close” means, and ten minutes fits it.",
          "Esto dice qué significa “cerca”, y diez minutos entra ahí.",
          "这说明了什么叫“近”，十分钟正好算。",
        ),
      },
      {
        id: "sunday",
        text: t(
          "Ana walks to the bakery every Sunday.",
          "Ana camina a la panadería todos los domingos.",
          "安娜每周日都走路去面包店。",
        ),
        feedback: t(
          "People walk to far places too, so this doesn’t say what counts as close.",
          "La gente también camina a lugares lejos, así que esto no dice qué cuenta como cerca.",
          "远的地方人也会走着去，所以这没说明什么算近。",
        ),
      },
      {
        id: "opened",
        text: t(
          "The bakery opened last month.",
          "La panadería abrió el mes pasado.",
          "面包店上个月开张。",
        ),
        feedback: t(
          "When it opened has nothing to do with how far away it is.",
          "Cuándo abrió no tiene que ver con qué tan lejos está.",
          "什么时候开张跟离得远不远无关。",
        ),
      },
      {
        id: "best",
        text: t(
          "The new bakery has the best bread in town.",
          "La nueva panadería tiene el mejor pan del pueblo.",
          "新面包店的面包是镇上最好的。",
        ),
        feedback: t(
          "How good the bread is doesn’t say whether a ten-minute walk counts as close.",
          "Lo bueno que sea el pan no dice si diez minutos caminando cuentan como cerca.",
          "面包好不好，说明不了走十分钟算不算近。",
        ),
      },
    ],
    answerId: "counts",
    why: t(
      "Ten minutes is “close” only once you say where close ends.",
      "Diez minutos es “cerca” solo cuando dices hasta dónde llega lo cerca.",
      "只有先说清多远以内算近，十分钟才能叫近。",
    ),
  },
];
