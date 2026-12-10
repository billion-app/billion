import type { Puzzle, Text } from "../bank";

const t = (en: string, es: string, zh: string): Text => ({ en, es, zh });

export const SET_4: readonly Puzzle[] = [
  {
    id: "pz-c-pool-survey",
    given: t(
      "Eight of the ten swimmers asked at the pool on Monday morning want it to open earlier.",
      "Ocho de los diez nadadores consultados en la piscina el lunes por la mañana quieren que abra más temprano.",
      "周一早上在泳池问了十个游泳的人，有八个希望泳池早点开门。",
    ),
    conclusion: t(
      "Most people who use the pool want it to open earlier.",
      "La mayoría de quienes usan la piscina quiere que abra más temprano.",
      "大多数用泳池的人都希望它早点开门。",
    ),
    options: [
      {
        id: "opens",
        text: t(
          "The pool now opens at 9 am.",
          "Ahora la piscina abre a las 9 am.",
          "泳池现在上午9点开门。",
        ),
        feedback: t(
          "This tells us the opening time, not whether the ten swimmers speak for everyone.",
          "Esto dice la hora de apertura, no si los diez nadadores hablan por todos.",
          "这只说了开门时间，没说这十个人能不能代表所有人。",
        ),
      },
      {
        id: "typical",
        text: t(
          "The swimmers asked on Monday morning are like the pool’s other users.",
          "Los nadadores consultados el lunes por la mañana se parecen a los demás usuarios de la piscina.",
          "周一早上被问到的人，和泳池的其他用户差不多。",
        ),
        feedback: t(
          "If the ten are like everyone else, what they want tells us what most users want.",
          "Si los diez se parecen a todos los demás, lo que quieren muestra lo que quiere la mayoría.",
          "如果这十个人和其他人差不多，他们的想法就能代表大多数人。",
        ),
      },
      {
        id: "early",
        text: t(
          "People who swim in the morning like to start their day early.",
          "A quienes nadan por la mañana les gusta empezar el día temprano.",
          "早上游泳的人喜欢早起。",
        ),
        feedback: t(
          "This suggests morning swimmers differ from the rest, so their answer may not speak for most users.",
          "Esto sugiere que quienes nadan de mañana son distintos, así que su respuesta quizá no hable por la mayoría.",
          "这说明早上游泳的人和别人不一样，他们的回答未必代表大多数人。",
        ),
      },
      {
        id: "regulars",
        text: t(
          "The pool has about 200 regular swimmers.",
          "La piscina tiene unos 200 nadadores habituales.",
          "这个泳池大约有200名常客。",
        ),
        feedback: t(
          "How many swimmers there are doesn’t show that the ten who were asked are like the others.",
          "Cuántos nadadores hay no muestra que los diez encuestados se parezcan a los demás.",
          "常客有多少，说明不了被问的十个人和其他人是不是一样。",
        ),
      },
    ],
    answerId: "typical",
    why: t(
      "Ten morning swimmers speak for everyone only if they’re like the pool’s other users.",
      "Diez nadadores de la mañana hablan por todos solo si se parecen a los demás usuarios.",
      "只有这十个早上来的人和其他用户差不多，他们才能代表所有人。",
    ),
  },
  {
    id: "pz-c-monday-bus",
    given: t(
      "The Route 4 bus was late every Monday this month.",
      "El autobús de la ruta 4 llegó tarde todos los lunes de este mes.",
      "4路公交车这个月每个周一都晚点了。",
    ),
    conclusion: t(
      "The Route 4 bus will be late next Monday.",
      "El autobús de la ruta 4 llegará tarde el próximo lunes.",
      "4路公交车下周一也会晚点。",
    ),
    options: [
      {
        id: "friday",
        text: t(
          "The Route 4 bus is on time most Fridays.",
          "El autobús de la ruta 4 llega a tiempo casi todos los viernes.",
          "4路公交车大多数周五都准点。",
        ),
        feedback: t(
          "This is about Fridays, so it says nothing about next Monday.",
          "Esto trata de los viernes, así que no dice nada del próximo lunes.",
          "这说的是周五，和下周一无关。",
        ),
      },
      {
        id: "driver",
        text: t(
          "Route 4 gets a new driver next week.",
          "La ruta 4 tendrá un nuevo conductor la próxima semana.",
          "4路下周换新司机。",
        ),
        feedback: t(
          "A change like this could end the pattern, so it makes the last line less sure, not more.",
          "Un cambio así podría romper el patrón, así que la última línea queda menos segura, no más.",
          "这种变化可能打破规律，让最后一句更不确定，而不是更确定。",
        ),
      },
      {
        id: "same",
        text: t(
          "Whatever made the bus late on those Mondays will still be there next Monday.",
          "Lo que hizo llegar tarde al autobús esos lunes seguirá ahí el próximo lunes.",
          "让公交车那几个周一晚点的原因，下周一还在。",
        ),
        feedback: t(
          "A past pattern carries forward only if its cause is still there, and this step says it is.",
          "Un patrón pasado continúa solo si su causa sigue ahí, y este paso dice que sigue.",
          "过去的规律只有在原因还在时才会延续，这一步说原因还在。",
        ),
      },
      {
        id: "riders",
        text: t(
          "Many people ride the Route 4 bus on Mondays.",
          "Mucha gente toma el autobús de la Ruta 4 los lunes.",
          "很多人周一坐4路公交。",
        ),
        feedback: t(
          "How many people ride doesn’t tell us why the bus was late or whether that will happen again.",
          "Cuánta gente lo toma no dice por qué llegó tarde ni si volverá a pasar.",
          "坐车的人多不多，说明不了为什么晚点，也说明不了下周会不会再晚。",
        ),
      },
    ],
    answerId: "same",
    why: t(
      "A few late Mondays predict the next one only if the cause hasn’t gone away.",
      "Unos lunes con retraso predicen el siguiente solo si la causa no ha desaparecido.",
      "只有原因没消失，前几个周一晚点才能预示下一个周一。",
    ),
  },
  {
    id: "pz-c-garden-shed",
    given: t(
      "The community garden needs a place to keep its tools.",
      "El huerto comunitario necesita un lugar para guardar sus herramientas.",
      "社区菜园需要一个放工具的地方。",
    ),
    conclusion: t(
      "The garden club can fix this by building a shed in the garden’s corner.",
      "El club del huerto puede resolverlo construyendo un cobertizo en la esquina del huerto.",
      "菜园俱乐部可以在菜园角落盖个小棚子来解决。",
    ),
    options: [
      {
        id: "allowed",
        text: t(
          "The garden’s owner allows a shed in that corner.",
          "El dueño del terreno permite un cobertizo en esa esquina.",
          "菜园的主人允许在那个角落盖棚子。",
        ),
        feedback: t(
          "The club can build the shed only if it’s allowed to, and this step says it is.",
          "El club puede construir el cobertizo solo si tiene permiso, y este paso dice que lo tiene.",
          "俱乐部只有获准才能盖棚子，这一步说已经获准了。",
        ),
      },
      {
        id: "colors",
        text: t(
          "Sheds come in many sizes and colors.",
          "Los cobertizos vienen en muchos tamaños y colores.",
          "棚子有各种大小和颜色。",
        ),
        feedback: t(
          "This is about the choice of sheds, not whether the club may put one there.",
          "Esto trata de qué cobertizo elegir, no de si el club puede ponerlo ahí.",
          "这说的是棚子的样式，不是俱乐部能不能在那里盖。",
        ),
      },
      {
        id: "small",
        text: t(
          "Most of the garden’s tools are small.",
          "La mayoría de las herramientas del huerto son pequeñas.",
          "菜园的工具大多很小。",
        ),
        feedback: t(
          "Small tools still need a home, so this doesn’t show the shed can go in the corner.",
          "Las herramientas pequeñas también necesitan lugar, así que esto no muestra que el cobertizo pueda ir en la esquina.",
          "小工具也得有地方放，这一步没说明棚子能盖在角落。",
        ),
      },
      {
        id: "money",
        text: t(
          "The garden club has $500 to spend on a shed.",
          "El club del huerto tiene $500 para gastar en una caseta.",
          "园艺社有500美元可以拿来盖棚子。",
        ),
        feedback: t(
          "Having the money doesn’t mean a shed is allowed in that corner.",
          "Tener el dinero no significa que se permita una caseta en esa esquina.",
          "有钱并不意味着那个角落允许盖棚子。",
        ),
      },
    ],
    answerId: "allowed",
    why: t(
      "A shed solves the problem only if the club is allowed to build it there.",
      "Un cobertizo resuelve el problema solo si el club tiene permiso para construirlo ahí.",
      "只有俱乐部获准在那里盖，棚子才能解决问题。",
    ),
  },
  {
    id: "pz-c-clinic-app",
    given: t(
      "The clinic now lets patients book visits only through a phone app.",
      "Ahora la clínica deja pedir cita solo por una aplicación del celular.",
      "诊所现在只能通过手机应用预约看病。",
    ),
    conclusion: t(
      "All of the clinic’s patients can still book visits.",
      "Todos los pacientes de la clínica todavía pueden pedir cita.",
      "诊所所有病人仍然都能预约。",
    ),
    options: [
      {
        id: "free",
        text: t(
          "The app is free to download.",
          "La aplicación se descarga gratis.",
          "这个应用可以免费下载。",
        ),
        feedback: t(
          "A free app still needs a phone and know-how, so some patients may be left out.",
          "Una aplicación gratis igual necesita un celular y saber usarla, así que algunos pacientes podrían quedar fuera.",
          "免费的应用也得有手机、会用才行，有些病人还是可能约不上。",
        ),
      },
      {
        id: "quiet",
        text: t(
          "The waiting room has been less crowded since the change.",
          "La sala de espera está menos llena desde el cambio.",
          "改了以后，候诊室没那么挤了。",
        ),
        feedback: t(
          "A quieter waiting room might even mean some patients can’t book, so this doesn’t help.",
          "Una sala más vacía podría incluso significar que algunos no logran pedir cita, así que esto no ayuda.",
          "候诊室人少，甚至可能是有人约不上，所以这一步没用。",
        ),
      },
      {
        id: "phones",
        text: t(
          "Every patient has a phone and can use the app.",
          "Cada paciente tiene celular y sabe usar la aplicación.",
          "每个病人都有手机，也会用这个应用。",
        ),
        feedback: t(
          "If every patient can use the app, the only way to book still works for all of them.",
          "Si cada paciente puede usar la aplicación, la única forma de pedir cita sigue sirviendo a todos.",
          "如果每个病人都会用这个应用，唯一的预约方式对所有人都管用。",
        ),
      },
      {
        id: "local",
        text: t(
          "A local company built the app.",
          "Una empresa local creó la aplicación.",
          "这个应用是本地一家公司做的。",
        ),
        feedback: t(
          "Who built the app doesn’t show that every patient can use it.",
          "Quién creó la aplicación no muestra que todos los pacientes puedan usarla.",
          "谁做的应用，说明不了每位患者都能用上它。",
        ),
      },
    ],
    answerId: "phones",
    why: t(
      "An app-only system works for all patients only if all of them can use the app.",
      "Un sistema solo por aplicación sirve a todos solo si todos pueden usarla.",
      "只能用应用预约的办法，只有人人都会用时才对所有人管用。",
    ),
  },
  {
    id: "pz-c-big-field",
    given: t(
      "Moving soccer practice from Tuesday to Saturday would let the team use the big field.",
      "Pasar el entrenamiento de fútbol del martes al sábado dejaría al equipo usar la cancha grande.",
      "把足球训练从周二改到周六，球队就能用大球场。",
    ),
    conclusion: t(
      "The team should move practice to Saturday.",
      "El equipo debería pasar el entrenamiento al sábado.",
      "球队应该把训练改到周六。",
    ),
    options: [
      {
        id: "worth",
        text: t(
          "The big field matters more to the team than keeping Tuesday practice.",
          "Para el equipo, la cancha grande importa más que mantener el entrenamiento del martes.",
          "对球队来说，大球场比保留周二训练更重要。",
        ),
        feedback: t(
          "Moving makes sense only if what the team gains is worth what it gives up, and this step says it is.",
          "Cambiar tiene sentido solo si lo que se gana vale lo que se deja, y este paso dice que sí.",
          "只有得到的比失去的更值，改时间才合理，这一步说确实更值。",
        ),
      },
      {
        id: "grass",
        text: t(
          "The big field has new grass this year.",
          "La cancha grande tiene pasto nuevo este año.",
          "大球场今年换了新草皮。",
        ),
        feedback: t(
          "Nice grass is a plus, but it doesn’t say the field is worth losing Tuesday.",
          "El pasto nuevo es una ventaja, pero no dice que la cancha valga perder el martes.",
          "新草皮是个好处，但没说明大球场值得放弃周二。",
        ),
      },
      {
        id: "tuesday",
        text: t(
          "Some players like practicing on Tuesday.",
          "A algunos jugadores les gusta entrenar el martes.",
          "有些队员喜欢周二训练。",
        ),
        feedback: t(
          "This is a reason to stay on Tuesday, so it pulls against the last line.",
          "Esto es una razón para quedarse en martes, así que va en contra de la última línea.",
          "这是留在周二的理由，和最后一句正好相反。",
        ),
      },
      {
        id: "before",
        text: t(
          "The soccer team has played on the big field before.",
          "El equipo de fútbol ya ha jugado antes en el campo grande.",
          "足球队以前在大场地踢过球。",
        ),
        feedback: t(
          "Having played there before doesn’t show that the big field matters more than Tuesday practice.",
          "Haber jugado allí antes no muestra que el campo grande importe más que el entrenamiento del martes.",
          "以前在那儿踢过，说明不了大场地比周二训练更重要。",
        ),
      },
    ],
    answerId: "worth",
    why: t(
      "Every move has a cost. It’s the right call only if the gain is worth that cost.",
      "Todo cambio tiene un costo. Conviene solo si lo que se gana vale ese costo.",
      "每次改动都有代价。只有收获值得这个代价，才该改。",
    ),
  },
  {
    id: "pz-c-roof-leak",
    given: t(
      "Fixing the small leak in the repair shop’s roof will cost $300 this week.",
      "Arreglar la pequeña gotera del techo del taller costará 300 dólares esta semana.",
      "这周修好修理铺屋顶的小漏洞要花300美元。",
    ),
    conclusion: t(
      "Fixing the leak now is the cheaper choice.",
      "Arreglar la gotera ahora es la opción más barata.",
      "现在修是更省钱的选择。",
    ),
    options: [
      {
        id: "age",
        text: t(
          "The roof is ten years old.",
          "El techo tiene diez años.",
          "这个屋顶已经用了十年。",
        ),
        feedback: t(
          "The roof’s age doesn’t say what waiting would cost.",
          "La edad del techo no dice cuánto costaría esperar.",
          "屋顶的年头没说明等下去要花多少钱。",
        ),
      },
      {
        id: "worse",
        text: t(
          "If the leak is left alone, the damage will cost more than $300 to fix later.",
          "Si se deja la gotera, el daño costará más de 300 dólares arreglarlo después.",
          "如果不管这个漏洞，以后修损坏要花300美元以上。",
        ),
        feedback: t(
          "This compares fixing now with doing nothing, and doing nothing costs more.",
          "Esto compara arreglar ahora con no hacer nada, y no hacer nada cuesta más.",
          "这一步把现在修和不修做了比较，不修更贵。",
        ),
      },
      {
        id: "saved",
        text: t(
          "The shop owner has $300 saved.",
          "El dueño del taller tiene 300 dólares ahorrados.",
          "修理铺老板存了300美元。",
        ),
        feedback: t(
          "Having the money shows the fix is possible, not that it’s cheaper than waiting.",
          "Tener el dinero muestra que se puede pagar, no que sea más barato que esperar.",
          "有这笔钱只说明修得起，不说明比等着更省钱。",
        ),
      },
      {
        id: "counter",
        text: t(
          "The leak is above the shop’s front counter.",
          "La gotera está sobre el mostrador de la tienda.",
          "漏水的地方在店里前台的上方。",
        ),
        feedback: t(
          "Where the leak is doesn’t show that waiting would cost more than $300.",
          "Dónde está la gotera no muestra que esperar costaría más de $300.",
          "漏在哪儿，说明不了拖下去会花超过300美元。",
        ),
      },
    ],
    answerId: "worse",
    why: t(
      "“Cheaper” needs a comparison. We have to know what doing nothing would cost.",
      "“Más barato” necesita una comparación. Hay que saber cuánto costaría no hacer nada.",
      "“更省钱”需要比较。我们得知道不修要花多少。",
    ),
  },
  {
    id: "pz-c-club-oven",
    given: t(
      "The cooking club’s new oven arrives in three weeks.",
      "El horno nuevo del club de cocina llega en tres semanas.",
      "烹饪俱乐部的新烤箱三周后到货。",
    ),
    conclusion: t(
      "The club can bake its own bread for the bake sale.",
      "El club puede hornear su propio pan para la venta de pasteles.",
      "俱乐部可以为义卖自己烤面包。",
    ),
    options: [
      {
        id: "bigger",
        text: t(
          "The new oven is bigger than the one the club has now.",
          "El horno nuevo es más grande que el que tiene ahora el club.",
          "新烤箱比俱乐部现在的那台大。",
        ),
        feedback: t(
          "A bigger oven helps only once it’s here, and this doesn’t say it will be here in time.",
          "Un horno más grande ayuda solo cuando ya llegó, y esto no dice que llegue a tiempo.",
          "烤箱再大也要到了才有用，这一步没说能按时到。",
        ),
      },
      {
        id: "last-year",
        text: t(
          "The club baked bread for last year’s sale.",
          "El club horneó pan para la venta del año pasado.",
          "俱乐部去年义卖时烤过面包。",
        ),
        feedback: t(
          "Last year doesn’t tell us whether the new oven will be ready for this sale.",
          "El año pasado no dice si el horno nuevo estará listo para esta venta.",
          "去年的事说明不了新烤箱能不能赶上这次义卖。",
        ),
      },
      {
        id: "timing",
        text: t(
          "The bake sale is more than three weeks away.",
          "Faltan más de tres semanas para la venta.",
          "义卖还要三周多才举行。",
        ),
        feedback: t(
          "If the sale comes after the oven, the club will have it by then.",
          "Si la venta es después de que llegue el horno, el club ya lo tendrá.",
          "义卖在烤箱到货之后，到时候俱乐部就有烤箱了。",
        ),
      },
      {
        id: "kitchen",
        text: t(
          "The club has baked in the school kitchen before.",
          "El club ya ha horneado antes en la cocina de la escuela.",
          "社团以前在学校厨房烤过东西。",
        ),
        feedback: t(
          "Where the club baked before doesn’t tell us whether the new oven arrives in time for the sale.",
          "Dónde horneó antes el club no dice si el horno nuevo llega a tiempo para la venta.",
          "以前在哪儿烤的，说明不了新烤箱能不能赶在义卖前到。",
        ),
      },
    ],
    answerId: "timing",
    why: t(
      "An oven that arrives later helps only if it’s here before the sale.",
      "Un horno que llega después sirve solo si llega antes de la venta.",
      "晚到的烤箱，只有在义卖前到才有用。",
    ),
  },
  {
    id: "pz-c-ice-cream",
    given: t(
      "On days the beach stand sells more ice cream, the lifeguards treat more sunburns.",
      "Los días en que el puesto de la playa vende más helado, los salvavidas atienden más quemaduras de sol.",
      "海滩小摊冰淇淋卖得多的日子，救生员处理的晒伤也多。",
    ),
    conclusion: t(
      "Eating ice cream makes people get sunburned.",
      "Comer helado hace que la gente se queme con el sol.",
      "吃冰淇淋会让人晒伤。",
    ),
    options: [
      {
        id: "cold",
        text: t(
          "Ice cream is a cold food.",
          "El helado es un alimento frío.",
          "冰淇淋是凉的。",
        ),
        feedback: t(
          "This is true of ice cream, but it doesn’t link eating it to sunburn.",
          "Es cierto del helado, pero no une comerlo con quemarse.",
          "冰淇淋确实是凉的，但这和晒伤没有关系。",
        ),
      },
      {
        id: "not-weather",
        text: t(
          "Nothing else, like hot, sunny weather, is making both go up.",
          "Ninguna otra cosa, como el calor y el sol, está haciendo subir las dos.",
          "没有别的原因（比如天又热又晴）让两者一起增加。",
        ),
        feedback: t(
          "With a shared cause like sunny weather ruled out, the link points back to the ice cream.",
          "Si se descarta una causa común como el sol, la relación apunta al helado.",
          "排除了晴热天气这类共同原因，问题就指向冰淇淋了。",
        ),
      },
      {
        id: "crowds",
        text: t(
          "Sunny days bring more people to the beach.",
          "Los días de sol llevan más gente a la playa.",
          "晴天去海滩的人更多。",
        ),
        feedback: t(
          "This points to sunny days as the cause of both, which works against the last line.",
          "Esto señala al sol como causa de ambas cosas, lo que va en contra de la última línea.",
          "这说明晴天才是两者共同的原因，和最后一句正好相反。",
        ),
      },
      {
        id: "summer",
        text: t(
          "Lifeguards treat sunburns at the beach every summer.",
          "Los salvavidas atienden quemaduras de sol en la playa cada verano.",
          "每年夏天救生员都会在海滩处理晒伤。",
        ),
        feedback: t(
          "That happens every summer, so it doesn’t rule out that sunny weather is behind both numbers.",
          "Eso pasa cada verano, así que no descarta que el clima soleado explique ambas cifras.",
          "每年夏天都是如此，所以排除不了是晴天同时拉高了两个数字。",
        ),
      },
    ],
    answerId: "not-weather",
    why: t(
      "Two things can rise together because a third thing drives both. That has to be ruled out first.",
      "Dos cosas pueden subir juntas porque una tercera causa las dos. Eso hay que descartarlo primero.",
      "两件事可能因为第三件事而一起增加。得先排除这一点。",
    ),
  },
  {
    id: "pz-c-phone-repair",
    given: t(
      "The repair shop fixes most phones in one day.",
      "El taller arregla la mayoría de los celulares en un día.",
      "修理铺大多数手机一天就能修好。",
    ),
    conclusion: t(
      "If you drop off your phone today, you can plan on having it back tomorrow.",
      "Si dejas tu celular hoy, puedes contar con tenerlo de vuelta mañana.",
      "你今天把手机送去，可以打算明天就拿回来。",
    ),
    options: [
      {
        id: "rare",
        text: t(
          "Phones that take longer than a day are rare.",
          "Los celulares que tardan más de un día son pocos.",
          "超过一天才修好的手机很少。",
        ),
        feedback: t(
          "If slow repairs are rare, you can safely plan on the usual one day.",
          "Si las reparaciones lentas son pocas, puedes contar con el día de siempre.",
          "如果慢的情况很少，就可以放心按一天来打算。",
        ),
      },
      {
        id: "hours",
        text: t(
          "The shop opens at 8 am.",
          "El taller abre a las 8 am.",
          "修理铺早上8点开门。",
        ),
        feedback: t(
          "Opening time doesn’t say how often a repair runs long.",
          "La hora de apertura no dice cada cuánto una reparación se alarga.",
          "开门时间说明不了修理多久会拖长。",
        ),
      },
      {
        id: "parts",
        text: t(
          "Some repairs need parts that take a week to arrive.",
          "Algunas reparaciones necesitan piezas que tardan una semana en llegar.",
          "有些修理要等一周才能到零件。",
        ),
        feedback: t(
          "This shows slow repairs happen, but not how often, so you still can’t count on tomorrow.",
          "Esto muestra que hay reparaciones lentas, pero no cuántas, así que aún no puedes contar con mañana.",
          "这说明有修得慢的情况，但没说有多常见，所以还不能指望明天。",
        ),
      },
      {
        id: "free",
        text: t(
          "Dropping off a phone at the shop is free.",
          "Dejar un teléfono en la tienda es gratis.",
          "把手机送到店里不收费。",
        ),
        feedback: t(
          "Whether it’s free doesn’t tell us whether your phone will be done by tomorrow.",
          "Que sea gratis no dice si tu teléfono estará listo mañana.",
          "收不收费，说明不了你的手机明天能不能修好。",
        ),
      },
    ],
    answerId: "rare",
    why: t(
      "“Most” could still leave many slow repairs. You can plan on one day only if the exceptions are rare.",
      "“La mayoría” todavía podría dejar muchas reparaciones lentas. Solo puedes contar con un día si las excepciones son pocas.",
      "“大多数”也可能还有不少慢的。只有例外很少，才能按一天来打算。",
    ),
  },
];
