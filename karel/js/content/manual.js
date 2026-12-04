// Texts of the handbook ("Příručka") and of the lesson cards shown before levels.
//
// A text is a list of blocks. Kinds of blocks:
//   { h: 'heading' }
//   { p: 'paragraph' }                 `backticks` mark code, **stars** mark bold text
//   { list: ['item', …] }              numbered list
//   { tip: 'text' }  { warn: 'text' }  colored boxes
//   { code: 'program' }                a program, only shown
//   { demo: { code, map, caption } }   a program that runs on a small map
//   { table: [[cell, cell], …], head: [title, title] }

const SPIRAL = [
  '   # ',
  ' G.. ',
  '   . ',
  '   . ',
  ' >..#',
];

export const MANUAL = [
  {
    id: 'jak-hrat', title: 'Jak se hraje',
    blocks: [
      { p: 'Robot potřebuje dojít do cíle. Sám ale neví jak. Ty mu napíšeš **program**. Program je seznam příkazů. Robot je udělá jeden po druhém, odshora dolů.' },
      { list: [
        'Přečti si úkol vpravo nahoře.',
        'Napiš program do editoru. Každý příkaz na nový řádek.',
        'Stiskni **Spustit**. Robot začne plnit příkazy od prvního řádku.',
        'Nepovedlo se? To nevadí. Oprav program a zkus to znovu.',
      ] },
      { demo: { code: 'krok\nkrok\nvlevo\nkrok\nkrok', map: ['  G', '  .', '>..'], caption: 'Řádek, který robot právě dělá, se rozsvítí.' } },
      { h: 'Tlačítka' },
      { table: [
        ['**Spustit**', 'Spustí program od začátku.'],
        ['**Pauza**', 'Zastaví program. Stejné tlačítko ho pak pustí dál.'],
        ['**Po jednom**', 'Udělá jen jeden příkaz a počká. Hodí se, když hledáš chybu.'],
        ['**Na start**', 'Vrátí robota na začátek.'],
        ['**Rychlost**', 'Nastaví, jak rychle robot jede.'],
        ['**Nápověda**', 'Poradí, když nevíš jak dál.'],
        ['**Formátovat**', 'Srovná mezery na začátku řádků.'],
      ] },
      { tip: 'Program spustíš i z klávesnice: **Ctrl + Enter**.' },
      { h: 'Hvězdy' },
      { p: 'Za každou úroveň můžeš získat až tři hvězdy. Dostaneš je, když splníš všechny úkoly. Hlavní úkol je dojít do cíle. Úkoly navíc jsou: sebrat všechny krystaly a napsat krátký program. Za každý nesplněný úkol navíc je o hvězdu méně.' },
      { h: 'Jak se píše' },
      { p: 'Na velkých a malých písmenech nezáleží. Háčky a čárky psát nemusíš: `když` je totéž jako `kdyz`.' },
      { p: 'Mezery na začátku řádku jsou jen pro přehlednost. Editor je dělá sám.' },
      { p: 'Když začneš psát slovo, editor ti nabídne slova, která se tam hodí. Slovo vybereš šipkami a potvrdíš klávesou **Tab** nebo **Enter**.' },
      { h: 'Pohled na svět' },
      { p: 'Táhni myší po obrázku a otočíš si pohled. Kolečkem myši si svět přiblížíš.' },
    ],
  },
  {
    id: 'prikazy', title: 'Příkazy',
    blocks: [
      { p: 'Příkaz je jedno slovo. Řekne robotovi, co má udělat.' },
      { h: 'krok' },
      { p: 'Robot udělá jeden krok dopředu. Dopředu je tam, kam se robot dívá.' },
      { demo: { code: 'krok\nkrok\nkrok', map: ['>..G'] } },
      { warn: 'Když před robotem není políčko, spadne. Když je tam zeď, narazí. Program pak skončí.' },
      { h: 'vlevo' },
      { p: 'Robot se otočí doleva. Zůstane stát na místě.' },
      { demo: { code: 'krok\nkrok\nvlevo\nkrok\nkrok', map: ['  G', '  .', '>..'] } },
      { h: 'vpravo' },
      { p: 'Robot se otočí doprava. Zůstane stát na místě.' },
      { demo: { code: 'krok\nkrok\nvpravo\nkrok\nkrok', map: ['>..', '  .', '  G'] } },
      { tip: 'Vlevo a vpravo je vždycky z pohledu robota. Když jede robot směrem k tobě, je to obráceně než u tebe. Pomůže představit si, že sedíš v robotovi.' },
      { h: 'seber' },
      { p: 'Robot sebere jeden krystal z políčka, na kterém stojí.' },
      { demo: { code: 'krok\nkrok\nseber\nkrok', map: ['>.*G'] } },
      { warn: 'Když na políčku žádný krystal není, robot se splete a program skončí.' },
      { h: 'skoč' },
      { p: 'Robot přeskočí jedno políčko a dopadne na to další. Hodí se na díry. Skákat se robot naučí na sopce.' },
      { demo: { code: 'krok\nskoč\nkrok', map: ['>. .G'] } },
    ],
  },
  {
    id: 'opakuj', title: 'Opakování',
    blocks: [
      { p: 'Má robot udělat stejnou věc víckrát? Nemusíš ji psát pořád dokola. Napiš `opakuj` a číslo.' },
      { code: 'opakuj 5\n  krok\nkonec' },
      { p: 'Všechno mezi `opakuj` a `konec` se zopakuje tolikrát, kolik říká číslo. Slovo `konec` ukazuje, kde opakování končí. Příkazům mezi nimi se říká **blok**.' },
      { demo: { code: 'opakuj 5\n  krok\nkonec', map: ['>....G'] } },
      { h: 'Víc příkazů uvnitř' },
      { p: 'Uvnitř může být víc příkazů. Zopakují se všechny, pěkně po řadě.' },
      { demo: { code: 'opakuj 4\n  krok\n  seber\nkonec\nkrok', map: ['>****G'] } },
      { h: 'Opakování v opakování' },
      { p: 'Do `opakuj` můžeš dát další `opakuj`. Tady robot obejde čtverec: čtyřikrát udělá tři kroky a zatočí.' },
      { demo: { code: 'opakuj 4\n  opakuj 3\n    krok\n  konec\n  vlevo\nkonec', map: ['....', '.  .', '.  .', '>...'] } },
      { tip: 'Můžeš psát i `opakuj 5 krát`. Je to totéž.' },
    ],
  },
  {
    id: 'podminky', title: 'Podmínky',
    blocks: [
      { p: 'Robot má čidla. Umí zjistit, co je kolem něj. Tomu, na co se ptá, se říká **podmínka**. Podmínka buď platí, nebo neplatí.' },
      { table: [
        ['`je zeď`', 'Před robotem je zeď nebo zavřená brána.'],
        ['`je díra`', 'Před robotem chybí políčko.'],
        ['`je volno`', 'Před robotem je volná cesta. Není tam zeď ani díra.'],
        ['`je krystal`', 'Robot stojí na políčku s krystalem.'],
        ['`je cíl`', 'Robot stojí v cíli.'],
        ['`je červená`', 'Robot stojí na červeném políčku. Stejně fungují `modrá`, `zelená` a `žlutá`.'],
      ], head: ['Podmínka', 'Kdy platí'] },
      { p: 'Slovem `není` se zeptáš na opak. Podmínka `není zeď` platí, když před robotem žádná zeď není.' },
      { p: 'Podmínky se píšou za slova `dokud` a `když`. Samotná podmínka nic nedělá.' },
      { tip: '`zeď`, `díra` a `volno` se ptají na políčko **před** robotem. `krystal`, `cíl` a barvy se ptají na políčko, na kterém robot **stojí**.' },
    ],
  },
  {
    id: 'dokud', title: 'Cyklus dokud',
    blocks: [
      { p: '`dokud` opakuje příkazy tak dlouho, dokud platí podmínka. Hodí se, když nevíš, kolikrát se má něco opakovat. Takovému opakování se říká **cyklus**.' },
      { code: 'dokud není zeď\n  krok\nkonec' },
      { p: 'Robot se před každým kolem zeptá: je přede mnou zeď? Když není, udělá krok a zeptá se znovu. Když tam zeď je, cyklus skončí. Program pokračuje za slovem `konec`.' },
      { demo: { code: 'dokud není zeď\n  krok\nkonec\nvlevo\nkrok', map: ['     G ', '>.....#'] } },
      { h: 'Sbírej, dokud je co' },
      { p: 'Na jednom políčku může ležet víc krystalů. Jeden `seber` vezme jen jeden.' },
      { demo: { code: 'krok\ndokud je krystal\n  seber\nkonec\nkrok', map: ['>4G'] } },
      { h: 'Dokud není cíl' },
      { p: 'Celou cestu můžeš opakovat, dokud robot nedojde do cíle. Uvnitř `dokud` smí být další `dokud`.' },
      { demo: { code: 'dokud není cíl\n  dokud není zeď\n    krok\n  konec\n  vlevo\nkonec', map: SPIRAL } },
      { warn: 'Pozor na nekonečný cyklus. Když se uvnitř `dokud` nic nezmění, podmínka bude platit pořád. Robot to pozná a program zastaví.' },
    ],
  },
  {
    id: 'kdyz', title: 'Rozhodování',
    blocks: [
      { p: '`když` udělá příkazy jen tehdy, když platí podmínka. Když neplatí, přeskočí je.' },
      { code: 'když je krystal\n  seber\nkonec' },
      { demo: { code: 'opakuj 6\n  krok\n  když je krystal\n    seber\n  konec\nkonec', map: ['>.*.*.G'] } },
      { h: 'jinak' },
      { p: 'Slovem `jinak` řekneš, co se má stát, když podmínka neplatí. Robot udělá vždycky jen jednu z obou možností.' },
      { code: 'když je díra\n  skoč\njinak\n  krok\nkonec' },
      { demo: { code: 'dokud není cíl\n  když je díra\n    skoč\n  jinak\n    krok\n  konec\nkonec', map: ['>. .. .G'] } },
      { h: 'Víc rozhodnutí za sebou' },
      { p: 'Rozhodnutí můžeš dát několik pod sebe. Robot je projde jedno po druhém.' },
      { demo: { code: 'dokud není cíl\n  když je červená\n    vlevo\n  konec\n  když je modrá\n    vpravo\n  konec\n  krok\nkonec', map: ['   b.b', '   . .', '>..r G'] } },
      { tip: '`když` se zeptá jen jednou. `dokud` se ptá pořád dokola.' },
    ],
  },
  {
    id: 'prikaz', title: 'Vlastní příkazy',
    blocks: [
      { p: 'Robota můžeš naučit nové slovo. Napiš `příkaz` a jméno. Pod to napiš, co má robot udělat. Nakonec `konec`.' },
      { code: 'příkaz otočka\n  vlevo\n  vlevo\nkonec' },
      { p: 'Tím se robot nové slovo jen **naučí**. Zatím nic neudělá. Nový příkaz spustíš tak, že napíšeš jeho jméno.' },
      { demo: { code: 'příkaz otočka\n  vlevo\n  vlevo\nkonec\n\nkrok\nkrok\nseber\notočka\nopakuj 4\n  krok\nkonec', map: ['G.>.*'] } },
      { h: 'Jméno příkazu' },
      { p: 'Jméno si vymysli sám. Může mít písmena, číslice a pomlčku, třeba `čelem-vzad`. Nesmí to být slovo, které už robot zná.' },
      { h: 'Příkaz v příkazu' },
      { p: 'Nový příkaz může použít jiný nový příkaz.' },
      { demo: { code: 'příkaz otočka\n  vlevo\n  vlevo\nkonec\n\npříkaz tam-a-zpět\n  krok\n  seber\n  otočka\n  krok\nkonec\n\ntam-a-zpět\ntam-a-zpět', map: ['*>*'] } },
      { tip: 'Dlouhý program rozděl na menší kousky a každý pojmenuj. Lépe se čte i opravuje.' },
      { h: 'Poznámky' },
      { p: 'Řádek, který začíná znakem `#`, robot přeskočí. Můžeš si tam napsat poznámku pro sebe.' },
      { code: '# dojdi ke krystalu\nkrok\nkrok\nseber' },
    ],
  },
  {
    id: 'svet', title: 'Věci ve světě',
    blocks: [
      { h: 'Cíl' },
      { p: 'Svítící portál. Jakmile na něj robot stoupne, úroveň je hotová. Zbytek programu se už nedělá.' },
      { p: 'Někdy je cíl **zamčený** a svítí červeně. Otevře se, až robot sebere všechny krystaly.' },
      { h: 'Krystaly' },
      { p: 'Sbírají se příkazem `seber`. Na jednom políčku jich může ležet víc.' },
      { h: 'Zeď a díra' },
      { p: 'Zdí robot neprojde. Kde chybí políčko, tam robot spadne. Díru širokou jedno políčko umí přeskočit příkazem `skoč`.' },
      { h: 'Tlačítko, most a brána' },
      { p: 'Když robot stoupne na tlačítko, vysunou se všechny mosty a otevřou se všechny brány. Zůstanou tak až do konce.' },
      { demo: { code: 'krok\nvlevo\nvlevo\nopakuj 4\n  krok\nkonec', map: ['G.=>B'], caption: 'Čárkovaný čtverec je most, který ještě není vysunutý.' } },
      { h: 'Teleport' },
      { p: 'Svítící kruh se spirálou. Když na něj robot stoupne, přenese se na druhý teleport stejné barvy. Dívá se pořád stejným směrem.' },
      { demo: { code: 'opakuj 4\n  krok\nkonec', map: ['>.T  ', '     ', '  T.G'] } },
      { h: 'Barevná políčka' },
      { p: 'Robot pozná barvu políčka, na kterém stojí. Co má na které barvě udělat, to mu řekneš ty v programu.' },
      { h: 'Víc map' },
      { p: 'Některé úrovně mají dvě nebo tři mapy. Tvůj program musí projít všechny. Nahoře nad světem si mapy můžeš prohlédnout.' },
    ],
  },
  {
    id: 'chyby', title: 'Chyby a jak na ně',
    blocks: [
      { p: 'Chyby dělá každý programátor. I ten nejlepší. Důležité je umět chybu najít a opravit.' },
      { table: [
        ['Slovo „krk“ neznám.', 'Překlep. Oprav slovo. Robot často poradí, co jsi asi myslel.'],
        ['Tady začíná „opakuj“, ale chybí mu „konec“.', 'Každé `opakuj`, `dokud`, `když` a `příkaz` musí mít svůj `konec`.'],
        ['Tohle „konec“ je navíc.', 'Slov `konec` je víc než bloků. Jedno smaž.'],
        ['Robot narazil do zdi.', 'Spočítej si kroky. Nebo použij `dokud není zeď`.'],
        ['Robot spadl z cesty.', 'Udělal krok tam, kde není políčko. Zkontroluj kroky a zatáčky.'],
        ['Na tomhle políčku žádný krystal není.', 'Před `seber` se zeptej: `když je krystal`.'],
        ['Program skončil dřív, než robot došel do cíle.', 'Příkazy došly. Přidej další.'],
        ['Tenhle cyklus „dokud“ nikdy neskončí.', 'Uvnitř cyklu se musí něco změnit. Třeba krokem nebo sebráním krystalu.'],
      ], head: ['Co robot řekne', 'Co s tím'] },
      { h: 'Jak hledat chybu' },
      { list: [
        'Pusť program pomalu. Dívej se, na kterém řádku se robot splete.',
        'Použij tlačítko **Po jednom**. Robot udělá jeden příkaz a počká na tebe.',
        'Čti program nahlas, jako bys byl robot. Dělej přesně to, co je napsáno.',
        'Oprav jednu věc a zkus to znovu. Neměň všechno najednou.',
      ] },
    ],
  },
  {
    id: 'tahak', title: 'Tahák',
    blocks: [
      { p: 'Všechna slova, kterým robot rozumí.' },
      { table: [
        ['`krok`', 'Jeden krok dopředu.'],
        ['`vlevo`', 'Otočí se doleva.'],
        ['`vpravo`', 'Otočí se doprava.'],
        ['`seber`', 'Sebere jeden krystal.'],
        ['`skoč`', 'Přeskočí jedno políčko.'],
      ], head: ['Příkaz', 'Co udělá'] },
      { table: [
        ['`opakuj 3` … `konec`', 'Zopakuje příkazy třikrát.'],
        ['`dokud` podmínka … `konec`', 'Opakuje, dokud podmínka platí.'],
        ['`když` podmínka … `konec`', 'Udělá příkazy, jen když podmínka platí.'],
        ['`když` podmínka … `jinak` … `konec`', 'Vybere jednu ze dvou možností.'],
        ['`příkaz` jméno … `konec`', 'Naučí robota nové slovo.'],
        ['`# poznámka`', 'Robot řádek přeskočí.'],
      ], head: ['Stavba programu', 'Co dělá'] },
      { table: [
        ['`zeď`', 'Před robotem je zeď.'],
        ['`díra`', 'Před robotem chybí políčko.'],
        ['`volno`', 'Před robotem není zeď ani díra.'],
        ['`krystal`', 'Robot stojí na krystalu.'],
        ['`cíl`', 'Robot stojí v cíli.'],
        ['`červená` `modrá` `zelená` `žlutá`', 'Robot stojí na políčku té barvy.'],
      ], head: ['Podmínka (za `je` nebo `není`)', 'Kdy platí'] },
    ],
  },
];

