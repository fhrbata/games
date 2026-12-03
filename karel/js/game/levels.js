// All worlds and levels of the game.
//
// Level fields:
//   id           unique name, used in the save file. Never change it.
//   world        id of the world
//   title        name of the level
//   intro        what the robot says when the level starts
//   task         what the player should do. Text in `backticks` is shown as code.
//   teaches      words of the language that are new in this level
//   lesson       id of the lesson card shown before the level (see content/manual.js)
//   actions      built-in commands the robot knows in this level
//   maps         one or more maps (see game/world.js for the format).
//                The program must work on all of them.
//   needAll      true = the goal opens only after all crystals are collected
//   maxCommands  hard limit: a longer program does not run
//   par          star limit: a program with at most this many commands gets a star
//   starter      text that is in the editor when the level opens for the first time
//   hints        hints from the weakest to the strongest
//   solution     one correct program. The tests run it. The game shows it as the last hint.
//   goal         look of the goal: 'portal' (default), 'rocket' or 'station'

const BASIC = ['krok', 'vlevo', 'vpravo', 'seber'];
const ALL = ['krok', 'vlevo', 'vpravo', 'seber', 'skoc'];

export const WORLDS = [
  {
    id: 'louka',
    name: 'Zelená louka',
    subtitle: 'První příkazy',
    story: 'Robot se ocitl na louce plné rybníků. Cesta vede po úzkých ostrůvcích. Nauč ho chodit, zatáčet a sbírat krystaly.',
  },
  {
    id: 'poust',
    name: 'Horká poušť',
    subtitle: 'Opakování',
    story: 'V poušti je hrozné horko. Robotovi se přehřívá paměť a vejde se do ní jen pár příkazů. Naštěstí existuje slovo opakuj.',
  },
  {
    id: 'led',
    name: 'Ledové království',
    subtitle: 'Cyklus dokud',
    story: 'V ledovém království se cesty pořád mění. Co bylo včera krátké, je dnes dlouhé. Robot se musí naučit dívat před sebe.',
  },
  {
    id: 'sopka',
    name: 'Ohnivá sopka',
    subtitle: 'Rozhodování',
    story: 'Na sopce to vře. V cestě jsou díry plné lávy. Robot dostal trysky a umí skákat. Musí se ale naučit rozhodovat.',
  },
  {
    id: 'vesmir',
    name: 'Vesmír',
    subtitle: 'Vlastní příkazy',
    story: 'Raketa odstartovala! Domů zbývá poslední kus cesty po vesmírných plošinách. Je čas naučit robota úplně nová slova.',
  },
];

export const LEVELS = [
  // ───────────────────────────── Zelená louka ─────────────────────────────
  {
    id: 'louka-1', world: 'louka', title: 'První krok',
    intro: 'Ahoj! Vidíš ten portál? Potřebuju se k němu dostat.',
    task: 'Doveď robota k portálu. Napiš třikrát pod sebe příkaz `krok` a stiskni Spustit.',
    teaches: ['krok'], lesson: 'krok', actions: ['krok'],
    maps: [['>..G']],
    hints: [
      'Příkaz `krok` posune robota o jedno políčko dopředu.',
      'K portálu jsou to 3 políčka. Potřebuješ tedy 3 příkazy `krok`.',
    ],
    solution: 'krok\nkrok\nkrok',
  },
  {
    id: 'louka-2', world: 'louka', title: 'Zatáčka',
    intro: 'Cesta zahýbá. Musím se otočit doleva.',
    task: 'Cesta zatáčí doleva. Příkaz `vlevo` robota otočí. Při otáčení robot zůstane stát na místě.',
    teaches: ['vlevo'], lesson: 'vlevo', actions: ['krok', 'vlevo'],
    maps: [[
      '  G',
      '  .',
      '>..',
    ]],
    hints: [
      'Nejdřív dojdi do rohu. Tam se otoč příkazem `vlevo`.',
      'Po otočení ještě musíš udělat kroky k portálu.',
    ],
    solution: 'krok\nkrok\nvlevo\nkrok\nkrok',
  },
  {
    id: 'louka-3', world: 'louka', title: 'Na druhou stranu',
    intro: 'Teď to vypadá, že musím doprava.',
    task: 'Tady cesta zatáčí doprava. Na to má robot příkaz `vpravo`.',
    teaches: ['vpravo'], lesson: 'vpravo', actions: ['krok', 'vlevo', 'vpravo'],
    maps: [[
      '>..',
      '  .',
      '  G',
    ]],
    hints: [
      'Dojdi do rohu a tam napiš `vpravo`.',
      'Strany jsou vždycky z pohledu robota. Představ si, že sedíš v něm.',
    ],
    solution: 'krok\nkrok\nvpravo\nkrok\nkrok',
  },
  {
    id: 'louka-4', world: 'louka', title: 'Klikatá stezka',
    intro: 'Tahle stezka se pěkně kroutí.',
    task: 'Použij všechno, co už umíš: `krok`, `vlevo` a `vpravo`.',
    actions: ['krok', 'vlevo', 'vpravo'],
    maps: [[
      '   ..G',
      '   .  ',
      '>...  ',
    ]],
    hints: [
      'Rozděl si cestu na kousky: rovně, zatáčka, rovně, zatáčka, rovně.',
      'První zatáčka je doleva, druhá doprava.',
    ],
    solution: 'krok\nkrok\nkrok\nvlevo\nkrok\nkrok\nvpravo\nkrok\nkrok',
  },
  {
    id: 'louka-5', world: 'louka', title: 'První krystal',
    intro: 'Jé, krystal! Ten si chci vzít.',
    task: 'Na cestě leží krystal. Dojdi na jeho políčko a napiš `seber`. Potom pokračuj k portálu.',
    teaches: ['seber'], lesson: 'seber', actions: BASIC,
    maps: [['>.*.G']],
    hints: [
      'Robot musí stát přímo na políčku s krystalem. Teprve potom napiš `seber`.',
      'Krystal leží 2 kroky od robota.',
    ],
    solution: 'krok\nkrok\nseber\nkrok\nkrok',
  },
  {
    id: 'louka-6', world: 'louka', title: 'Sběratel',
    intro: 'Dva krystaly! Jeden je ale v zátoce stranou.',
    task: 'Seber oba krystaly a pak dojdi k portálu. Pro první krystal musíš odbočit a vrátit se.',
    actions: BASIC,
    maps: [[
      ' *   ',
      ' .  G',
      '>..*.',
    ]],
    hints: [
      'Když se robot potřebuje otočit čelem vzad, napiš dvakrát `vlevo`.',
      'Po návratu ze zátoky se robot dívá dolů. Musí se otočit doleva, aby šel dál k portálu.',
    ],
    solution: 'krok\nvlevo\nkrok\nkrok\nseber\nvlevo\nvlevo\nkrok\nkrok\nvlevo\nkrok\nkrok\nseber\nkrok\nvlevo\nkrok',
  },
  {
    id: 'louka-7', world: 'louka', title: 'Porouchaný volant',
    intro: 'Ajaj. Zasekl se mi volant. Umím zatáčet jen doleva!',
    task: 'V téhle úrovni robot neumí `vpravo`. Jak se otočí doprava, když umí jen `vlevo`?',
    actions: ['krok', 'vlevo', 'seber'],
    maps: [[
      '>..  ',
      '  .  ',
      '  *.G',
    ]],
    hints: [
      'Zkus se otočit doleva víckrát za sebou. Kam se robot nakonec dívá?',
      'Třikrát `vlevo` je stejné jako jednou `vpravo`.',
    ],
    solution: 'krok\nkrok\nvlevo\nvlevo\nvlevo\nkrok\nkrok\nseber\nvlevo\nkrok\nkrok',
  },
  {
    id: 'louka-8', world: 'louka', title: 'Tlačítko a most',
    intro: 'K portálu chybí kus cesty. To bude chtít most.',
    task: 'Před portálem chybí most. Vysune se, když robot stoupne na tlačítko. Potom se vrať a přejdi po mostě.',
    lesson: 'tlacitko', actions: BASIC,
    maps: [[
      '  B   ',
      '  .   ',
      '>..=*G',
    ]],
    hints: [
      'Nejdřív dojdi na tlačítko. Je na konci odbočky nahoře.',
      'Na tlačítku se otoč čelem vzad (dvakrát `vlevo`) a vrať se na hlavní cestu.',
    ],
    solution: 'krok\nkrok\nvlevo\nkrok\nkrok\nvlevo\nvlevo\nkrok\nkrok\nvlevo\nkrok\nkrok\nseber\nkrok',
  },

  // ───────────────────────────── Horká poušť ─────────────────────────────
  {
    id: 'poust-1', world: 'poust', title: 'Dlouhá cesta',
    intro: 'Uf, to je dálka. A do paměti se mi vejdou jen tři příkazy!',
    task: 'K portálu je to 9 kroků. Do paměti robota se ale vejdou jen 3 příkazy. Použij `opakuj`.',
    teaches: ['opakuj'], lesson: 'opakuj', actions: BASIC,
    maxCommands: 3,
    maps: [['>........G']],
    hints: [
      'Za `opakuj` napiš číslo. Pod něj příkaz, který se má opakovat. A nakonec `konec`.',
      'Robot má udělat 9 kroků. Napiš tedy `opakuj 9`.',
    ],
    solution: 'opakuj 9\n  krok\nkonec',
  },
  {
    id: 'poust-2', world: 'poust', title: 'Dvě rovinky',
    intro: 'Rovně, zatočit a zase rovně. To zvládnu.',
    task: 'Cesta má dvě dlouhé rovinky. Na každou použij jedno `opakuj`. Vejde se nejvýše 6 příkazů.',
    actions: BASIC,
    maxCommands: 6,
    maps: [[
      '      G',
      '      .',
      '      .',
      '      .',
      '>......',
    ]],
    hints: [
      'Program bude mít tři části: opakuj, zatáčka, opakuj.',
      'První rovinka má 6 kroků, druhá 4.',
    ],
    solution: 'opakuj 6\n  krok\nkonec\nvlevo\nopakuj 4\n  krok\nkonec',
  },
  {
    id: 'poust-3', world: 'poust', title: 'Krystalová řada',
    intro: 'Tolik krystalů v jedné řadě! Krok, sebrat, krok, sebrat…',
    task: 'Uvnitř `opakuj` může být víc příkazů. Zopakují se všechny, pěkně po řadě. Vejde se nejvýše 5 příkazů.',
    actions: BASIC,
    maxCommands: 5,
    maps: [['>******G']],
    hints: [
      'Co robot dělá pořád dokola? Udělá krok a sebere krystal.',
      'Do `opakuj 6` dej dva příkazy: `krok` a `seber`. Za `konec` pak ještě jeden `krok` k portálu.',
    ],
    solution: 'opakuj 6\n  krok\n  seber\nkonec\nkrok',
  },
  {
    id: 'poust-4', world: 'poust', title: 'Schody',
    intro: 'Schody! Každý schod je stejný.',
    task: 'Najdi kousek cesty, který se opakuje. Ten napiš do `opakuj`. Vejde se nejvýše 7 příkazů.',
    actions: BASIC,
    maxCommands: 7,
    maps: [[
      '    .G',
      '   .. ',
      '  ..  ',
      ' ..   ',
      '>.    ',
    ]],
    hints: [
      'Jeden schod jsou čtyři příkazy: `krok`, `vlevo`, `krok`, `vpravo`.',
      'Schody jsou čtyři. Po posledním schodu zbývá jeden `krok` k portálu.',
    ],
    solution: 'opakuj 4\n  krok\n  vlevo\n  krok\n  vpravo\nkonec\nkrok',
  },
  {
    id: 'poust-5', world: 'poust', title: 'Dokola',
    intro: 'Krystaly jsou v rozích. Obejdu to dokola.',
    task: 'Obejdi písečnou jámu a seber všechny tři krystaly. Vejde se nejvýše 8 příkazů.',
    actions: BASIC,
    maxCommands: 8, par: 7,
    maps: [[
      '*..*',
      'G  .',
      '   .',
      '>..*',
    ]],
    hints: [
      'Každá strana je stejná: tři kroky, sebrat krystal, otočit se doleva.',
      'Strany s krystalem jsou tři. Nakonec zbývá jeden `krok` k portálu.',
    ],
    solution: 'opakuj 3\n  krok\n  krok\n  krok\n  seber\n  vlevo\nkonec\nkrok',
  },
  {
    id: 'poust-6', world: 'poust', title: 'Obří schody',
    intro: 'Tyhle schody jsou pro obry. Každý je dlouhý a vysoký.',
    task: 'Do `opakuj` můžeš dát další `opakuj`. Tady to budeš potřebovat: vejde se jen 7 příkazů.',
    lesson: 'vnorene', actions: BASIC,
    maxCommands: 7,
    maps: [[
      '         G',
      '         .',
      '      ....',
      '      .   ',
      '   ....   ',
      '   .      ',
      '>...      ',
    ]],
    hints: [
      'Jeden obří schod: 3 kroky rovně, `vlevo`, 2 kroky nahoru, `vpravo`.',
      'Místo tří příkazů `krok` napiš `opakuj 3` s jedním krokem. Celý schod pak zabal do `opakuj 3`.',
    ],
    solution: 'opakuj 3\n  opakuj 3\n    krok\n  konec\n  vlevo\n  opakuj 2\n    krok\n  konec\n  vpravo\nkonec',
  },
  {
    id: 'poust-7', world: 'poust', title: 'Písečná spirála',
    intro: 'Točí se mi z toho hlava. Portál je až uprostřed!',
    task: 'Dojdi po spirále až doprostřed. Cestou seber krystaly v rozích. Vejde se nejvýše 16 příkazů.',
    actions: BASIC,
    maxCommands: 16, par: 13,
    maps: [[
      '>.....*',
      '      .',
      '..... .',
      '.   . .',
      '. G.. .',
      '.     .',
      '*.....*',
    ]],
    hints: [
      'Spočítej si délky rovinek: 6, 6, 6, potom 4, 4 a nakonec 2, 2.',
      'První tři rovinky jsou stejné: 6 kroků, sebrat, `vpravo`. To je jedno `opakuj 3` s dalším `opakuj` uvnitř.',
    ],
    solution: 'opakuj 3\n  opakuj 6\n    krok\n  konec\n  seber\n  vpravo\nkonec\nopakuj 2\n  opakuj 4\n    krok\n  konec\n  vpravo\nkonec\nopakuj 2\n  opakuj 2\n    krok\n  konec\n  vpravo\nkonec',
  },

  // ───────────────────────────── Ledové království ─────────────────────────────
  {
    id: 'led-1', world: 'led', title: 'Až ke zdi',
    intro: 'Nevím, jak je chodba dlouhá. Půjdu, dokud nenarazím… vlastně těsně před zeď!',
    task: 'Chodba je na každé mapě jinak dlouhá. Jdi, `dokud není zeď`. Potom zahni vlevo k portálu. Program musí projít všechny tři mapy.',
    teaches: ['dokud', 'zed'], lesson: 'dokud', actions: BASIC,
    maps: [
      [
        '   G     ',
        '   .     ',
        '>...#    ',
      ],
      [
        '     G   ',
        '     .   ',
        '>.....#  ',
      ],
      [
        '       G ',
        '       . ',
        '>.......#',
      ],
    ],
    hints: [
      'Počítat kroky tady nejde. Na každé mapě je jich jinak.',
      'Napiš `dokud není zeď`, pod to `krok` a pak `konec`. Robot půjde, dokud před ním nebude zeď.',
      'Za `konec` přidej `vlevo` a dva kroky k portálu.',
    ],
    solution: 'dokud není zeď\n  krok\nkonec\nvlevo\nkrok\nkrok',
  },
  {
    id: 'led-2', world: 'led', title: 'Dvě chodby',
    intro: 'Dvě chodby a ani u jedné nevím, jak je dlouhá.',
    task: 'Obě chodby končí zdí. Na každou použij jedno `dokud`. Portál je hned za druhou zatáčkou.',
    actions: BASIC,
    maps: [
      [
        '   #    ',
        '   .G   ',
        '   .    ',
        '>...#   ',
      ],
      [
        '        ',
        '     #  ',
        '     .G ',
        '>.....# ',
      ],
      [
        '  #     ',
        '  .G    ',
        '  .     ',
        '>..#    ',
      ],
    ],
    hints: [
      'Jdi ke zdi, zahni vlevo, jdi zase ke zdi, zahni vpravo a udělej krok.',
      'Budeš potřebovat dvakrát `dokud není zeď` s krokem uvnitř.',
    ],
    solution: 'dokud není zeď\n  krok\nkonec\nvlevo\ndokud není zeď\n  krok\nkonec\nvpravo\nkrok',
  },
  {
    id: 'led-3', world: 'led', title: 'Krystalová žíla',
    intro: 'V ledu je žíla krystalů. Nevím ale, kolik jich je.',
    task: 'Robot umí zjistit, jestli stojí na krystalu. Sbírej a jdi dál, `dokud je krystal`. Kde krystaly skončí, zahni vlevo.',
    teaches: ['krystal'], lesson: 'krystal', actions: BASIC,
    maps: [
      [
        '   G    ',
        '   .    ',
        '>**.    ',
      ],
      [
        '     G  ',
        '     .  ',
        '>****.  ',
      ],
      [
        '      G ',
        '      . ',
        '>*****. ',
      ],
    ],
    hints: [
      'Nejdřív udělej jeden `krok`, aby robot stál na prvním krystalu.',
      'Potom opakuj: `dokud je krystal`, tak `seber` a `krok`.',
      'Když cyklus skončí, robot stojí na prázdném políčku. Odtud vede cesta vlevo.',
    ],
    solution: 'krok\ndokud je krystal\n  seber\n  krok\nkonec\nvlevo\nkrok\nkrok',
  },
  {
    id: 'led-4', world: 'led', title: 'Hromádky',
    intro: 'Tady leží krystaly na hromádkách. Na jedno sebrání vezmu jen jeden.',
    task: 'Na jednom políčku může ležet víc krystalů. Jeden `seber` vezme jen jeden. Vyber obě hromádky do posledního krystalu.',
    actions: BASIC,
    maps: [
      [
        '    G',
        '    .',
        '>.3.2',
      ],
      [
        '    G',
        '    .',
        '>.*.4',
      ],
      [
        '    G',
        '    .',
        '>.5.3',
      ],
    ],
    hints: [
      'Na hromádce napiš `dokud je krystal` a pod to `seber`. Robot bude sbírat, dokud tam něco leží.',
      'K hromádce jsou to vždycky dva kroky. Obě hromádky se vyberou stejně, takže se hodí `opakuj 2`.',
    ],
    solution: 'opakuj 2\n  krok\n  krok\n  dokud je krystal\n    seber\n  konec\nkonec\nvlevo\nkrok\nkrok',
  },
  {
    id: 'led-5', world: 'led', title: 'Ledová spirála',
    intro: 'Samé zatáčky doleva. Kolik jich je? To nevím.',
    task: 'Robot umí zjistit, jestli už stojí v cíli. Opakuj celou cestu, `dokud není cíl`: dojdi ke zdi a zahni vlevo.',
    teaches: ['cil'], lesson: 'cil', actions: BASIC,
    maps: [
      [
        '   # ',
        ' G.. ',
        '   . ',
        '   . ',
        ' >..#',
      ],
      [
        '     # ',
        '#..... ',
        ' .   . ',
        ' ..G . ',
        ' #   . ',
        ' >....#',
      ],
      [
        '       # ',
        '#....... ',
        ' .   # . ',
        ' . G.. . ',
        ' .   . . ',
        ' .....#. ',
        ' #     . ',
        ' >......#',
      ],
    ],
    hints: [
      'Jeden kus cesty je pořád stejný: jdi ke zdi a zahni vlevo.',
      'Ten kus napiš dovnitř `dokud není cíl`. Uvnitř bude ještě jedno `dokud není zeď` s krokem.',
    ],
    solution: 'dokud není cíl\n  dokud není zeď\n    krok\n  konec\n  vlevo\nkonec',
  },
  {
    id: 'led-6', world: 'led', title: 'Ledový vysavač',
    intro: 'Krystaly jsou rozházené po celé chodbě. Vysaju je všechny!',
    task: 'Projdi chodbu až ke zdi. Na každém políčku seber všechno, co tam leží. Někde není nic, jinde celá hromádka.',
    actions: BASIC,
    maps: [
      [
        '      G  ',
        '      .  ',
        '>.2.*3.# ',
      ],
      [
        '    G    ',
        '    .    ',
        '>4..*#   ',
      ],
      [
        '       G ',
        '       . ',
        '>**.5.2*#',
      ],
    ],
    hints: [
      'Venku bude `dokud není zeď`. Uvnitř nejdřív `krok`.',
      'Hned za krokem vyber políčko: `dokud je krystal` a pod to `seber`. Když tam nic neleží, robot nesebere nic a jde dál.',
    ],
    solution: 'dokud není zeď\n  krok\n  dokud je krystal\n    seber\n  konec\nkonec\nvlevo\nkrok\nkrok',
  },

  // ───────────────────────────── Ohnivá sopka ─────────────────────────────
  {
    id: 'sopka-1', world: 'sopka', title: 'Jen když tam je',
    intro: 'Portál je zamčený. Otevře se, až budu mít všechny krystaly.',
    task: 'Krystaly leží na každé mapě jinde. Příkaz `seber` použij, jen `když je krystal`. Portál se otevře, až je sebereš všechny.',
    teaches: ['kdyz'], lesson: 'kdyz', actions: BASIC, needAll: true,
    maps: [
      ['>.*..*.G'],
      ['>*..*..G'],
      ['>..**.*G'],
    ],
    hints: [
      'Na každém políčku se robot zeptá: je tu krystal? Když ano, sebere ho.',
      'Napiš `když je krystal`, pod to `seber` a `konec`. To celé dej spolu s krokem do `dokud není cíl`.',
    ],
    solution: 'dokud není cíl\n  krok\n  když je krystal\n    seber\n  konec\nkonec',
  },
  {
    id: 'sopka-2', world: 'sopka', title: 'Skok přes lávu',
    intro: 'Trysky fungují! Umím přeskočit jedno políčko.',
    task: 'V cestě jsou díry. Příkaz `skoč` přenese robota přes jedno políčko. Dopadne na to další.',
    teaches: ['skoc'], lesson: 'skoc', actions: ALL,
    maps: [[
      '    G',
      '     ',
      '>. ..',
    ]],
    hints: [
      'Před dírou napiš `skoč` místo `krok`.',
      'Robot skáče jen rovně. Před druhou dírou se musí nejdřív otočit vlevo.',
    ],
    solution: 'krok\nskoč\nkrok\nvlevo\nskoč',
  },
  {
    id: 'sopka-3', world: 'sopka', title: 'Díra, nebo cesta?',
    intro: 'Díry jsou pokaždé jinde. Musím se rozhodnout na každém políčku.',
    task: 'Když je před robotem díra, má skočit. `jinak` má udělat krok. Robot umí zjistit, jestli je před ním `díra`.',
    teaches: ['jinak', 'dira'], lesson: 'jinak', actions: ALL,
    maps: [
      ['>. .. ..G'],
      ['>.. . . G'],
      ['> .. ...G'],
    ],
    hints: [
      'Rozhodnutí má dvě větve: `když je díra` → `skoč`, `jinak` → `krok`.',
      'Celé rozhodnutí opakuj, `dokud není cíl`.',
    ],
    solution: 'dokud není cíl\n  když je díra\n    skoč\n  jinak\n    krok\n  konec\nkonec',
  },
  {
    id: 'sopka-4', world: 'sopka', title: 'Červená znamená vlevo',
    intro: 'Někdo mi tu nechal značky. Na červené mám zahnout doleva.',
    task: 'Robot pozná barvu políčka, na kterém stojí. Na každém červeném políčku zahni vlevo. Jinak jdi rovně.',
    teaches: ['cervena'], lesson: 'barvy', actions: ALL,
    maps: [
      [
        '      ',
        ' G.r  ',
        '   .  ',
        '>..r  ',
      ],
      [
        'G...r ',
        '    . ',
        '    . ',
        '>...r ',
      ],
      [
        ' r...r',
        ' .   .',
        ' G   .',
        '>....r',
      ],
    ],
    hints: [
      'Na každém políčku: `když je červená`, tak `vlevo`. A potom vždycky `krok`.',
      'To celé opakuj, `dokud není cíl`.',
    ],
    solution: 'dokud není cíl\n  když je červená\n    vlevo\n  konec\n  krok\nkonec',
  },
  {
    id: 'sopka-5', world: 'sopka', title: 'Červená a modrá',
    intro: 'Červená je vlevo. A modrá? Ta bude vpravo.',
    task: 'Na červeném políčku zahni vlevo, na modrém vpravo. Budeš potřebovat dvě `když` za sebou.',
    teaches: ['modra'], actions: ALL,
    maps: [
      [
        '  b..G',
        '  .   ',
        '>.r   ',
      ],
      [
        '>..b  ',
        '   .  ',
        '   r.G',
      ],
      [
        '   b.b',
        '   . .',
        '>..r G',
      ],
    ],
    hints: [
      'První `když je červená` → `vlevo`. Hned pod ním druhé `když je modrá` → `vpravo`.',
      'Až po obou `když` udělej `krok`. A všechno to opakuj, `dokud není cíl`.',
    ],
    solution: 'dokud není cíl\n  když je červená\n    vlevo\n  konec\n  když je modrá\n    vpravo\n  konec\n  krok\nkonec',
  },
  {
    id: 'sopka-6', world: 'sopka', title: 'Lávové pole',
    intro: 'Díry i krystaly najednou. A portál je zase zamčený.',
    task: 'Skákej přes díry a sbírej krystaly. Portál se otevře, až budeš mít všechny.',
    actions: ALL, needAll: true,
    maps: [
      ['>.* .*. .G'],
      ['> *. .* *G'],
      ['>*. *. ..G'],
    ],
    hints: [
      'V jednom kole cyklu udělej dvě věci: nejdřív pohyb (skok, nebo krok), potom sbírání.',
      'Pohyb: `když je díra` → `skoč`, `jinak` → `krok`. Sbírání: `když je krystal` → `seber`.',
    ],
    solution: 'dokud není cíl\n  když je díra\n    skoč\n  jinak\n    krok\n  konec\n  když je krystal\n    seber\n  konec\nkonec',
  },
  {
    id: 'sopka-7', world: 'sopka', title: 'Kudy dál?',
    intro: 'Někde je v cestě zeď, jinde díra. Hlavně nikam nespadnout.',
    task: 'Robot umí zjistit, jestli je před ním `volno`. To znamená: není tam zeď ani díra. Když je volno, jdi. Jinak zahni vlevo.',
    teaches: ['volno'], lesson: 'volno', actions: ALL,
    maps: [
      [
        '      ',
        ' G... ',
        '    . ',
        '    . ',
        '>....#',
      ],
      [
        '     #',
        ' .....',
        ' .   .',
        ' ..G .',
        ' #   ^',
      ],
      [
        'v   # ',
        '. G.. ',
        '.   . ',
        '.....#',
        '      ',
      ],
    ],
    hints: [
      'Cesta zatáčí vždycky doleva. Robot jen neví kdy.',
      '`když je volno` → `krok`, `jinak` → `vlevo`. A to celé `dokud není cíl`.',
    ],
    solution: 'dokud není cíl\n  když je volno\n    krok\n  jinak\n    vlevo\n  konec\nkonec',
  },
  {
    id: 'sopka-8', world: 'sopka', title: 'Na vrchol sopky',
    intro: 'Tamhle je moje raketa! Musím použít všechno, co umím.',
    task: 'Poslední cesta k raketě. Jsou tu barevné značky, díry i krystaly. Raketa odstartuje, jen když budeš mít všechny krystaly.',
    actions: ALL, needAll: true, goal: 'rocket',
    maps: [
      [
        '        ',
        '    b.*G',
        '    *   ',
        '        ',
        '    .   ',
        '>* .r   ',
      ],
      [
        '>.b     ',
        '  *     ',
        '      G ',
        '  .   . ',
        '  r. *r ',
        '        ',
      ],
    ],
    hints: [
      'Na každém políčku se robot zeptá postupně na čtyři věci: červená? modrá? krystal? díra?',
      'Nejdřív obě barvy (zatáčky), potom krystal (`seber`) a nakonec pohyb: `když je díra` → `skoč`, `jinak` → `krok`.',
    ],
    solution: 'dokud není cíl\n  když je červená\n    vlevo\n  konec\n  když je modrá\n    vpravo\n  konec\n  když je krystal\n    seber\n  konec\n  když je díra\n    skoč\n  jinak\n    krok\n  konec\nkonec',
  },

  // ───────────────────────────── Vesmír ─────────────────────────────
  {
    id: 'vesmir-1', world: 'vesmir', title: 'Nové slovo',
    intro: 'Tři stejné zátoky. Kdybych tak uměl příkaz „zátoka“…',
    task: 'Slovem `příkaz` naučíš robota nové slovo. Nauč ho `zátoka`: zajde do zátoky, sebere oba krystaly a vrátí se. Potom to slovo použij třikrát. Vejde se nejvýše 26 příkazů.',
    teaches: ['prikaz'], lesson: 'prikaz', actions: ALL, needAll: true,
    maxCommands: 26, par: 24,
    maps: [[
      '  *  *  *  ',
      '  *  *  *  ',
      '>.........G',
    ]],
    starter: '# Nový příkaz: zajdi do zátoky,\n# seber oba krystaly a vrať se.\npříkaz zátoka\n  vlevo\n  krok\n  seber\n  krok\n  seber\n  # doplň cestu zpátky\n\nkonec\n\n# Tady začíná program.\nkrok\nkrok\nzátoka\n',
    hints: [
      'Uvnitř příkazu `zátoka` se robot musí vrátit na hlavní cestu a otočit se zase dopředu: `vlevo`, `vlevo`, `krok`, `krok`, `vlevo`.',
      'Pod `konec` napiš cestu: dva kroky a `zátoka`, tři kroky a `zátoka`, tři kroky a `zátoka`, dva kroky.',
    ],
    solution: 'příkaz zátoka\n  vlevo\n  krok\n  seber\n  krok\n  seber\n  vlevo\n  vlevo\n  krok\n  krok\n  vlevo\nkonec\n\nkrok\nkrok\nzátoka\nkrok\nkrok\nkrok\nzátoka\nkrok\nkrok\nkrok\nzátoka\nkrok\nkrok',
  },
  {
    id: 'vesmir-2', world: 'vesmir', title: 'Teleport',
    intro: 'Plošiny nejsou spojené. Ale ten svítící kruh vypadá zajímavě.',
    task: 'Když robot stoupne na teleport, přenese se na druhý teleport stejné barvy. Dívá se pořád stejným směrem.',
    lesson: 'teleport', actions: ALL,
    par: 12,
    maps: [[
      '>.*T   ',
      '       ',
      '       ',
      'G..*.T ',
    ]],
    hints: [
      'Po přenosu se robot dívá pořád doprava. Portál je ale vlevo. Musí se otočit čelem vzad.',
      'Otočit se čelem vzad umíš: dvakrát `vlevo`.',
    ],
    solution: 'krok\nkrok\nseber\nkrok\nvlevo\nvlevo\nkrok\nkrok\nseber\nkrok\nkrok\nkrok',
  },
  {
    id: 'vesmir-3', world: 'vesmir', title: 'Příkaz v příkazu',
    intro: 'Zátoky nahoře i dole. To bude chtít chytřejší slova.',
    task: 'Nový příkaz může použít jiný nový příkaz. Nauč robota `otočka` a potom `pro-krystal`, který otočku použije. Vejde se nejvýše 32 příkazů.',
    actions: ALL, needAll: true,
    maxCommands: 32, par: 30,
    maps: [[
      '  *  *   ',
      '  .  .   ',
      '>.......G',
      '    .  . ',
      '    *  * ',
    ]],
    starter: 'příkaz otočka\n  vlevo\n  vlevo\nkonec\n\n# Dojdi pro krystal a vrať se.\npříkaz pro-krystal\n  krok\n  krok\n  seber\n  otočka\n  # doplň cestu zpátky\n\nkonec\n\n# Tady začíná program.\nkrok\nkrok\nvlevo\npro-krystal\nvlevo\n',
    hints: [
      'Příkaz `pro-krystal` jde jen rovně tam a zpátky. Před ním robota otoč do zátoky: nahoru `vlevo`, dolů `vpravo`.',
      'Po návratu ze zátoky nahoře se robot dívá dolů. Zpátky na cestu ho otočí `vlevo`. Po zátoce dole je to `vpravo`.',
    ],
    solution: 'příkaz otočka\n  vlevo\n  vlevo\nkonec\n\npříkaz pro-krystal\n  krok\n  krok\n  seber\n  otočka\n  krok\n  krok\nkonec\n\nkrok\nkrok\nvlevo\npro-krystal\nvlevo\nkrok\nkrok\nvpravo\npro-krystal\nvpravo\nkrok\nvlevo\npro-krystal\nvlevo\nkrok\nkrok\nvpravo\npro-krystal\nvpravo\nkrok',
  },
  {
    id: 'vesmir-4', world: 'vesmir', title: 'Vesmírná brána',
    intro: 'Brána je zavřená. Tlačítko musí být někde na druhé plošině.',
    task: 'Cestu k portálu zavírá brána. Otevře ji tlačítko na druhé plošině. Dostaneš se tam teleportem. A stejnou cestou zase zpátky.',
    lesson: 'brana', actions: ALL,
    par: 21,
    maps: [[
      '>..D*.G',
      ' .     ',
      ' .     ',
      ' T   TB',
    ]],
    hints: [
      'Odboč dolů na teleport. Na druhé plošině se robot dívá dolů. Tlačítko má po levé ruce.',
      'Na tlačítku se otoč čelem vzad a jdi zpátky na teleport. Ten tě přenese zpět.',
      'Po návratu se robot dívá doleva. Otoč ho `vpravo`, vyjdi nahoru na cestu a tam znovu `vpravo`.',
    ],
    solution: 'krok\nvpravo\nkrok\nkrok\nkrok\nvlevo\nkrok\nvlevo\nvlevo\nkrok\nvpravo\nkrok\nkrok\nkrok\nvpravo\nkrok\nkrok\nkrok\nseber\nkrok\nkrok',
  },
  {
    id: 'vesmir-5', world: 'vesmir', title: 'Asteroidové pole',
    intro: 'Zátoky jsou pokaždé jinde a jinak hluboké. Červená značka ukazuje, kde odbočit.',
    task: 'Nauč robota příkaz, který projde zátoku jakkoli hlubokou: jde, `dokud je volno`. Zátoka je vždy vlevo od červeného políčka. Portál se otevře, až budeš mít všechny krystaly.',
    actions: ALL, needAll: true,
    maps: [
      [
        '  *     ',
        '  .  *  ',
        '  .  .  ',
        '>.r..r.G',
      ],
      [
        '    *   ',
        '    . * ',
        ' *  . . ',
        '>r..r.rG',
      ],
      [
        '      * ',
        '      . ',
        '   *  . ',
        '>..r..rG',
      ],
    ],
    hints: [
      'Nový příkaz: `vlevo`, pak jdi, `dokud je volno`, `seber`, otoč se čelem vzad, zase jdi, `dokud je volno`, a nakonec `vlevo`.',
      'Hlavní program: `dokud není cíl`. Uvnitř: `když je červená`, použij svůj příkaz. A potom `krok`.',
    ],
    solution: 'příkaz zátoka\n  vlevo\n  dokud je volno\n    krok\n  konec\n  seber\n  vlevo\n  vlevo\n  dokud je volno\n    krok\n  konec\n  vlevo\nkonec\n\ndokud není cíl\n  když je červená\n    zátoka\n  konec\n  krok\nkonec',
  },
  {
    id: 'vesmir-6', world: 'vesmir', title: 'Cesta domů',
    intro: 'Tamhle je moje stanice! Poslední úkol. Ukaž, co jsme se naučili.',
    task: 'Seber tři krystaly ze zátok za dírami, přenes se teleportem, otevři bránu a dojdi domů. Vejde se nejvýše 34 příkazů. Vlastní příkaz se bude hodit.',
    actions: ALL, needAll: true, goal: 'station',
    maxCommands: 34, par: 30,
    maps: [[
      ' *  *  *    ',
      '            ',
      '>.......T   ',
      '            ',
      '            ',
      'T...D..G    ',
      '  B         ',
    ]],
    hints: [
      'Všechny tři zátoky jsou stejné: `vlevo`, `skoč`, `seber`, čelem vzad, `skoč`, `vlevo`. Nauč to robota jako nový příkaz.',
      'Na druhé plošině je tlačítko dole pod cestou, dva kroky od teleportu. Sejdi na něj, vrať se a pokračuj bránou.',
    ],
    solution: 'příkaz zátoka\n  vlevo\n  skoč\n  seber\n  vlevo\n  vlevo\n  skoč\n  vlevo\nkonec\n\nkrok\nzátoka\nopakuj 2\n  opakuj 3\n    krok\n  konec\n  zátoka\nkonec\nkrok\n\nkrok\nkrok\nvpravo\nkrok\nvlevo\nvlevo\nkrok\nvpravo\nopakuj 5\n  krok\nkonec',
  },
];