// Lesson cards. The game shows one before the level that teaches the thing.
// "more" is the id of the handbook chapter with the full text.
export const LESSONS = {
  krok: {
    tag: 'Nový příkaz', title: 'krok', more: 'prikazy',
    blocks: [
      { p: 'Robot rozumí jen příkazům. Příkaz je jedno slovo.' },
      { p: 'První příkaz je `krok`. Robot udělá jeden krok dopředu.' },
      { demo: { code: 'krok\nkrok\nkrok', map: ['>..G'] } },
      { p: 'Příkazy se píšou pod sebe. Robot je dělá odshora dolů.' },
    ],
  },
  vlevo: {
    tag: 'Nový příkaz', title: 'vlevo', more: 'prikazy',
    blocks: [
      { p: 'Příkaz `vlevo` robota otočí doleva. Robot přitom zůstane stát na místě.' },
      { demo: { code: 'krok\nkrok\nvlevo\nkrok\nkrok', map: ['  G', '  .', '>..'] } },
      { tip: 'Šipka před robotem ukazuje, kam se dívá.' },
    ],
  },
  vpravo: {
    tag: 'Nový příkaz', title: 'vpravo', more: 'prikazy',
    blocks: [
      { p: 'Příkaz `vpravo` robota otočí doprava.' },
      { demo: { code: 'krok\nkrok\nvpravo\nkrok\nkrok', map: ['>..', '  .', '  G'] } },
      { tip: 'Vlevo a vpravo je vždycky z pohledu robota. Představ si, že v něm sedíš.' },
    ],
  },
  seber: {
    tag: 'Nový příkaz', title: 'seber', more: 'prikazy',
    blocks: [
      { p: 'Příkaz `seber` sebere krystal. Robot musí stát přímo na jeho políčku.' },
      { demo: { code: 'krok\nkrok\nseber\nkrok', map: ['>.*G'] } },
      { p: 'Seber v úrovni všechny krystaly. Jinak přijdeš o jednu hvězdu.' },
    ],
  },
  tlacitko: {
    tag: 'Nová věc', title: 'Tlačítko a most', more: 'svet',
    blocks: [
      { p: 'Čárkovaný čtverec je most, který ještě není vysunutý. Kdyby na něj robot vjel, spadl by.' },
      { p: 'Most se vysune, když robot stoupne na tlačítko.' },
      { demo: { code: 'krok\nvlevo\nvlevo\nopakuj 4\n  krok\nkonec', map: ['G.=>B'] } },
    ],
  },
  opakuj: {
    tag: 'Nové slovo', title: 'opakuj', more: 'opakuj',
    blocks: [
      { p: 'Psát stejný příkaz pořád dokola je otrava. Slovo `opakuj` to udělá za tebe.' },
      { demo: { code: 'opakuj 5\n  krok\nkonec', map: ['>....G'] } },
      { p: 'Za `opakuj` napiš číslo. Pod něj příkazy, které se mají opakovat. A nakonec slovo `konec`.' },
      { tip: 'Řádek s `opakuj` se počítá jako jeden příkaz. Slovo `konec` se nepočítá. Program je pak mnohem kratší.' },
    ],
  },
  vnorene: {
    tag: 'Nový trik', title: 'Opakování v opakování', more: 'opakuj',
    blocks: [
      { p: 'Do `opakuj` můžeš dát další `opakuj`. Každé má svůj vlastní `konec`.' },
      { demo: { code: 'opakuj 4\n  opakuj 3\n    krok\n  konec\n  vlevo\nkonec', map: ['....', '.  .', '.  .', '>...'] } },
      { p: 'Robot čtyřikrát udělá tohle: tři kroky a zatáčku vlevo.' },
    ],
  },
  dokud: {
    tag: 'Nové slovo', title: 'dokud', more: 'dokud',
    blocks: [
      { p: 'Někdy nevíš, kolik kroků bude potřeba. Robot se ale umí dívat před sebe.' },
      { p: '`dokud není zeď` znamená: opakuj to, dokud před tebou není zeď. Takovému opakování se říká **cyklus**.' },
      { demo: { code: 'dokud není zeď\n  krok\nkonec\nvlevo\nkrok', map: ['     G ', '>.....#'] } },
      { p: 'Tahle úroveň má **tři mapy**. Chodba je na každé jinak dlouhá. Tvůj program musí projít všechny tři.' },
    ],
  },
  krystal: {
    tag: 'Nová podmínka', title: 'je krystal', more: 'podminky',
    blocks: [
      { p: 'Robot umí zjistit, jestli stojí na krystalu. Zeptá se: `je krystal`.' },
      { demo: { code: 'krok\ndokud je krystal\n  seber\n  krok\nkonec', map: ['>***.'] } },
      { p: 'Dokud pod robotem leží krystal, sebere ho a jde dál. Na prázdném políčku cyklus skončí.' },
    ],
  },
  cil: {
    tag: 'Nová podmínka', title: 'je cíl', more: 'podminky',
    blocks: [
      { p: 'Robot umí zjistit, jestli už stojí v cíli. Proto můžeš celou cestu opakovat, `dokud není cíl`.' },
      { demo: { code: 'dokud není cíl\n  dokud není zeď\n    krok\n  konec\n  vlevo\nkonec', map: SPIRAL } },
      { p: 'Uvnitř `dokud` může být další `dokud`. Vnitřní dojde ke zdi. Vnější to opakuje, dokud robot není v cíli.' },
    ],
  },
  kdyz: {
    tag: 'Nové slovo', title: 'když', more: 'kdyz',
    blocks: [
      { p: '`když` udělá příkazy jen tehdy, když platí podmínka. Jinak je přeskočí.' },
      { demo: { code: 'opakuj 6\n  krok\n  když je krystal\n    seber\n  konec\nkonec', map: ['>.*.*.G'] } },
      { p: 'V téhle úrovni je cíl **zamčený**. Otevře se, až robot sebere všechny krystaly.' },
    ],
  },
  skoc: {
    tag: 'Nový příkaz', title: 'skoč', more: 'prikazy',
    blocks: [
      { p: 'Robot dostal trysky. Příkaz `skoč` ho přenese přes jedno políčko. Dopadne na to další.' },
      { demo: { code: 'krok\nskoč\nkrok', map: ['>. .G'] } },
      { warn: 'Robot skáče vždy o dvě políčka dopředu. Když tam nic není, spadne.' },
    ],
  },
  jinak: {
    tag: 'Nové slovo', title: 'jinak', more: 'kdyz',
    blocks: [
      { p: 'Slovem `jinak` řekneš, co se má stát, když podmínka neplatí.' },
      { demo: { code: 'dokud není cíl\n  když je díra\n    skoč\n  jinak\n    krok\n  konec\nkonec', map: ['>. .. .G'] } },
      { p: 'Nová podmínka `je díra` platí, když před robotem chybí políčko.' },
    ],
  },
  barvy: {
    tag: 'Nová podmínka', title: 'Barvy', more: 'podminky',
    blocks: [
      { p: 'Robot pozná barvu políčka, na kterém stojí. Zeptá se třeba: `je červená`.' },
      { demo: { code: 'dokud není cíl\n  když je červená\n    vlevo\n  konec\n  krok\nkonec', map: [' G.r', '   .', '>..r'] } },
      { p: 'Co má robot na které barvě udělat, to určuješ ty.' },
    ],
  },
  volno: {
    tag: 'Nová podmínka', title: 'je volno', more: 'podminky',
    blocks: [
      { p: '`je volno` platí, když může robot bezpečně udělat krok. Není před ním zeď ani díra.' },
      { demo: { code: 'dokud není cíl\n  když je volno\n    krok\n  jinak\n    vlevo\n  konec\nkonec', map: [' G.. ', '   . ', '>...#'] } },
      { p: 'Robot neví, kde cesta zatáčí. Když není volno, zkusí se otočit doleva.' },
    ],
  },
  prikaz: {
    tag: 'Nové slovo', title: 'příkaz', more: 'prikaz',
    blocks: [
      { p: 'Robota můžeš naučit úplně nové slovo. Napiš `příkaz`, jméno a pod to, co má robot udělat.' },
      { demo: { code: 'příkaz otočka\n  vlevo\n  vlevo\nkonec\n\nkrok\nkrok\nseber\notočka\nopakuj 4\n  krok\nkonec', map: ['G.>.*'] } },
      { p: 'První čtyři řádky robota slovo `otočka` jen **učí**. Použije ho až řádek, kde je napsané samotné jméno.' },
      { tip: 'Jméno si vymysli sám. Nesmí to být slovo, které už robot zná.' },
    ],
  },
  teleport: {
    tag: 'Nová věc', title: 'Teleport', more: 'svet',
    blocks: [
      { p: 'Svítící kruh se spirálou je teleport. Když na něj robot stoupne, přenese se na druhý teleport stejné barvy.' },
      { demo: { code: 'opakuj 4\n  krok\nkonec', map: ['>.T  ', '     ', '  T.G'] } },
      { p: 'Po přenosu se robot dívá pořád stejným směrem.' },
    ],
  },
  brana: {
    tag: 'Nová věc', title: 'Brána', more: 'svet',
    blocks: [
      { p: 'Červené pole je zavřená brána. Robot jí neprojde. Narazil by do ní jako do zdi.' },
      { p: 'Bránu otevře tlačítko. Stejně jako most.' },
      { demo: { code: 'krok\nvlevo\nvlevo\nopakuj 4\n  krok\nkonec', map: ['G.D>B'] } },
    ],
  },
};