// A free playground without a goal. All commands work here.
export const SANDBOX = {
  id: 'hriste', world: 'louka', title: 'Hřiště', sandbox: true,
  intro: 'Tady si můžeš zkoušet, co chceš. Nic se nepočítá.',
  task: 'Na hřišti není žádný cíl. Zkoušej příkazy a dívej se, co robot udělá.',
  actions: ALL,
  maps: [[
    '.........',
    '.*..#..r.',
    '....#....',
    '.b.....*.',
    '....>....',
    '.3.....g.',
    '..##.....',
    '....  .*.',
    '.y..  ...',
  ]],
  hints: [],
  solution: '',
};

const byId = new Map(LEVELS.map((l) => [l.id, l]));

// Number of the level inside its world, from 1.
LEVELS.forEach((level) => {
  level.number = LEVELS.filter((l) => l.world === level.world).indexOf(level) + 1;
});

export function getLevel(id) { return id === SANDBOX.id ? SANDBOX : byId.get(id) ?? null; }
export function getWorld(id) { return WORLDS.find((w) => w.id === id) ?? null; }
export function levelsOf(worldId) { return LEVELS.filter((l) => l.world === worldId); }
export function nextLevel(id) { return LEVELS[LEVELS.findIndex((l) => l.id === id) + 1] ?? null; }
export function prevLevel(id) { return LEVELS[LEVELS.findIndex((l) => l.id === id) - 1] ?? null; }

// Words of the language the player has met up to this level (in teaching order).
export function knownWords(level) {
  if (level.sandbox) return LEVELS.flatMap((l) => l.teaches ?? []);
  const words = [];
  for (const l of LEVELS) {
    words.push(...(l.teaches ?? []));
    if (l === level) break;
  }
  return words;
}
