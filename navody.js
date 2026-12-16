// Návody v appke — OBSAH. Vykresľuje ich appNavody() v ezivnostnik.html,
// snímky a ich manifest (navody_snimky.js) vyrába dev/navody/snimky.js.
//
// Ako sa píše návod (nech ostanú zrozumiteľné aj ďalšie):
//
//  • Tri vrstvy. Modul = na čo je + zoznam úloh. Úloha = najviac 5 krokov,
//    každý jedna veta. Všetko ostatné ide do „podrobnosti" — kto ich
//    nepotrebuje, neuvidí ich.
//  • Píše sa, ČO človek chce dosiahnuť („Označiť, že faktúra je zaplatená"),
//    nie ako sa volá funkcia.
//  • Tlačidlo sa píše presne tak, ako je v appke, tučným písmom. Pole
//    `tlacidlo` nesie ten istý text a test_navody overuje, že ho appka naozaj
//    obsahuje — keď sa tlačidlo premenuje, test spadne skôr, než návod začne
//    klamať.
//  • KEĎ NÁVOD NA NIEČO ODKAZUJE, JE TO PREKLIK, nie popis cesty (Roman):
//      [[navod:modul/uloha|text]]    otvorí iný návod
//      [[app:modul|text]]            otvorí modul
//      [[app:modul#idPrvku|text]]    otvorí modul a prvok v ňom ukáže
//    Test overí, že cieľ existuje, a spadne na názve modulu bez odkazu.
//  • Tip (`tip` pri kroku alebo pri úlohe) je jedna veta, ktorá ušetrí prácu
//    alebo predíde omylu. Nie opakovanie kroku.
//  • Nesľubovať, čo appka nerobí. (Z výkazu faktúru nevystaví — preto to
//    návod hovorí priamo. Faktúru e-mailom posiela od VM, spec 161.9.)
//  • `snimka` je id scenára v dev/navody/scenare.js. Krok bez snímky sa
//    v ukážke vynechá, v zozname krokov ostane.

window.NAVODY = {
moduly: {

// ─────────────────────────────────────────────────────────────── FAKTÚRY
faktury: {
  vJednejVete: "Vystaviť faktúru, poslať ju a vidieť, kto zaplatil",
  uvod: "Tu vystavujete faktúry odberateľom a vidíte, ktoré sú zaplatené. Ak do appky nahrávate [[navod:banka/vypis|výpisy z banky]], zaplatenie sa doplní <b>samo</b>.",
  ulohy: [
    {
      id: "vystavit",
      nazov: "Vystaviť faktúru",
      kedy: "Keď ste odviedli prácu alebo predali tovar a chcete dostať zaplatené.",
      kroky: [
        { text: "Ťuknite na <b>＋ Nová faktúra</b>.", tlacidlo: "Nová faktúra", snimka: "faktury-vystavit-1" },
        { text: "Začnite písať názov alebo IČO odberateľa a vyberte ho zo zoznamu.", snimka: "faktury-vystavit-2",
          tlacidlo: "— z histórie —",
          tip: "Stačia tri znaky. Názov, IČO a adresu doplní appka z registra právnických osôb — DIČ a IČ DPH tiež, ak ich register pozná. Komu ste už fakturovali, toho vyberiete aj zo zoznamu <b>— z histórie —</b>." },
        { text: "Doplňte, čo fakturujete: popis, množstvo a cenu.", snimka: "faktury-vystavit-3",
          tlacidlo: "Pridať položku", tip: "Ďalší riadok faktúry pridáte cez <b>＋ Pridať položku</b>." },
        { text: "Ťuknite na <b>Uložiť</b>.", tlacidlo: "Uložiť", snimka: "faktury-vystavit-4" },
      ],
      tip: "Číslo faktúry a variabilný symbol vyplní appka sama — ďalšie číslo v poradí.",
      podrobnosti: [
        { nadpis: "Čo appka nekontroluje",
          html: "<p>Faktúru uloží aj bez odberateľa alebo bez položky — nezastaví vás. Pred odoslaním si preto pozrite PDF.</p>" },
        { nadpis: "QR kód na platbu",
          html: "<p>PDF faktúry nesie QR kód PAY by square, keď máte v [[app:data#set_iban|nastaveniach firmy vyplnený IBAN]]. Odberateľ ho naskenuje v bankovej aplikácii a suma aj variabilný symbol sa vyplnia samy.</p>" },
      ],
    },
    {
      id: "poslat",
      nazov: "Poslať faktúru odberateľovi",
      kedy: "Faktúra je hotová a treba ju dostať k odberateľovi.",
      kroky: [
        { text: "V riadku faktúry ťuknite na <b>⋯</b> a vyberte <b>Poslať e-mailom</b>. Skontrolujte adresu, predmet a text a ťuknite na <b>Odoslať</b>.", tlacidlo: "Poslať e-mailom" },
        { text: "Alebo ťuknite na <b>PDF</b> — stiahne sa hotová faktúra, ktorú pošlete zo svojej e-mailovej schránky ako prílohu.", tlacidlo: "PDF", snimka: "faktury-poslat-1" },
      ],
      tip: "Keď máte v [[app:data#set_iban|nastaveniach firmy IBAN]], PDF nesie QR kód — odberateľ zaplatí naskenovaním v banke.",
      podrobnosti: [
        { nadpis: "Odkiaľ e-mail odíde",
          html: "<p>Z adresy faktury@ezivnostnik.eu v mene vašej firmy; odpoveď odberateľa príde na e-mail firmy z nastavení, inak na e-mail vášho účtu. V prílohe je PDF a e-faktúra XML, keď sa dá zložiť. Pri faktúre ostane značka ✉ s dátumom a adresátom; adresa odberateľa sa zapamätá na nabudúce. Plán Free pošle 3 faktúry za deň, platené plány 30.</p>" },
        { nadpis: "Od roku 2027: e-faktúra",
          html: "<p>Platitelia DPH budú od 1. 1. 2027 posielať faktúry sieťou Peppol, nie e-mailom — [[navod:efaktury/odoslat|ako odoslať faktúru sieťou Peppol]].</p>" },
      ],
    },
    {
      id: "uhrada",
      nazov: "Označiť, že faktúra je zaplatená",
      kedy: "Peniaze prišli a appka to ešte nevie — napríklad v hotovosti.",
      kroky: [
        { text: "Pri nezaplatenej faktúre ťuknite na <b>✓</b>.", snimka: "faktury-uhrada-1" },
        { text: "Vyberte, ako peniaze prišli — kartou, prevodom alebo v hotovosti.", tlacidlo: "Ako bol doklad uhradený?", snimka: "faktury-uhrada-2" },
      ],
      tip: "Ak nahrávate [[navod:banka/vypis|výpisy z banky]], netreba nič označovať — appka platbu priradí k faktúre sama podľa sumy a variabilného symbolu. Ručne označujte len to, čo cez účet neprešlo.",
      podrobnosti: [
        { nadpis: "Viac faktúr naraz",
          html: "<p>Zaškrtnite faktúry v zozname — ukáže sa pás <b>✓ Označiť uhradené</b>.</p>" },
        { nadpis: "Označil som omylom",
          html: "<p>Pri faktúre s ručne zadanou úhradou je tlačidlo <b>✕</b>, ktoré úhradu zruší.</p>" },
      ],
    },
    {
      id: "oprava",
      nazov: "Opraviť vystavenú faktúru",
      kedy: "Odberateľ už faktúru má a treba zmeniť sumu alebo ju zrušiť.",
      kroky: [
        { text: "Pri faktúre ťuknite na <b>⋯</b>.", snimka: "faktury-oprava-1" },
        { text: "Vyberte <b>Dobropis</b> (znižuje sumu), <b>Ťarchopis</b> (zvyšuje) alebo <b>Storno</b> (ruší celú faktúru).", tlacidlo: "Dobropis", snimka: "faktury-oprava-2" },
        { text: "Appka predvyplní nový doklad s odkazom na pôvodnú faktúru. Upravte sumu a ťuknite na <b>Uložiť</b>.", snimka: "faktury-oprava-3" },
      ],
      tip: "Podobnú faktúru ako minule vytvoríte v tom istom menu cez <b>⧉ Kópia ako nová faktúra</b> — odberateľ aj položky sa prenesú.",
      podrobnosti: [
        { nadpis: "Prečo nie prepísať pôvodnú faktúru",
          html: "<p>Odberateľ má u seba pôvodnú faktúru. Keby ste ju u seba prepísali, každý z vás by mal inú. Oprava sa preto robí novým dokladom, ktorý sa na pôvodnú faktúru odvoláva.</p><p>Faktúru, ktorá [[navod:efaktury/odoslat|odišla sieťou Peppol]], appka zmeniť ani nedovolí.</p>" },
      ],
    },
    {
      id: "zaloha",
      nazov: "Pýtať zálohu vopred",
      kedy: "Chcete časť peňazí dostať skôr, než prácu odovzdáte.",
      kroky: [
        { text: "Ťuknite na <b>📄 Zálohová faktúra</b>.", tlacidlo: "Zálohová faktúra", snimka: "faktury-zaloha-1" },
        { text: "Vyplňte odberateľa a sumu zálohy a ťuknite na <b>Uložiť</b>.", snimka: "faktury-zaloha-2" },
        { text: "Keď prácu dokončíte, v časti <b>Zálohové faktúry</b> ťuknite na <b>Faktúra</b> — appka vystaví konečnú faktúru a zaplatenú zálohu v nej odpočíta.", tlacidlo: "Zálohové faktúry" },
      ],
      tip: "Časť Zálohové faktúry sa v zozname objaví, až keď prvú zálohu uložíte.",
      podrobnosti: [
        { nadpis: "Zálohová faktúra nie je daňový doklad",
          html: "<p>Je to výzva na zaplatenie. Do príjmov sa nepočíta — tie vzniknú až konečnou faktúrou.</p>" },
      ],
    },
  ],
},

// ─────────────────────────────────────────────────────────────── VÝKAZY
vykazy: {
  vJednejVete: "Zapísať odpracované dni a stiahnuť výkaz pre klienta",
  uvod: "Výkaz prác je zoznam dní a hodín, ktoré ste pre klienta odpracovali. Stiahnete ho ako Word alebo Excel a priložíte k faktúre.",
  ulohy: [
    {
      id: "novy",
      nazov: "Vyplniť výkaz prác",
      kedy: "Na konci mesiaca, keď fakturujete prácu podľa dní alebo hodín.",
      kroky: [
        { text: "Ťuknite na <b>＋ Nový výkaz</b>.", tlacidlo: "Nový výkaz", snimka: "vykazy-novy-1" },
        { text: "Vyplňte projekt a obdobie.", snimka: "vykazy-novy-2" },
        { text: "Pridávajte odpracované dni cez <b>＋ Pridať deň</b> a ťuknite na <b>Uložiť</b>.", tlacidlo: "Pridať deň", snimka: "vykazy-novy-3" },
      ],
      tip: "Máte dni v Google alebo Outlook kalendári? <b>📅 Import z kalendára</b> ich načíta zo súboru .ics, z tabuľky v Exceli alebo z CSV z Outlooku — len vyberiete, ktoré boli práca pre klienta.",
      podrobnosti: [
        { nadpis: "Kalendár e-mailom alebo z mobilu",
          html: "<p>Súbor kalendára môžete aj preposlať na adresu firmy z [[app:data#dmKarta|nastavení — Doklady e-mailom]]. V schránke dokladov ho ťuknutím na <b>Importovať →</b> otvoríte rovno v importe z kalendára; mail sa odbaví, keď výkaz uložíte. Bez počítača vám tabuľku udalostí v Exceli vytvorí Microsoft 365 Copilot (napríklad <i>„exportuj udalosti môjho kalendára za október do Excelu“</i>).</p>" },
        { nadpis: "Človekodeň podľa hodín alebo pevná sadzba",
          html: "<p>Vo výkaze si vyberiete, či sa človekodeň počíta z hodín (napr. 8 hodín = 1 deň), alebo platí pevná denná sadzba bez ohľadu na hodiny.</p>" },
        { nadpis: "Zmazať deň alebo činnosť dňa",
          html: "<p>Zaškrtnite políčko na začiatku dňa (alebo <b>Vybrať všetky dni</b>) a ťuknite na <b>🗑 Zmazať vybrané</b>. Činnosť dňa odstránite odškrtnutím políčka pred ňou — ostane prečiarknutá a dá sa vrátiť. Do výkazu sa zmeny zapíšu až tlačidlom <b>Uložiť</b>.</p>" },
      ],
    },
    {
      id: "export",
      nazov: "Stiahnuť výkaz a vyfakturovať ho",
      kedy: "Klient chce k faktúre výkaz alebo akceptačný protokol.",
      kroky: [
        { text: "Na karte výkazu ťuknite na <b>↧ Výkaz (Word)</b> alebo <b>↧ Výkaz (XLSX)</b>.", tlacidlo: "Výkaz (Word)", snimka: "vykazy-export-1" },
        { text: "Na tej istej karte ťuknite na <b>🧾 Vystaviť faktúru</b>. Appka otvorí faktúru predvyplnenú z výkazu — odberateľ, človekodne × sadzba zákazky, dátum dodania. Skontrolujte ju a uložte.", tlacidlo: "Vystaviť faktúru" },
      ],
      tip: "Na karte výkazu appka ukáže, či počet dní sedí s faktúrou za ten mesiac — preklep v počte dní tak nájdete skôr než klient.",
      podrobnosti: [
        { nadpis: "Fakturujete po polmesiacoch",
          html: "<p>V editore výkazu zmeňte <b>Obdobie do</b> (napríklad na 15. deň). Ak má výkaz dni aj po tomto dátume, appka ponúkne <b>✂ Presunúť dni … do nového výkazu</b>. Faktúra a protokol prvej časti potom nesú obdobie 1.–15. a dodanie k 15. dňu.</p>" },
        { nadpis: "Akceptačný protokol",
          html: "<p>Na karte je aj <b>↧ Akceptačný protokol (Word)</b> — potvrdenie, že klient prácu prevzal.</p>" },
        { nadpis: "Klient výkaz upravil",
          html: "<p>Upravený súbor vrátite tlačidlom <b>↥ Načítať upravený</b>.</p>" },
      ],
    },
  ],
},

// ─────────────────────────────────────────────────────────── POHĽADÁVKY
pohladavky: {
  vJednejVete: "Kto vám ešte nezaplatil a ako mu pripomenúť",
  uvod: "Pohľadávky sú faktúry, ktoré vám ešte nezaplatili. Appka ukáže, ktoré sú po splatnosti, a pripraví upomienku.",
  ulohy: [
    {
      id: "prehlad",
      nazov: "Zistiť, kto mi nezaplatil",
      kedy: "Keď na účte chýbajú peniaze, ktoré ste čakali.",
      kroky: [
        { text: "Hore vidíte, koľko vám dlhujú spolu a koľko z toho je po splatnosti.", snimka: "pohladavky-prehlad-1" },
        { text: "V zozname sú faktúry <b>po splatnosti</b> označené aj s počtom dní.", tlacidlo: "po splatnosti", snimka: "pohladavky-prehlad-2" },
      ],
      tip: "Keď appka nájde platbu vo [[navod:banka/vypis|výpise z banky]], faktúra sa označí ako uhradená sama.",
      podrobnosti: [
        { nadpis: "Čo sú záväzky",
          html: "<p>Na záložke <b>Záväzky</b> je opak — [[app:vydavky|došlé faktúry]], ktoré ešte nemáte zaplatené vy.</p>" },
      ],
    },
    {
      id: "upomienka",
      nazov: "Poslať upomienku",
      kedy: "Faktúra je po splatnosti a odberateľ mlčí.",
      kroky: [
        { text: "Pri faktúre po splatnosti ťuknite na <b>📄 Upomienka</b> — stiahne sa PDF.", tlacidlo: "Upomienka", snimka: "pohladavky-upomienka-1" },
        { text: "Pošlite ho odberateľovi. Appka si zapamätá, že ste upomínali — ďalšia bude <b>2. upomienka</b>." },
      ],
      tip: "S odberateľom máte dohodnutý odklad? Ťuknite pri faktúre na <b>🔔</b> — upomínanie sa pre ňu vypne.",
    },
  ],
},

// ───────────────────────────────────────────────────── E-FAKTÚRY PEPPOL
efaktury: {
  vJednejVete: "Posielať a prijímať faktúry sieťou Peppol",
  uvod: "Od 1. 1. 2027 sa faktúry medzi firmami posielajú sieťou <b>Peppol</b> cez digitálneho poštára. <b>Prijímať</b> ich musí každý podnikateľ, <b>posielať</b> platitelia DPH.",
  ulohy: [
    {
      id: "zapnut",
      nazov: "Zapnúť alebo vypnúť odosielanie",
      kedy: "V pláne Platiteľ DPH a Účtovník je odosielanie zapnuté od začiatku. Sem idete, len keď ho chcete vypnúť alebo znova zapnúť.",
      kroky: [
        { text: "Otvorte [[app:data#set_postar|nastavenia — kartu E-faktúry]].", tlacidlo: "E-faktúry", snimka: "efaktury-zapnut-1" },
        { text: "Zaškrtnite alebo odškrtnite <b>Odosielať faktúry sieťou Peppol</b> a nastavenia uložte.", tlacidlo: "sieťou Peppol", snimka: "efaktury-zapnut-2" },
      ],
      tip: "Voľba sa neponúkne, kým firma nemá vyplnené [[app:data#set_dic|DIČ]] — podľa neho vás sieť pozná.",
    },
    {
      id: "odoslat",
      nazov: "Odoslať faktúru sieťou Peppol",
      kedy: "Faktúra je hotová a odberateľ je v sieti Peppol.",
      kroky: [
        { text: "V [[app:faktury|zozname faktúr]] ťuknite pri faktúre na <b>📮</b>.", snimka: "efaktury-odoslat-1" },
        { text: "Appka overí, či je odberateľ v sieti a či doklad prejde kontrolou, a ukáže, čo presne sa odošle.", tlacidlo: "Odoslať sieťou Peppol", snimka: "efaktury-odoslat-2" },
        { text: "Keď všetko sedí, ťuknite na <b>📮 Odoslať</b> a počkajte na výsledok v okne.", snimka: "efaktury-odoslat-3" },
      ],
      tip: "Ak odberateľ v sieti nie je, okno to povie ešte pred odoslaním — vtedy mu [[navod:faktury/poslat|pošlite PDF ako doteraz]].",
      podrobnosti: [
        { nadpis: "Odoslanie sa nedá vrátiť",
          html: "<p>Doklad dostane odberateľ a faktúra sa v appke zamkne — opraviť ju môžete už len [[navod:faktury/oprava|dobropisom alebo ťarchopisom]].</p>" },
        { nadpis: "Odberateľ v sieti ešte nie je",
          html: "<p>Keď faktúru odošlete aj tak, poštár ju prevezme, ale odberateľovi sa nedoručí. V [[app:faktury|zozname faktúr]] má značku <b>📮⚠</b> a v [[app:efaktury|E-faktúrach]] stav <b>nedoručiteľná</b>.</p><p>Keď sa odberateľ do siete zaregistruje, ťuknite v E-faktúrach pri faktúre na <b>Odoslať znova</b> (alebo na značku 📮⚠ v zozname faktúr, prípadne v menu faktúry na <b>Odoslať znova sieťou Peppol</b>). Odíde ten istý doklad a faktúra ostáva zamknutá; predošlé odoslanie ostáva pri faktúre zapísané.</p>" },
        { nadpis: "Čo pri overení odchádza",
          html: "<p>Pri otvorení okna ide poštárovi doklad na kontrolu a DIČ odberateľa na vyhľadanie v sieti. Nikomu sa tým nedoručí — doručí sa až po stlačení <b>Odoslať</b>.</p>" },
      ],
    },
    {
      id: "prijata",
      nazov: "Zaevidovať prijatú e-faktúru",
      kedy: "Dodávateľ vám poslal faktúru sieťou Peppol.",
      kroky: [
        { text: "Otvorte [[app:efaktury|modul E-faktúry Peppol]] — appka schránku skontroluje sama. Keď doklad čakáte a nevidíte ho, ťuknite na <b>Skontrolovať schránku</b>.", tlacidlo: "Skontrolovať schránku" },
        { text: "Pri faktúre v časti <b>Prijaté zo siete</b> ťuknite na <b>Zaevidovať</b>.", tlacidlo: "Zaevidovať" },
        { text: "Appka predvyplní výdavok v tom istom okne ako pri [[navod:vydavky/fotka|doklade z fotky]]. Skontrolujte ho a ťuknite na <b>Uložiť</b>." },
      ],
      tip: "Originál e-faktúry treba uchovať 10 rokov — appka ho pri zaevidovaní uloží sama, netreba ho odkladať zvlášť.",
      podrobnosti: [
        { nadpis: "Doklad je stále „nový“",
          html: "<p>Zaevidovaný je až vtedy, keď výdavok uložíte. Kým formulár len zavriete, ostane medzi novými.</p>" },
      ],
    },
  ],
},

// ════════════════════════════════════════════════════════════════════════
// Nižšie sú vyhradené miesta pre ďalšie skupiny. Každé vlákno nahradí LEN
// riadok „// (miesto pre návody …)" vo svojej sekcii; hlavičky a čiary medzi
// sekciami ostávajú nedotknuté, aby sa vetvy zlúčili bez konfliktu.
// ════════════════════════════════════════════════════════════════════════

// ─────────────────────────────────────────────────────────────── VÝDAVKY
vydavky: {
  vJednejVete: "Zapísať, čo ste za podnikanie zaplatili, a vidieť, koľko to je",
  uvod: "Sem patria bločky, došlé faktúry aj tankovanie. Doklad stačí <b>odfotiť alebo preposlať e-mailom</b> — appka z neho vytiahne sumu aj DPH a vy údaje len skontrolujete.",
  ulohy: [
    {
      id: "fotka",
      nazov: "Zapísať bloček alebo faktúru z fotky",
      kedy: "Máte v ruke bloček alebo faktúru v PDF a nechcete ju prepisovať.",
      kroky: [
        { text: "Ťuknite na <b>🧾 Odfotiť / načítať doklad</b>.", tlacidlo: "Odfotiť / načítať doklad", snimka: "vydavky-fotka-1" },
        { text: "Vyberte <b>📷 Odfotiť bloček / doklad</b>, alebo <b>🖼 Načítať zo súboru (PDF / foto)</b>, keď doklad už máte v telefóne či počítači.", tlacidlo: "Odfotiť bloček / doklad", snimka: "vydavky-fotka-2",
          tip: "Bloček z pokladnice má QR kód — appka podľa neho načíta údaje priamo z Finančnej správy a nemusí nič čítať z fotky." },
        { text: "Appka doklad prečíta a ukáže okno <b>Skontrolujte údaje z dokladu</b>. Prejdite dodávateľa, dátum a sumy a opravte, čo nesedí.", tlacidlo: "Skontrolujte údaje z dokladu", snimka: "vydavky-fotka-3" },
        { text: "Ťuknite na <b>Uložiť</b>.", tlacidlo: "Uložiť", snimka: "vydavky-fotka-4" },
      ],
      tip: "Ak ten istý doklad už máte zapísaný, okno to povie hneď hore — <b>⚠ Tento doklad už evidujete.</b> Vtedy ho zavrite, inak sa náklad do daní započíta dvakrát.",
      podrobnosti: [
        { nadpis: "Čo appka z dokladu prečíta",
          html: "<p>Dodávateľa, IČO, IČ DPH, číslo dokladu, dátumy, sumu bez DPH, DPH a sumu spolu. Text sa rozpoznáva priamo vo vašom prehliadači — prvýkrát si appka stiahne jazykové dáta (asi 15 MB).</p><p>Rozpoznanie z fotky nie je vždy presné, preto okno s kontrolou. Keď PDF nesie e-faktúru alebo ide o bloček s QR kódom, údaje sú presné a okno to napíše.</p>" },
        { nadpis: "Prečo appka pýta IČ DPH dodávateľa",
          html: "<p>Keď je na slovenskom doklade DPH a nejde o bloček z pokladnice, appka ho bez platného IČ DPH dodávateľa neuloží — faktúra s DPH ho uvádzať má a platiteľ DPH si bez neho DPH neodpočíta. Nájdete ho na doklade, prípadne v okne pod <b>📄 Čo appka prečítala z dokladu</b>.</p>" },
        { nadpis: "Viac faktúr naraz",
          html: "<p>Viac došlých faktúr v PDF alebo XML načítate spolu cez <b>📥 Import faktúr (XML/PDF)</b>.</p>" },
        { nadpis: "Doklad sa do cloudu neuložil",
          html: "<p>Výdavok sa uloží aj tak a v zozname má pred menom dodávateľa <b>⚠</b>. Otvorte ho a ťuknite na <b>📎 Priložiť doklad</b> — alebo ťuknite na pripomienku v zvončeku.</p>" },
      ],
    },
    {
      id: "rucne",
      nazov: "Zapísať výdavok ručne",
      kedy: "Doklad nemáte po ruke na odfotenie alebo je rýchlejšie ho prepísať.",
      kroky: [
        { text: "Ťuknite na <b>＋ Nový výdavok</b>.", tlacidlo: "Nový výdavok", snimka: "vydavky-rucne-1" },
        { text: "V časti <b>Rýchle vyplnenie</b> ťuknite na to, čo ste kúpili — appka predvyplní druh dokladu aj kategóriu.", tlacidlo: "Rýchle vyplnenie", snimka: "vydavky-rucne-2" },
        { text: "Doplňte dodávateľa a v poli <b>Do čoho to patrí</b> skontrolujte kategóriu.", tlacidlo: "Do čoho to patrí", snimka: "vydavky-rucne-3",
          tip: "Dodávateľa stačí začať písať a vybrať zo zoznamu — appka doplní jeho IČO z registra, IČ DPH vtedy, keď ho register pozná." },
        { text: "Vyplňte dátum dodania a sumu a ťuknite na <b>Uložiť</b>.", snimka: "vydavky-rucne-4" },
      ],
      tip: "Nájom, energie či predplatné, ktoré chodia každý mesiac, zaškrtnite v doklade ako <b>Tento doklad mi chodí pravidelne</b> — appka vám ich potom pripomenie pod <b>🔁 Opakované</b>.",
      podrobnosti: [
        { nadpis: "Kategória a daň",
          html: "<p>Kategória rozhoduje, či výdavok zníži daň. <b>Súkromná spotreba</b> je pre nákupy pre seba či rodinu a <b>Neovplyvňuje základ dane</b> pre pohostenie klienta (reprezentáciu), splátky istiny úveru či prevody medzi vlastnými účtami. Ani jedna do daní nevstupuje a DPH z nich si neodpočítate. Líšia sa pri službe zo zahraničia: pri reprezentácii (a pri prenose daňovej povinnosti) daň zaplatiť treba, len odpočet k nej nie je; súkromná služba zo zahraničia sa nesamozdaňuje. Ostatné bežné kategórie daň znižujú.</p><p>Vlastnú kategóriu pridať nejde, zoznam je pevný.</p>" },
        { nadpis: "Vec používate aj súkromne",
          html: "<p>Pri bežných kategóriách je vo formulári pole <b>Koľko z toho je na podnikanie</b>. Zadajte len podnikateľskú časť — do daní appka započíta len tú. Tankovanie a doklady k osobnému autu majú vlastné pravidlá.</p>" },
        { nadpis: "Odvody a preddavky",
          html: "<p>Preddavky na zdravotné a sociálne poistenie a platby dane zapisujete tiež sem, s kategóriou podľa platby. V prehľade sú na dlaždici <b>Odvody a dane</b>, mimo súčtu výdavkov.</p>" },
        { nadpis: "Kúpili ste vec, ktorá poslúži roky",
          html: "<p>Počítač, auto či stroj po uložení výdavku zaraďte do majetku — [[navod:majetok/zaradit|ako zaradiť kúpu do majetku]].</p>" },
      ],
    },
    {
      id: "email",
      nazov: "Posielať doklady e-mailom",
      kedy: "Dodávateľ vám faktúru posiela e-mailom a nechcete ju sťahovať a nahrávať.",
      kroky: [
        { text: "Ťuknite na <b>🧾 Odfotiť / načítať doklad</b> a vyberte <b>📨 Doklady e-mailom</b>.", tlacidlo: "Doklady e-mailom", snimka: "vydavky-email-1" },
        { text: "Skopírujte adresu z poľa <b>Vaša prijímacia adresa</b> a faktúry na ňu preposielajte.", tlacidlo: "Vaša prijímacia adresa" },
        { text: "Keď doklad príde, v tom istom okne pri ňom ťuknite na <b>Spracovať →</b>.", tlacidlo: "Spracovať →" },
        { text: "Skontrolujte údaje a ťuknite na <b>Uložiť</b>. Ak doklad už evidujete, okno to povie hneď hore.", tlacidlo: "Tento doklad už evidujete", snimka: "vydavky-email-4" },
      ],
      tip: "Koľko dokladov čaká, ukazuje číslo pri <b>📨 Doklady e-mailom</b>. Adresu si uložte medzi kontakty — preposlať faktúru je potom otázka pár ťuknutí.",
      podrobnosti: [
        { nadpis: "Funguje po prihlásení",
          html: "<p>Doklady e-mailom potrebujú účet v cloude. V ukážkovom režime appka namiesto okna ukáže upozornenie. Adresu nájdete aj v [[app:data#dmKarta|nastaveniach]].</p>" },
        { nadpis: "Kto môže na adresu posielať",
          html: "<p>Ktokoľvek. Odosielateľa, od ktorého nič nechcete, zablokujete v tom istom okne cez <b>🚫 Blokované adresy</b>. Adresa na posta.ezivnostnik.eu je pevná — vznikla z mena pred @ v prihlasovacom e-maile vlastníka firmy. Staršia adresa (…@tolapnal.resend.app) funguje ďalej; keď unikne, <b>↻ Vymeniť starú adresu</b> ju nahradí inou.</p>" },
        { nadpis: "Ako appka pozná, že doklad už máte",
          html: "<p>Rovnaké číslo dokladu, alebo rovnaká suma aj dátum od toho istého dodávateľa. Pri preposlaných faktúrach sa to stáva ľahko — napríklad keď ste ju predtým už odfotili.</p>" },
        { nadpis: "Výpis z banky e-mailom",
          html: "<p>Na adresu môžete poslať aj výpis z účtu. Pri ňom je namiesto <b>Spracovať →</b> tlačidlo <b>Importovať →</b> — [[navod:banka/email|ako posielať výpisy e-mailom]].</p>" },
      ],
    },
    {
      id: "uhrada",
      nazov: "Označiť, že výdavok je zaplatený",
      kedy: "Zaplatili ste v hotovosti alebo appka platbu vo výpise nenašla.",
      kroky: [
        { text: "Pri nezaplatenom výdavku ťuknite na <b>✓</b>.", snimka: "vydavky-uhrada-1" },
        { text: "Vyberte, ako ste platili — kartou, prevodom, v hotovosti alebo inak.", tlacidlo: "Ako bol doklad uhradený?", snimka: "vydavky-uhrada-2",
          tip: "Pri karte a prevode appka ešte počká na výpis z banky a úhradu podľa neho overí; hotovosť ostane potvrdená ručne." },
      ],
      tip: "Ak nahrávate [[navod:banka/vypis|výpisy z banky]], platbu k výdavku appka priradí sama, keď je zhoda jednoznačná. Ručne označujte hlavne hotovosť.",
      podrobnosti: [
        { nadpis: "Čo znamenajú značky v stĺpci Stav",
          html: "<p>○ neuhradené · ◐ potvrdené ručne · ● overené výpisom · ◑ čiastočne uhradené · ✕ výpis úhradu nepotvrdzuje. Ťuknutím na značku (okrem ●) priradíte platbu z banky ručne — [[navod:banka/rucne|ako priradiť platbu k dokladu]].</p>" },
        { nadpis: "Viac výdavkov naraz",
          html: "<p>Zaškrtnite výdavky v zozname — ukáže sa pás <b>✓ Označiť uhradené</b>.</p>" },
        { nadpis: "Označil som omylom",
          html: "<p>Pri ručne potvrdenom výdavku je v riadku tlačidlo <b>✕</b>, ktoré úhradu zruší.</p>" },
        { nadpis: "Komu ešte dlžím",
          html: "<p>Nezaplatené došlé faktúry nájdete v pohľadávkach na záložke <b>Záväzky</b> — [[navod:pohladavky/prehlad|ako zistiť, kto komu dlží]].</p>" },
      ],
    },
    {
      id: "prehlad",
      nazov: "Zistiť, koľko som minul za mesiac alebo rok",
      kedy: "Chcete vedieť, koľko ste minuli, alebo kontrolujete podklady k DPH.",
      kroky: [
        { text: "Hore vidíte výdavky bez DPH, pod nimi tú istú sumu s DPH a vedľa DPH na odpočet (ak ste platiteľ DPH).", snimka: "vydavky-prehlad-1" },
        { text: "Nad zoznamom vyberte rok a mesiac — predvolený je <b>celý rok</b>.", tlacidlo: "celý rok", snimka: "vydavky-prehlad-2" },
        { text: "V treťom výbere určte, podľa ktorého dátumu sa výdavky zaraďujú — predvolené je <b>podľa obdobia dane</b>.", tlacidlo: "podľa obdobia dane", snimka: "vydavky-prehlad-3",
          tip: "Pri kontrole DPH prepnite na <b>podľa dátumu dodania</b> — tak sa doklady zaraďujú do DPH." },
      ],
      tip: "Hľadáte konkrétny doklad? Do poľa s lupou napíšte partnera, číslo, popis alebo sumu.",
      podrobnosti: [
        { nadpis: "Tri dátumy, tri otázky",
          html: "<p><b>podľa obdobia dane</b> — mesiac, v ktorom ste doklad zaplatili; kým zaplatený nie je, mesiac dokladu. Tak appka počíta daň z príjmov a na to sedia súčty hore.</p><p><b>podľa dátumu dodania</b> — obdobie DPH, podľa neho sa kontroluje priznanie k DPH a kontrolný výkaz.</p><p><b>podľa dátumu úhrady</b> — len zaplatené doklady. Nezaplatené tu nie sú, v tom období peniaze neodišli.</p><p>Pri dodaní a úhrade idú súčty hore za zobrazené doklady, nie za základ dane.</p>" },
        { nadpis: "Prečo odvody nie sú vo výdavkoch",
          html: "<p>Preddavky na poistné a platby dane sú na dlaždici <b>Odvody a dane</b>, mimo súčtu výdavkov. Do dane vstupujú inou cestou než bežný nákup — keby boli aj medzi výdavkami, poistné by sa odpočítalo dvakrát.</p>" },
      ],
    },
  ],
},
// ───────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────── BANKA
banka: {
  vJednejVete: "Nahrať výpis z účtu a priradiť platby k dokladom",
  uvod: "Sem nahrávate výpisy z podnikateľského účtu. Appka z nich vezme pohyby a priradí platby k [[app:faktury|faktúram]] a [[app:vydavky|výdavkom]] tam, kde je zhoda jasná. Zvyšok nechá na vás — v zozname je podfarbený ako <b>nespárované</b>.",
  ulohy: [
    {
      id: "vypis",
      nazov: "Nahrať výpis z banky",
      kedy: "Keď banka vystaví mesačný výpis, alebo keď chcete mať platby v appke aktuálne.",
      kroky: [
        { text: "V internet bankingu si stiahnite výpis vo formáte <b>XML</b> (SEPA, camt.053). Býva vedľa PDF, niekedy zabalený v ZIP." },
        { text: "Ťuknite na <b>📥 Import výpisu</b> a vyberte stiahnutý súbor.", tlacidlo: "Import výpisu", snimka: "banka-vypis-1" },
        { text: "Appka povie, koľko pohybov pridala a koľko platieb rovno priradila k dokladom." },
        { text: "Čo sa nepriradilo, [[navod:banka/rucne|priradíte ručne]] alebo [[navod:banka/bez-dokladu|vybavíte bez dokladu]]." },
      ],
      tip: "Ten istý výpis nahratý druhýkrát nič nezdvojí — appka pozná pohyby, ktoré už má, a pridá len nové.",
      podrobnosti: [
        { nadpis: "Banka dáva len PDF",
          html: "<p>PDF výpis appka načíta z Prima banky a Tatra banky. Pri ostatných bankách hľadajte v internet bankingu export označený „XML“, „SEPA“ alebo „camt.053“ — býva pri výpise hneď vedľa PDF.</p>" },
        { nadpis: "Výpis v zaheslovanom ZIP",
          html: "<p>Appka sa na heslo opýta. Heslo posiela banka, zvyčajne v sprievodnom e-maile. Keď sedí, ponúkne, že si ho zapamätá — len na tomto zariadení, do cloudu sa neposiela.</p>" },
        { nadpis: "Plán Free",
          html: "<p>Vo Free sú tri importy výpisu. Počíta sa len import, ktorý niečo pridal — omylom znova nahratý výpis limit neminie.</p>" },
      ],
    },
    {
      id: "email",
      nazov: "Posielať výpisy e-mailom",
      kedy: "Banka vám výpis posiela e-mailom a nechcete ho sťahovať a nahrávať ručne.",
      kroky: [
        { text: "V [[app:data#dmKarta|nastaveniach — Doklady e-mailom]] skopírujte svoju prijímaciu adresu." },
        { text: "Prepošlite na ňu e-mail s výpisom v prílohe (XML alebo ZIP)." },
        { text: "Ťuknite na <b>📨 Schránka dokladov</b> a pri výpise s ikonou 🏦 na <b>Importovať →</b>.", tlacidlo: "Importovať →" },
      ],
      tip: "ZIP appka spozná ako výpis vždy, XML len keď má v názve dlhé číslo, aké dáva banka — súbor preto nepremenúvajte.",
      podrobnosti: [
        { nadpis: "Nič sa nezapíše samo",
          html: "<p>Výpis čaká v schránke, kým ho neimportujete. Import ide tou istou cestou ako zo súboru — rovnaká kontrola, či pohyby už nemáte, aj rovnaký limit plánu.</p>" },
        { nadpis: "Potvrdenia o platbách z internet bankingu",
          html: "<p>Prepošlite aj e-maily, ktorými banka hlási jednotlivé platby. V schránke sú v časti <b>Pohyby na účte</b> a do Banky ich dostanete tlačidlom <b>Pridať</b>. V zozname pohybov majú značku ✉ — mesačný výpis ich neskôr nahradí.</p>" },
        { nadpis: "V ukážkovej firme to nejde",
          html: "<p>Schránka dokladov funguje len s vlastným účtom, nie v ukážke.</p>" },
        { nadpis: "Adresa je tá istá ako na doklady",
          html: "<p>Na výpisy aj na faktúry od dodávateľov máte jednu adresu a jednu schránku. Blokovanie odosielateľov a novú adresu opisuje [[navod:vydavky/email|návod k dokladom e-mailom]].</p>" },
      ],
    },
    {
      id: "automat",
      nazov: "Skontrolovať, čo appka priradila sama",
      kedy: "Zvonček hlási, že appka priradila platby k dokladom.",
      kroky: [
        { text: "Ťuknite na <b>🔔</b>.", snimka: "banka-automat-1" },
        { text: "Ťuknite na upozornenie <b>Priradených … platieb</b>.", tlacidlo: "Priradených", snimka: "banka-automat-2" },
        { text: "Banka ukáže presne tieto platby. Celý zoznam vrátite tlačidlom <b>Zobraziť celý zoznam</b>.", tlacidlo: "Zobraziť celý zoznam", snimka: "banka-automat-3" },
        { text: "Ak priradenie nesedí, ťuknite na platbu a pri doklade na <b>odobrať</b>.", tlacidlo: "odobrať", snimka: "banka-automat-4",
          tip: "Priradenie, ktoré odoberiete, už appka tej platbe sama nevráti." },
      ],
      tip: "Appka priradí platbu sama, len keď jeden doklad vychádza jasne najlepšie. Keď sedia dva podobne, nechá výber na vás.",
      podrobnosti: [
        { nadpis: "Podľa čoho appka páruje",
          html: "<p>Prijatú platbu s variabilným symbolom priradí rovno k faktúre s tým číslom.</p><p>Inak porovná doklady podľa <b>sumy</b>, <b>variabilného symbolu</b>, <b>čísla účtu</b>, <b>partnera</b> a <b>vzdialenosti dátumov</b>. Sama priradí len vtedy, keď sedí suma a k nej ešte niečo silné, dátumy nie sú ďaleko od seba a žiadny iný doklad nevychádza podobne. Napríklad dve rovnaké mesačné faktúry od toho istého dodávateľa nechá na vás.</p>" },
        { nadpis: "Kedy appka páruje",
          html: "<p>Pri importe výpisu, pri otvorení appky a pri uložení nového dokladu — ten si nájde svoju platbu, ak už je vo výpise.</p>" },
      ],
    },
    {
      id: "rucne",
      nazov: "Priradiť platbu k dokladu ručne",
      kedy: "Platba ostala nespárovaná, hoci doklad k nej máte.",
      kroky: [
        { text: "Ťuknite na <b>Nespárované</b>.", tlacidlo: "Nespárované", snimka: "banka-rucne-1" },
        { text: "Ťuknite na platbu v zozname.", snimka: "banka-rucne-2" },
        { text: "Ťuknite na doklad, ktorý bol touto platbou zaplatený. Ten, ktorý appka odporúča, má ⭐.", tlacidlo: "Ťuknite na doklad", snimka: "banka-rucne-3",
          tip: "Pri každom doklade appka píše, čo sedí — suma, VS, partner, dátum —, takže vidíte, prečo ho ponúka." },
      ],
      tip: "Na počítači je pohodlnejšia záložka <b>Párovanie</b>: platby a doklady v dvoch stĺpcoch. <b>⇄ Otočiť</b> prehodí smer — vyberiete doklad a hľadáte platbu.",
      podrobnosti: [
        { nadpis: "Jedna platba za viac dokladov",
          html: "<p>Po priradení prvého dokladu appka povie, koľko z platby ešte ostáva. Ťuknite na ďalší doklad.</p>" },
        { nadpis: "Doklad v ponuke nie je",
          html: "<p>Appka ponúka doklady, pri ktorých sedí suma alebo variabilný symbol, prípadne partner s dátumom do 30 dní. Zaplatené doklady vynecháva.</p><p>Ak doklad chýba, skontrolujte jeho sumu a dátum. Alebo ho nájdite vo [[app:faktury|faktúrach]] či [[app:vydavky|výdavkoch]] a ťuknite na jeho stav úhrady — appka ukáže platby, ktoré k nemu sedia.</p><p>Keď doklad v appke ešte vôbec nie je, najprv ho [[navod:vydavky/rucne|zapíšte]].</p>" },
        { nadpis: "Priradil som omylom",
          html: "<p>V okne platby je pod <b>Touto platbou máte zaplatené</b> pri každom doklade <b>odobrať</b>. Platba sa vráti medzi nespárované.</p>" },
      ],
    },
    {
      id: "bez-dokladu",
      nazov: "Vybaviť platbu, ku ktorej doklad nie je",
      kedy: "Bankový poplatok, odvody, daň alebo súkromná platba — nič, k čomu máte faktúru.",
      kroky: [
        { text: "Ťuknite na platbu v zozname." },
        { text: "Výdavok podnikania bez faktúry? Ťuknite na <b>+ Vytvoriť výdavok z platby</b> — appka založí interný doklad a rovno ho priradí.", tlacidlo: "Vytvoriť výdavok z platby", snimka: "banka-bez-dokladu-1",
          tip: "Interný doklad je bez DPH. Keď k platbe máte faktúru s DPH, zvoľte radšej <b>✎ Výdavok s DPH…</b>." },
        { text: "Súkromná platba? Ťuknite na <b>🗄 Skryť pohyb</b> — zmizne z nespárovaných aj zo súčtov.", tlacidlo: "Skryť pohyb", snimka: "banka-bez-dokladu-2" },
        { text: "Opakuje sa to s tou istou protistranou? Ťuknite na <b>⊘ Vždy ignorovať takéto pohyby</b>.", tlacidlo: "Vždy ignorovať takéto pohyby", snimka: "banka-bez-dokladu-3" },
      ],
      tip: "Vklady a prevody zo súkromného účtu vybavíte naraz: dole v časti <b>Pravidlá ignorovania</b> pridajte jeho číslo cez <b>+ IBAN</b>.",
      podrobnosti: [
        { nadpis: "Kde nájdem skryté a ignorované",
          html: "<p>Nad zoznamom pribudnú filtre <b>⊘ ignorované</b> a <b>🗄 skryté</b>. Skrytú platbu vrátite v jej okne tlačidlom <b>↺ Obnoviť pohyb</b>. Pravidlo zmažete v časti <b>Pravidlá ignorovania</b> krížikom pri ňom.</p>" },
        { nadpis: "Skrytie zruší priradenie",
          html: "<p>Ak mala platba priradený doklad, skrytím sa priradenie zruší. Appka sa predtým opýta.</p>" },
        { nadpis: "Ako funguje „Vždy ignorovať“",
          html: "<p>Pridá pravidlo s názvom protistrany. Ignorovať sa budú všetky platby, v ktorých názve alebo popise sa ten text objaví — aj budúce.</p>" },
      ],
    },
    {
      id: "prehlad",
      nazov: "Pozrieť, koľko prišlo a odišlo a či nechýba výpis",
      kedy: "Pred daňovým priznaním, alebo keď chcete vedieť, ako na tom účet je.",
      kroky: [
        { text: "Hore vidíte príjmy, výdaje, saldo a koľko platieb je spárovaných. Pod tým je súhrn po mesiacoch.", snimka: "banka-prehlad-1" },
        { text: "Príjmy a výdaje v dvoch stĺpcoch ukáže <b>⇄ vedľa seba</b>.", tlacidlo: "vedľa seba", snimka: "banka-prehlad-2" },
        { text: "Dole v časti <b>Pokrytie výpismi</b> appka upozorní, ak medzi nahratými výpismi chýba mesiac.", tlacidlo: "Pokrytie výpismi", snimka: "banka-prehlad-3" },
      ],
      tip: "V platenom pláne overí, či nechýba jediná platba, [[navod:knihy/dennik|peňažný denník]] — porovná zostatky, ktoré hlási banka, so súčtom pohybov.",
      podrobnosti: [
        { nadpis: "Prečo niektoré platby v súčtoch nie sú",
          html: "<p>Súčty sú bez skrytých a ignorovaných platieb. Appka to pod nimi napíše a odkazom <b>zobraziť</b> ich ukáže.</p>" },
        { nadpis: "Zoznam nahratých výpisov",
          html: "<p>Je v časti <b>Pokrytie výpismi</b> pod <b>Nahraté výpisy</b>. Pôvodný súbor stiahnete tlačidlom <b>⬇</b>, ak sa uchoval.</p>" },
      ],
    },
  ],
},
// ───────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────── PODANIA
dph: {
  vJednejVete: "Pripraviť kontrolný výkaz a priznanie k DPH na nahratie na portál",
  uvod: "Appka z vašich faktúr a výdavkov zostaví kontrolný výkaz a priznanie k DPH ako súbory XML. <b>Podávate ich sami</b> — nahráte ich na portál Finančnej správy. Za správnosť zodpovedá platiteľ.",
  ulohy: [
    {
      id: "podat",
      nazov: "Pripraviť kontrolný výkaz a priznanie k DPH",
      kedy: "Po skončení mesiaca alebo štvrťroka, keď máte zapísané faktúry aj výdavky.",
      kroky: [
        { text: "Na záložke <b>🧾 Kontrolný výkaz a priznanie</b> vyberte obdobie.", tlacidlo: "Kontrolný výkaz a priznanie", snimka: "dph-podat-1",
          tip: "Ak podávate štvrťročne, vo výbere pri obdobiach prepnite na <b>štvrťročný platiteľ</b>." },
        { text: "Prejdite rámček <b>Skontrolujte pred podaním</b> a opravte, čo appka našla.", tlacidlo: "Skontrolujte pred podaním", snimka: "dph-podat-2",
          tip: "Chýbajúce IČ DPH dodávateľov doplníte naraz tlačidlom <b>✨ Doplniť chýbajúce IČ DPH</b> — z uložených partnerov alebo z registra." },
        { text: "Ťuknite na <b>↧ Kontrolný výkaz (XML)</b>.", tlacidlo: "Kontrolný výkaz (XML)", snimka: "dph-podat-3" },
        { text: "Appka podanie ešte raz skontroluje. Keď niečo nájde, ukáže to v okne — súbor stiahnete potvrdením, alebo okno zatvoríte a doklad opravíte.", tlacidlo: "Kontrola pred podaním", snimka: "dph-podat-4" },
        { text: "Rovnako stiahnite <b>↧ Priznanie DPH (XML)</b> a oba súbory nahrajte na portál Finančnej správy.", tlacidlo: "Priznanie DPH (XML)", snimka: "dph-podat-5" },
      ],
      tip: "Vedľa voľby <b>Druh podania</b> appka ukazuje, koľko dní ostáva do termínu — 25. dňa po skončení obdobia, pri víkende alebo sviatku najbližšieho pracovného dňa.",
      podrobnosti: [
        { nadpis: "Appka za vás nepodáva",
          html: "<p>Stiahnutie súboru nie je podanie. Súbory nahráte na portáli Finančnej správy a potvrdenie o podaní nájdete v schránke na portáli.</p><p>Kópiu každého stiahnutého súboru si appka odloží na záložku <b>📁 Odoslané podania</b>.</p>" },
        { nadpis: "Kedy súbor nevznikne",
          html: "<p>Keď doklad nemá číslo, dátum alebo číslo opravovanej faktúry, ktoré tlačivo vyžaduje, okno napíše <b>Podanie sa nedá vygenerovať</b> — portál by taký súbor odmietol. Údaj doplňte cez <b>Opraviť doklad</b> a skúste znova.</p><p>Súbor nevznikne ani vtedy, keď firme chýba IČ DPH, názov alebo adresa — [[navod:dph/udaje|ako ich doplniť]].</p>" },
        { nadpis: "Náhľad pred podaním",
          html: "<p><b>▦ Náhľad pred podaním</b> ukáže výkaz aj priznanie v podobe tlačiva. Je to náhľad na kontrolu, nie oficiálne tlačivo.</p>" },
      ],
    },
    {
      id: "udaje",
      nazov: "Doplniť údaje firmy, bez ktorých súbor nevznikne",
      kedy: "Raz, pred prvým podaním — alebo keď kontrola pred podaním ukáže tlačidlo Doplniť v Nastaveniach.",
      kroky: [
        { text: "V [[app:data#set_adresa|nastaveniach firmy]] vyplňte adresu v tvare <b>Ulica číslo, PSČ Obec</b>.", snimka: "dph-udaje-1",
          tip: "Z tohto jedného riadku appka berie do XML ulicu (pred prvou čiarkou) a PSČ s obcou (za poslednou čiarkou)." },
        { text: "Vyberte [[app:data#set_danovyUrad|daňový úrad]] — krajský úrad podľa sídla.", tlacidlo: "Daňový úrad", snimka: "dph-udaje-2",
          tip: "Ponuka je číselník Finančnej správy. Pracovisko (napr. Senec, Pezinok) v nej nie je — patrí pod krajský úrad. Kontrolný výkaz sa stiahne aj bez úradu, priznanie k DPH a súhrnný výkaz nie." },
        { text: "Ťuknite na <b>Uložiť všetky nastavenia</b>.", tlacidlo: "Uložiť všetky nastavenia" },
      ],
      tip: "IČ DPH, názov firmy, ulicu, obec a PSČ appka overí pred každým stiahnutím — keď niečo chýba, povie čo a tlačidlom Doplniť v Nastaveniach otvorí rovno to pole.",
      podrobnosti: [
        { nadpis: "Ostatné údaje firmy",
          html: "<p>Tu sú len údaje, ktoré potrebujú podania k DPH. Doplnenie z registra, IBAN a ostatné opisuje [[navod:data/firma|návod k údajom firmy]].</p>" },
        { nadpis: "DIČ",
          html: "<p>Do priznania k DPH appka zapisuje aj [[app:data#set_dic|DIČ]]. Bez neho priznanie nestiahne a napíše, že chýba. Kontrolný a súhrnný výkaz ho nepotrebujú.</p>" },
        { nadpis: "Prečo si appka nič nedomýšľa",
          html: "<p>Údaje idú do dokumentu pre štát. Prázdne pole portál odmietne nahlas, cudzí údaj by prešiel ticho — preto appka chýbajúci údaj nedopĺňa.</p>" },
      ],
    },
    {
      id: "oprava",
      nazov: "Opraviť výkaz, ktorý ste už podali",
      kedy: "Po podaní ste v tom istom období zmenili alebo pridali doklad.",
      kroky: [
        { text: "Vyberte to isté obdobie — appka napíše, že sa doklady od posledného exportu zmenili.", tlacidlo: "Doklady sa od posledného exportu" },
        { text: "Pri <b>Druh podania</b> vyberte <b>Opravný</b> alebo <b>Dodatočný</b>.", tlacidlo: "Opravný", snimka: "dph-oprava-1",
          tip: "Keď termín uplynul, appka to aj s dátumom napíše pri druhu podania." },
        { text: "Stiahnite výkaz aj priznanie znova a nahrajte ich na portál Finančnej správy." },
      ],
      tip: "Podaný mesiac si [[navod:uzavierka/mesiac|uzavrite]] — doklad sa doňho potom omylom neuloží.",
      podrobnosti: [
        { nadpis: "Ako voľby opisuje appka",
          html: "<p><b>Riadny</b> — podávate prvýkrát za toto obdobie. <b>Opravný</b> — už ste podali, ale ešte je pred 25.; nahradí pôvodné podanie celé. <b>Dodatočný</b> — lehota už uplynula; pošle sa len to, čo sa zmenilo.</p>" },
      ],
    },
    {
      id: "suhrnny",
      nazov: "Podať súhrnný výkaz za dodania do EÚ",
      kedy: "Fakturovali ste tovar alebo službu firme s IČ DPH v inej krajine EÚ.",
      kroky: [
        { text: "Vo [[app:faktury|faktúre]] vyberte <b>Druh plnenia</b> „Dodanie tovaru do EÚ“ alebo „Služba pre firmu v EÚ“.", tlacidlo: "Druh plnenia" },
        { text: "Tu sa potom objaví záložka <b>⇄ Súhrnný výkaz</b> — vyberte obdobie a skontrolujte IČ DPH odberateľov.", tlacidlo: "Súhrnný výkaz" },
        { text: "Ťuknite na <b>↧ Súhrnný výkaz (XML)</b> a súbor nahrajte na portál Finančnej správy.", tlacidlo: "Súhrnný výkaz (XML)" },
      ],
      tip: "Kým nemáte faktúru s dodaním do EÚ, záložka sa neukazuje — za obdobie bez takého dodania sa súhrnný výkaz nepodáva.",
      podrobnosti: [
        { nadpis: "Vlastné obdobie",
          html: "<p>Súhrnný výkaz má vlastný výber <b>štvrťročne</b> / <b>mesačne</b>, nezávislý od obdobia DPH. Keď hodnota tovaru dodaného do EÚ prekročí limit, appka upozorní, že štvrťročné podávanie už použiť nemôžete.</p>" },
      ],
    },
    {
      id: "odlozit",
      nazov: "Zistiť, koľko si odložiť na dane a odvody",
      kedy: "Priebežne počas roka, aby vás priznanie neprekvapilo.",
      kroky: [
        { text: "Otvorte záložku <b>💶 Dane a odvody</b>.", tlacidlo: "Dane a odvody", snimka: "dph-odlozit-1" },
        { text: "Riadok <b>Odložiť na dane a odvody</b> je odhad z doterajších príjmov, výdavkov a zaplatených preddavkov.", tlacidlo: "Odložiť na dane a odvody", snimka: "dph-odlozit-2" },
      ],
      tip: "Daň sa tu počíta bez nezdaniteľnej časti — tá sa uplatní až v priznaní, takže skutočná daň býva nižšia.",
      podrobnosti: [
        { nadpis: "Daň z motorových vozidiel",
          html: "<p>Na tej istej záložke ju appka vypočíta — tlačidlo <b>＋ Pridať vozidlo a vypočítať daň</b>.</p>" },
      ],
    },
  ],
},

priznania: {
  vJednejVete: "Načítať podané priznania a porovnať roky vedľa seba",
  uvod: "Sem nahráte daňové priznania, ktoré ste už podali, a appka ich postaví vedľa seba spolu s odhadom tohto roka. Nič tu nepočíta do priznania ani nepodáva — je to prehľad.",
  ulohy: [
    {
      id: "nacitat",
      nazov: "Načítať podané priznanie",
      kedy: "Máte z portálu Finančnej správy XML súbor priznania typu B za niektorý rok.",
      kroky: [
        { text: "Ťuknite na <b>↥ Načítať priznanie (XML)</b>.", tlacidlo: "Načítať priznanie (XML)", snimka: "priznania-nacitat-1" },
        { text: "Vyberte súbor — appka napíše, za ktorý rok priznanie načítala a s akými príjmami." },
      ],
      tip: "Appka berie len XML priznania fyzickej osoby typu B, nie PDF. Iné XML, napríklad priznanie k DPH, odmietne.",
      podrobnosti: [
        { nadpis: "Ten istý rok druhýkrát",
          html: "<p>Keď je priznanie za ten rok už načítané, appka sa spýta, či ho má novým súborom nahradiť. Načítané priznanie odstránite tlačidlom <b>✕</b> v zozname načítaných priznaní.</p>" },
      ],
    },
    {
      id: "porovnat",
      nazov: "Porovnať roky",
      kedy: "Chcete vidieť, ako sa menili príjmy, výdavky, daň a odvody.",
      kroky: [
        { text: "V tabuľke <b>Porovnanie rokov</b> sú načítané roky vedľa seba.", tlacidlo: "Porovnanie rokov", snimka: "priznania-porovnat-1" },
        { text: "Stĺpec tohto roka je označený <b>(odhad)</b> — appka ho dopočíta z doterajších mesiacov na celý rok." },
      ],
      tip: "Pri načítanom roku otvorí <b>▦ formulár</b> priznanie v podobe tlačiva.",
      podrobnosti: [
        { nadpis: "Odhad nie je priznanie",
          html: "<p>Stĺpec s odhadom slúži na orientáciu. Appka pri ňom píše, že nenahrádza priznanie ani daňového poradcu.</p>" },
        { nadpis: "Archív vygenerovaných podaní",
          html: "<p>Návrhy stiahnuté zo [[navod:priznanieB/vyplnit|sprievodcu priznaním B]] sú tu tiež a znova ich stiahnete cez <b>↧ XML</b>. Nie sú potvrdením o podaní.</p>" },
      ],
    },
  ],
},

priznanieB: {
  vJednejVete: "Pripraviť návrh priznania typu B a stiahnuť ho ako XML",
  uvod: "Sprievodca v štyroch krokoch zostaví z vašej evidencie návrh daňového priznania fyzickej osoby typu B. Na konci stiahnete XML, ktoré <b>skontrolujete a podáte sami</b> cez portál Finančnej správy.",
  ulohy: [
    {
      id: "vyplnit",
      nazov: "Pripraviť priznanie typu B",
      kedy: "Po skončení roka, keď máte zapísané faktúry, výdavky a platby.",
      kroky: [
        { text: "Vyberte rok a začnite krokom <b>1. Príjmy a výdavky</b>.", tlacidlo: "Príjmy a výdavky", snimka: "priznanieB-vyplnit-1" },
        { text: "Vyberte <b>Spôsob výdavkov</b> — skutočné alebo paušálne.", tlacidlo: "Spôsob výdavkov", snimka: "priznanieB-vyplnit-2",
          tip: "Príjmy, výdavky aj zaplatené odvody appka doplní z evidencie. Ručne sa píšu len príjmy mimo živnosti — zo zamestnania, z prenájmu a podobne. Spôsob výdavkov platí pre vybraný rok a je to ten istý výber ako v nastaveniach." },
        { text: "Prejdite kroky tlačidlom <b>Pokračovať →</b> a doplňte, čo sa vás týka, napríklad deti.", tlacidlo: "Pokračovať", snimka: "priznanieB-vyplnit-3" },
        { text: "V kroku <b>4. Zhrnutie</b> doplňte <b>Údaje o daňovníkovi</b> a prejdite <b>Kontroly priznania</b>.", tlacidlo: "Kontroly priznania", snimka: "priznanieB-vyplnit-4" },
        { text: "Ťuknite na <b>↧ Exportovať XML</b> a súbor po kontrole podajte cez portál Finančnej správy.", tlacidlo: "Exportovať XML", snimka: "priznanieB-vyplnit-5" },
      ],
      tip: "Nad krokmi je <b>Ročná kontrola</b> — nálezy naprieč celou evidenciou. Pozrite si ju skôr, než priznanie stiahnete.",
      podrobnosti: [
        { nadpis: "Appka za vás nepodáva",
          html: "<p>Stiahnutý súbor je návrh. Appka pri stiahnutí píše, že ho treba skontrolovať, podať cez portál Finančnej správy a že nenahrádza daňového poradcu.</p><p>Stiahnuté návrhy nájdete aj v [[navod:priznania/porovnat|archíve priznaní]].</p>" },
        { nadpis: "Osobné údaje v súbore",
          html: "<p>Meno, priezvisko a kód SK NACE s hlavnou činnosťou vyplníte v kroku <b>4. Zhrnutie</b> v časti <b>Údaje o daňovníkovi</b>. Kód SK NACE a činnosť sa zapisujú na každý rok zvlášť. DIČ appka berie z nastavení firmy.</p><p>Dátum narodenia appka nepýta. Riadok 02 vypĺňa len daňovník, ktorý nemá DIČ ani rodné číslo.</p>" },
        { nadpis: "Blokujúce kontroly",
          html: "<p>Keď kontroly našli niečo označené ⛔, appka sa pred stiahnutím spýta, či exportovať aj tak. Nie je to zámok.</p>" },
        { nadpis: "Opravné a dodatočné priznanie",
          html: "<p>V kroku <b>4. Zhrnutie</b> v časti <b>Druh priznania</b> vyberiete riadne, opravné alebo dodatočné. Opravné sa podáva pred uplynutím lehoty a je to celé priznanie znova.</p><p>Dodatočné sa podáva po lehote. Appka si vypýta dátum zistenia a čísla z pôvodného priznania a dopočíta rozdiely v X. oddiele. Ak malo pôvodné priznanie bonus na poukázanie (r. 121), riadky 141 a 142 nevyplní — kontroly to povedia.</p>" },
        { nadpis: "Ako formulár",
          html: "<p><b>▦ Ako formulár</b> v poslednom kroku ukáže priznanie v podobe tlačiva. Je to náhľad na kontrolu, nie oficiálne tlačivo.</p>" },
        { nadpis: "Zamknutý rok",
          html: "<p>Sprievodca je v plánoch Neplatiteľ DPH a Platiteľ DPH, alebo sa dá odomknúť jednorazovo pre jeden rok. Zamknutý rok má pred sebou 🔒 a tlačidlo <b>Pozrieť plány a ceny</b>.</p>" },
      ],
    },
    {
      id: "podiel",
      nazov: "Poukázať podiel dane neziskovke alebo rodičom",
      kedy: "Chcete časť zaplatenej dane poslať organizácii alebo rodičom na dôchodku.",
      kroky: [
        { text: "V kroku <b>4. Zhrnutie</b> nájdite <b>Poukázanie podielu zaplatenej dane</b>.", tlacidlo: "Poukázanie podielu zaplatenej dane" },
        { text: "Zaškrtnite <b>Neziskovej organizácii (§ 50)</b>, napíšte jej IČO a ťuknite na <b>Dotiahnuť z RPO</b>.", tlacidlo: "Neziskovej organizácii (§ 50)", snimka: "priznanieB-podiel-1",
          tip: "Názov organizácie appka doplní z registra právnických osôb; keď ju nenájde, napíšete ho ručne." },
        { text: "Rodičom poukážete cez <b>Rodičovi/rodičom</b> — vyplňte meno, priezvisko a rodné číslo.", tlacidlo: "Rodičovi/rodičom" },
      ],
      tip: "Suma na poukázanie sa ukáže hneď pod organizáciou — keď je nulová, appka povie prečo.",
    },
  ],
},

uzavierka: {
  vJednejVete: "Označiť mesiac za hotový, aby sa doň doklad neuložil omylom",
  uvod: "Uzavretý mesiac znamená „toto je hotové“: doklady s dátumom v ňom sa nedajú pridať, upraviť ani zmazať, kým ho neodomknete. Pred uzavretím appka mesiac skontroluje.",
  ulohy: [
    {
      id: "mesiac",
      nazov: "Uzavrieť mesiac",
      kedy: "Máte za mesiac všetko zapísané — napríklad po stiahnutí výkazu DPH.",
      kroky: [
        { text: "Pri mesiaci si pozrite nálezy: ⛔ treba opraviť, ⚠ stačí pozrieť.", snimka: "uzavierka-mesiac-1" },
        { text: "Ťuknite na <b>Uzavrieť</b>.", tlacidlo: "Uzavrieť", snimka: "uzavierka-mesiac-2" },
        { text: "Ak má mesiac upozornenia, appka ich vypíše a spýta sa, či uzavrieť aj tak." },
      ],
      tip: "Upozornenie, ktoré je v poriadku, schováte zo zoznamu tlačidlom <b>🔕 Skryť nález</b>.",
      podrobnosti: [
        { nadpis: "Čo appka kontroluje",
          html: "<p>Doklady bez dátumu a pri platiteľovi DPH doklady zmenené po vygenerovaní výkazu — tieto dve veci uzavretie zastavia. Na pozretie ukáže výdavky s nulovou sumou, faktúry bez adresy odberateľa, [[navod:banka/rucne|nespárované pohyby na účte]], chýbajúci [[navod:dph/podat|výkaz DPH]] za mesiac a pri aute v majetku [[navod:jazdy/miesto|tankovanie bez jázd]].</p>" },
        { nadpis: "Nie je to zámok proti vám",
          html: "<p>Uzávierka je poistka proti dokladu, ktorý sa omylom uloží spätne do obdobia, za ktoré ste už podali. Keď sa to stane, appka zápis zastaví a povie, ktorý mesiac je uzavretý.</p>" },
        { nadpis: "Ročná kontrola",
          html: "<p>Karta nad mesiacmi hľadá veci naprieč celým rokom. Uzavretie mesiaca ani podanie neblokuje.</p>" },
      ],
    },
    {
      id: "odomknut",
      nazov: "Opraviť doklad v uzavretom mesiaci",
      kedy: "Treba zmeniť doklad v mesiaci, ktorý ste už uzavreli.",
      kroky: [
        { text: "Pri uzavretom mesiaci ťuknite na <b>Odomknúť</b>.", tlacidlo: "Odomknúť", snimka: "uzavierka-odomknut-1" },
        { text: "Napíšte krátko dôvod — uloží sa do histórie mesiaca." },
        { text: "Doklad opravte a mesiac uzavrite znova.", tlacidlo: "Uzavrieť" },
      ],
      tip: "Ak ste za mesiac už podali výkaz DPH, po oprave ho treba podať znova — [[navod:dph/oprava|ako na opravný alebo dodatočný výkaz]].",
      podrobnosti: [
        { nadpis: "Doklady sa zmenili po uzavretí",
          html: "<p>Keď sa doklady v uzavretom mesiaci zmenia inak, napríklad importom na inom zariadení, karta mesiaca napíše <b>Doklady sa po uzavretí zmenili</b>. Obdobie skontrolujte a mesiac uzavrite znova.</p>" },
      ],
    },
    {
      id: "rocna",
      nazov: "Stiahnuť ročnú uzávierku pre účtovníka",
      kedy: "Po skončení roka chcete súhrn na vytlačenie alebo pre účtovníka.",
      kroky: [
        { text: "Dole v module nájdite <b>📋 Ročná uzávierka ako dokument</b>.", tlacidlo: "Ročná uzávierka ako dokument", snimka: "uzavierka-rocna-1" },
        { text: "Prejdite kroky <b>Rok</b>, <b>Ročná kontrola</b> a <b>Náhľad</b>." },
        { text: "V kroku <b>Generovať</b> ťuknite na <b>📄 Stiahnuť ročnú uzávierku</b>.", tlacidlo: "Stiahnuť ročnú uzávierku" },
      ],
      tip: "Je to súhrn na čítanie, nie podanie — priznanie pripravíte v [[navod:priznanieB/vyplnit|sprievodcovi priznaním B]].",
    },
  ],
},
// ───────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────── FIREMNÁ AGENDA
knihy: {
  vJednejVete: "Kniha pohľadávok, kniha záväzkov a peňažný denník ako PDF alebo Excel",
  uvod: "Zostavy, ktoré ukážu, kto komu dlhoval k určitému dňu a kade tiekli peniaze — keď ich pýta účtovník alebo kontrola. Nič sa sem nezapisuje: appka ich skladá z [[app:faktury|faktúr]], [[app:vydavky|výdavkov]] a [[app:banka|výpisov z banky]].",
  ulohy: [
    {
      id: "kniha",
      nazov: "Stiahnuť knihu pohľadávok alebo záväzkov",
      kedy: "Účtovník alebo kontrola chce vedieť, čo bolo nezaplatené k určitému dňu — napríklad k 31. 12.",
      kroky: [
        { text: "V časti <b>Kniha pohľadávok a záväzkov</b> vyberte knihu, rok a deň, ku ktorému má stav platiť.", tlacidlo: "Kniha pohľadávok a záväzkov", snimka: "knihy-kniha-1",
          tip: "Úhrady po zvolenom dni sa do knihy nezapočítajú — kniha k 31. 12. ukáže ako dlh aj faktúru, ktorú vám zaplatili až v januári." },
        { text: "Otvorte krok <b>Kontrola</b> — upozorní na položky po splatnosti, bez splatnosti alebo potvrdené ručne.", tlacidlo: "Kontrola" },
        { text: "V kroku <b>Generovať</b> ťuknite na <b>📄 PDF</b> alebo <b>📊 XLSX</b>.", tlacidlo: "Generovať", snimka: "knihy-kniha-2" },
      ],
      tip: "Do knihy záväzkov idú len výdavky s druhom <b>Došlá faktúra</b> — bloček zaplatený na mieste záväzkom nebol.",
      podrobnosti: [
        { nadpis: "Doklady z minulého roka",
          html: "<p>Kniha nesie aj doklady zo starších rokov, ktoré k 1. januáru neboli vyrovnané — aby bolo vidieť, kedy sa doplatili.</p>" },
        { nadpis: "Úhrada označená ručne",
          html: "<p>Keď ste zaplatenie [[navod:faktury/uhrada|označili ručne]], kniha doklad započíta ako uhradený, ale stĺpec <b>Uhradené dňa</b> ostane prázdny — appka deň platby nepozná. Preto ho ako uhradený ukáže aj v knihe k skoršiemu dňu.</p><p>Deň úhrady nesie až platba spárovaná z [[navod:banka/vypis|výpisu z banky]].</p>" },
        { nadpis: "Všetko v jednom súbore",
          html: "<p>[[navod:zaloha/excel|Kompletný export pre účtovníka]] obsahuje knihu pohľadávok aj záväzkov ako hárky jedného Excelu. Peňažný denník doň pridáte zaškrtnutím.</p>" },
      ],
    },
    {
      id: "dennik",
      nazov: "Zistiť, kde sú peniaze a odkiaľ prišli",
      kedy: "Chcete pohyb peňazí na účte a v pokladni za mesiac alebo rok, s priebežným zostatkom.",
      kroky: [
        { text: "V časti <b>Peňažný denník</b> vyberte rok alebo mesiac a či chcete banku, pokladňu, alebo oboje.", tlacidlo: "Peňažný denník", snimka: "knihy-dennik-1" },
        { text: "V kroku <b>Kontrola úplnosti</b> znamená <b>reťaz sedí</b>, že zostatky hlásené bankou zodpovedajú zapísaným pohybom.", tlacidlo: "reťaz sedí", snimka: "knihy-dennik-2" },
        { text: "V kroku <b>Generovať</b> ťuknite na <b>📄 PDF</b> alebo <b>📊 XLSX</b>." },
      ],
      tip: "Keď kontrola nájde chýbajúci pohyb, vytlačí ho aj do súboru — kto ho dostane, o medzere vie.",
      podrobnosti: [
        { nadpis: "Nie je to kniha jednoduchého účtovníctva",
          html: "<p>Denník odpovedá na otázku, kde sú peniaze a odkiaľ sa tam vzali — nie aký je základ dane.</p>" },
        { nadpis: "Čo je pokladňa",
          html: "<p>Príjmové doklady a doklady uhradené v hotovosti, ktoré neprešli účtom.</p>" },
        { nadpis: "Zostatok sa nedá overiť",
          html: "<p>Zostatok appka pozná len z výpisu alebo notifikácie, ktorá ho nesie. Staršie importy zostatky neukladali — [[navod:banka/vypis|výpis naimportujte znova]].</p>" },
      ],
    },
  ],
},

zaloha: {
  vJednejVete: "Excel pre účtovníka, záloha a obnova dát",
  uvod: "Tu stiahnete kompletný export pre účtovníka v Exceli, zálohu všetkých dát v súbore a v prípade potreby z nej dáta obnovíte. Modul je v každom pláne.",
  ulohy: [
    {
      id: "zaloha",
      nazov: "Zálohovať si dáta",
      kedy: "Raz za mesiac — appka vám to pripomenie.",
      kroky: [
        { text: "V časti <b>Záloha dát</b> ťuknite na <b>⬇ Stiahnuť zálohu</b>.", tlacidlo: "Stiahnuť zálohu", snimka: "zaloha-zaloha-1" },
        { text: "Súbor .json sa uloží medzi stiahnuté súbory — presuňte si ho na disk alebo do vlastného úložiska." },
      ],
      tip: "Keď zálohu 30 dní nestiahnete, ukáže sa na ploche upozornenie s tlačidlom <b>Stiahnuť zálohu</b> — stačí ťuknúť naň.",
      podrobnosti: [
        { nadpis: "Záloha a uloženie do cloudu",
          html: "<p><b>☁ Uložiť do cloudu</b> v [[app:data|nastaveniach]] uloží dáta na server, aby ste ich mali na každom zariadení. Záloha je vaša vlastná kópia v súbore, ku ktorej sa viete vrátiť — [[navod:zaloha/obnovit|ako obnoviť dáta zo zálohy]].</p>" },
      ],
    },
    {
      id: "obnovit",
      nazov: "Obnoviť dáta zo zálohy",
      kedy: "Potrebujete sa vrátiť k stavu, ktorý máte uložený v zálohe.",
      kroky: [
        { text: "V časti <b>Obnoviť zo zálohy</b> ťuknite na <b>📥 Vybrať súbor zálohy…</b> a vyberte súbor.", tlacidlo: "Vybrať súbor zálohy…", snimka: "zaloha-obnovit-1" },
        { text: "Appka ukáže názov firmy a koľko faktúr, výdavkov a jázd v súbore je — potvrďte. Pred nahradením stiahne zálohu terajších dát." },
        { text: "Appka načítané dáta hneď uloží a v okne napíše, či sa to podarilo. Keď nie, ťuknite v [[app:data|nastaveniach]] na <b>☁ Uložiť do cloudu</b>." },
      ],
      tip: "Import nič nezlučuje — všetko, čo máte v appke teraz, nahradí obsahom súboru. Súbor so zálohou predošlých dát (…_pred_importom_….json) si nechajte, kým si nie ste istí, že je všetko v poriadku.",
    },
    {
      id: "excel",
      nazov: "Odovzdať dáta účtovníkovi v Exceli",
      kedy: "Účtovník chce všetko za rok v jednom súbore.",
      kroky: [
        { text: "V sprievodcovi exportom ťuknite na <b>Čo exportovať</b> a vyberte rok.", tlacidlo: "Čo exportovať", snimka: "zaloha-excel-1" },
        { text: "V kroku <b>Kontrola dát</b> si pozrite, čo appka našla.", tlacidlo: "Kontrola dát", snimka: "zaloha-excel-2" },
        { text: "V kroku <b>Generovať</b> ťuknite na <b>📊 Stiahnuť kompletný export</b>.", tlacidlo: "Stiahnuť kompletný export", snimka: "zaloha-excel-3" },
      ],
      tip: "Nálezy kontroly export nezastavia — sú tam, aby ste vedeli, čo je v súbore neisté, skôr než ho odovzdáte.",
      podrobnosti: [
        { nadpis: "Čo v súbore je",
          html: "<p>Jeden formátovaný Excel so záložkami. Koľko hárkov a čo v nich bude, ukáže krok <b>Náhľad</b>. Pribaliť môžete aj peňažný denník a jazdy rozdelené po mesiacoch.</p>" },
      ],
    },
  ],
},
majetok: {
  vJednejVete: "Evidovať veci, ktoré firme slúžia roky, a vidieť ich odpisy",
  uvod: "Auto, počítač či stroj sa do výdavkov nedávajú naraz, ale postupne — odpismi. Appka z ceny a odpisovej skupiny zostaví odpisový plán a pri skutočných výdavkoch ročný odpis sama pripočíta k výdavkom.",
  ulohy: [
    {
      id: "zaradit",
      nazov: "Zaradiť kúpu z výdavkov do majetku",
      kedy: "Kúpili ste vec, ktorá firme poslúži dlhšie, a doklad o kúpe už máte vo výdavkoch.",
      kroky: [
        { text: "V [[app:vydavky|zozname výdavkov]] otvorte doklad o kúpe a dole ťuknite na <b>⌂ Zaradiť do majetku</b>.", tlacidlo: "Zaradiť do majetku", snimka: "majetok-zaradit-1" },
        { text: "Skontrolujte názov, cenu bez DPH a dátum zaradenia a vyberte <b>Odpisovú skupinu</b>.", tlacidlo: "Odpisová skupina" },
        { text: "V poli <b>Režim</b> vyberte, či sa vec odpisuje, alebo je drobná, a ťuknite na <b>Uložiť</b>.", tlacidlo: "Režim", snimka: "majetok-zaradit-2" },
      ],
      tip: "Kúpu, ktorá je vo výdavkoch, zaraďte takto — priamo z dokladu. Keď ju pridáte cez <b>＋ Pridať majetok</b>, appka hľadá doklad za rovnakú sumu a spýta sa, či ho má prepojiť; bez prepojenia by suma išla do výdavkov dvakrát.",
      podrobnosti: [
        { nadpis: "Odpisovaný, alebo drobný",
          html: "<p><b>Odpisovaný</b> — appka doklad z výdavkov vyníme a nahradí ho odpismi po rokoch.</p><p><b>Drobný</b> — doklad ostane vo výdavkoch celý a v majetku sa vec len eviduje.</p>" },
        { nadpis: "Doklad nad 1 700 €",
          html: "<p>Pri výdavku nad 1 700 € sa appka spýta, či ide o majetok — tlačidlami <b>Zaradiť do majetku</b> a <b>Nie je majetok</b>. Rozhoduje aj doba použiteľnosti, preto to appka neurobí za vás. Kým nerozhodnete, doklad ostáva vo výdavkoch.</p>" },
        { nadpis: "Oprava veci, ktorú už odpisujete",
          html: "<p>Keď výdavok zvyšuje hodnotu veci, ktorá už v majetku je, vyberte v tom istom okne <b>Zhodnotenie majetku — …</b>. Suma sa pripočíta k tej veci a uplatní sa v jej odpisoch.</p>" },
      ],
    },
    {
      id: "pridat",
      nazov: "Pridať majetok, ktorý vo výdavkoch nie je",
      kedy: "Vec ste kúpili súkromne a do podnikania ju vkladáte teraz.",
      kroky: [
        { text: "Ťuknite na <b>＋ Pridať majetok</b>.", tlacidlo: "Pridať majetok", snimka: "majetok-pridat-1" },
        { text: "Vyplňte názov, vstupnú cenu bez DPH, dátum zaradenia a odpisovú skupinu.", tlacidlo: "počítače, elektronika, osobné auto",
          tip: "Pri každej skupine výber ukazuje, čo do nej patrí — napríklad <b>1 — počítače, elektronika, osobné auto</b>." },
        { text: "V <b>Náhľade odpisového plánu</b> skontrolujte ročný odpis a ťuknite na <b>Uložiť</b>.", tlacidlo: "Náhľad odpisového plánu", snimka: "majetok-pridat-2" },
      ],
      tip: "Vec ste mali súkromne už skôr? Rozbaľte <b>⏳ Kúpené súkromne skôr…</b> a zadajte dátum pôvodnej kúpy — appka ho do doby odpisovania započíta.",
      podrobnosti: [
        { nadpis: "Používam to aj súkromne",
          html: "<p>V poli <b>Používam aj súkromne</b> vyberte podiel — do výdavkov pôjde len táto časť odpisu. Pri aute je najbežnejší paušál 80 %.</p>" },
        { nadpis: "Režim Drobný majetok",
          html: "<p>Vec pridaná tu v režime <b>Drobný majetok</b> sa len zaeviduje — do výdavkov ju appka nepripočíta. Do výdavkov ide doklad o kúpe, ktorý je vo [[app:vydavky|výdavkoch]].</p>" },
      ],
    },
    {
      id: "odpisy",
      nazov: "Zistiť, koľko tento rok odpíšem",
      kedy: "Chcete vedieť, koľko z majetku pôjde tento rok do výdavkov, alebo odpisový plán pýta účtovník.",
      kroky: [
        { text: "Hore vidíte odpis za tento rok spolu a v priemere na mesiac.", tlacidlo: "Odpis/mes" },
        { text: "Pri každej veci je tabuľka po rokoch: odpis, zostatok a počet mesiacov.", snimka: "majetok-odpisy-1" },
      ],
      tip: "Prvý a posledný rok sa odpisuje len za mesiace od zaradenia — preto sú odpisy v nich menšie.",
      podrobnosti: [
        { nadpis: "Kam sa odpis započíta",
          html: "<p>Pri skutočných výdavkoch ho appka sama pripočíta k výdavkom v [[navod:priznanieB/vyplnit|daňovom priznaní]]. Pri paušálnych výdavkoch sa odpis nepoužije.</p><p>Appka odpisuje rovnomerne — zrýchlené odpisovanie nepozná.</p>" },
        { nadpis: "Odpisy tento rok daň neznížia",
          html: "<p>Keď je základ dane pod nezdaniteľnou časťou, [[app:priznania|priznania]] ukážu kartu <b>Odpisy vám tento rok daň neznížia</b> s tlačidlom na prerušenie odpisovania. Prerušiť sa dá len celý rok a odpisy sa posunú, nestratia sa.</p>" },
        { nadpis: "Odpisový plán v Exceli",
          html: "<p>[[navod:zaloha/excel|Kompletný export pre účtovníka]] má hárok <b>Majetok a odpisy</b> s plánom každej veci.</p>" },
      ],
    },
    {
      id: "vyradit",
      nazov: "Vyradiť predanú alebo zlikvidovanú vec",
      kedy: "Vec ste predali, vyhodili, darovali alebo ju ďalej používate len súkromne.",
      kroky: [
        { text: "Pri veci ťuknite na <b>Vyradiť</b>.", tlacidlo: "Vyradiť", snimka: "majetok-vyradit-1" },
        { text: "Zadajte dátum a dôvod vyradenia, pri predaji aj predajnú cenu.", tlacidlo: "Preradenie do osobného užívania" },
        { text: "Pod formulárom skontrolujte, koľko pôjde do výdavkov, a ťuknite na <b>Uložiť</b>.", snimka: "majetok-vyradit-2" },
      ],
      tip: "Vyradenie sa v appke nedá vrátiť — dátum a dôvod skontrolujte ešte pred uložením.",
      podrobnosti: [
        { nadpis: "Predajná cena",
          html: "<p>Predaj zaevidujte aj [[navod:faktury/vystavit|faktúrou]] — appka predajnú cenu do príjmov sama nepridá.</p>" },
        { nadpis: "Auto predané lacnejšie",
          html: "<p>Pri aute, motorke, lodi, lietadle alebo budove zo 6. skupiny sa neodpísaný zvyšok uzná do výdavkov len do výšky predajnej ceny. Okno to prepočíta hneď, ako zadáte cenu.</p>" },
      ],
    },
  ],
},

dokumenty: {
  vJednejVete: "Zmluvy, poistky a certifikáty na jednom mieste aj s koncom platnosti",
  uvod: "Tu evidujete dôležité firemné papiere — zmluvy, dodatky, poistky, certifikáty, živnostenský list. Keď sa blíži koniec platnosti, appka pripomenie.",
  ulohy: [
    {
      id: "pridat",
      nazov: "Uložiť zmluvu alebo iný dokument",
      kedy: "Podpísali ste zmluvu alebo dostali poistku a chcete ju mať po ruke.",
      kroky: [
        { text: "Ťuknite na <b>＋ Dokument</b>.", tlacidlo: "＋ Dokument", snimka: "dokumenty-pridat-1" },
        { text: "Vyplňte názov a vyberte typ — zmluva, poistka, certifikát a podobne." },
        { text: "Pri <b>Súbor</b> vyberte PDF, obrázok alebo súbor Word či Excel.", snimka: "dokumenty-pridat-2" },
        { text: "Ťuknite na <b>Uložiť</b>." },
      ],
      tip: "Súbor sa uloží, len keď ste prihlásení do cloudu — v lokálnom režime appka uloží záznam bez súboru.",
      podrobnosti: [
        { nadpis: "Otvoriť, upraviť, zmazať",
          html: "<p>Ťuknite na dokument v zozname. V okne je <b>👁 Otvoriť súbor</b>, <b>✎ Upraviť</b> a <b>🗑 Zmazať</b> — zmazaním sa odstráni aj priložený súbor.</p>" },
        { nadpis: "Nová verzia súboru",
          html: "<p>Pri úprave dokumentu vyberte nový súbor — nahradí pôvodný.</p>" },
      ],
    },
    {
      id: "platnost",
      nazov: "Nezmeškať koniec zmluvy alebo poistky",
      kedy: "Zmluva alebo poistka platí do určitého dňa a treba ju včas predĺžiť alebo vypovedať.",
      kroky: [
        { text: "Pri dokumente vyplňte <b>Platnosť do</b>.", tlacidlo: "Platnosť do" },
        { text: "Od 60 dní pred koncom ho appka ukáže hore v zozname dokumentov.", tlacidlo: "Blížiaca sa expirácia", snimka: "dokumenty-platnost-1" },
        { text: "Od 30 dní pred koncom pripomenie aj v zvončeku a na úvodnej obrazovke." },
      ],
      tip: "V kalendári je koniec platnosti vidieť už 90 dní vopred — [[navod:kalendar/terminy|ako čítať termíny]].",
      podrobnosti: [
        { nadpis: "Zmluvu ste predĺžili",
          html: "<p>Upravte dokument a zmeňte <b>Platnosť do</b> — pripomienky sa posunú na nový dátum.</p>" },
      ],
    },
  ],
},

dovolenka: {
  vJednejVete: "Koľko dní voľna ste si tento rok dali a koľko ešte ostáva",
  uvod: "Živnostník nárok na platenú dovolenku zo zákona nemá — tento prehľad je pre vás. Dni voľna zapíšete ručne alebo ich appka prevezme z [[app:vykazy|výkazov prác]].",
  ulohy: [
    {
      id: "zapisat",
      nazov: "Zapísať dni voľna",
      kedy: "Vrátili ste sa z dovolenky a chcete vedieť, koľko dní ešte ostáva.",
      kroky: [
        { text: "Pri <b>Ročný nárok:</b> nastavte, koľko dní voľna si na rok plánujete.", tlacidlo: "Ročný nárok:" },
        { text: "V tabuľke vpíšte pri mesiaci počet dní voľna.", snimka: "dovolenka-zapisat-1" },
        { text: "Hore uvidíte vyčerpané dni a zostatok." },
      ],
      tip: "Prázdne políčko berie dni z výkazov prác; číslo, ktoré vpíšete, má pred nimi prednosť.",
      podrobnosti: [
        { nadpis: "Ďalší rok",
          html: "<p>Tlačidlom <b>＋ Rok</b> pridáte ďalší rok; medzi rokmi prepínate hore.</p>" },
        { nadpis: "Prehľad v Exceli",
          html: "<p><b>📊 Export XLSX</b> stiahne čerpanie dovolenky do Excelu.</p>" },
      ],
    },
    {
      id: "vykaz",
      nazov: "Prevziať dovolenku z výkazu prác",
      kedy: "Vediete výkazy prác a deň voľna chcete zapísať len raz.",
      kroky: [
        { text: "Vo výkaze prác pri dni zaškrtnite <b>°</b> — deň dovolenky ([[navod:vykazy/novy|ako vyplniť výkaz]]).", tlacidlo: "Deň dovolenky", snimka: "dovolenka-vykaz-1" },
        { text: "V dovolenke sa deň sám započíta v stĺpci <b>Z výkazov</b>.", tlacidlo: "Z výkazov" },
      ],
      tip: "Deň so značkou ° sa vo výkaze nezapočíta do odpracovaných dní.",
      podrobnosti: [
        { nadpis: "Deň dovolenky s hodinami",
          html: "<p>Keď má deň so značkou ° zapísané hodiny, výkaz na to upozorní a ponúkne značku zrušiť — hodiny sa totiž počítajú do fakturácie.</p>" },
      ],
    },
  ],
},

zdielanie: {
  vJednejVete: "Pustiť do firmy účtovníka a určiť, čo smie",
  uvod: "Tu pozvete do firmy účtovníka alebo niekoho, kto má vaše čísla len vidieť. Zdieľanie funguje len s prihlásením do cloudu a prístupy spravuje vlastník firmy.",
  ulohy: [
    {
      id: "pozvat",
      nazov: "Pozvať účtovníka",
      kedy: "Chcete, aby účtovník videl vaše doklady a viedol agendu priamo v appke.",
      kroky: [
        { text: "Vpíšte <b>E-mail pozývaného</b> a vyberte rolu: <b>Účtovník</b> môže zapisovať, <b>Náhľad</b> len pozerá.", tlacidlo: "E-mail pozývaného" },
        { text: "Ťuknite na <b>＋ Vytvoriť pozvánku</b> — appka pošle na ten e-mail odkaz.", tlacidlo: "Vytvoriť pozvánku" },
        { text: "Pozvaný otvorí odkaz a prihlási sa účtom s tou istou e-mailovou adresou." },
      ],
      tip: "E-mail neprišiel? V časti <b>Čakajúce pozvánky</b> ho pošlete znova tlačidlom <b>✉</b> alebo odkaz skopírujete cez <b>Kopírovať odkaz</b>.",
      podrobnosti: [
        { nadpis: "Preposlaný odkaz nefunguje",
          html: "<p>Pozvánku prijme len účet s adresou, na ktorú bola vystavená — preposlanie odkazu inému človeku prístup neudelí.</p>" },
        { nadpis: "Čo sa zmení, keď máte účtovníka",
          html: "<p>Kým má firma človeka s rolou Účtovník, [[app:banka|banka]], [[app:dph|DPH]], [[app:priznania|priznania]], [[app:majetok|majetok]] a [[app:uzavierka|uzávierka]] sú pre vás len na čítanie — aby ste si navzájom neprepisovali prácu.</p><p>Ak chcete zapisovať aj vy, zaškrtnite tu <b>Chcem do tejto agendy zapisovať aj ja</b>.</p>" },
      ],
    },
    {
      id: "odvolat",
      nazov: "Odobrať prístup",
      kedy: "Spolupráca s účtovníkom skončila alebo ste pozvali nesprávnu adresu.",
      kroky: [
        { text: "V časti <b>Kto má prístup</b> ťuknite pri človeku na <b>Odvolať</b>.", tlacidlo: "Kto má prístup" },
        { text: "Potvrďte — prístup stratí okamžite." },
      ],
      tip: "Pozvánku, ktorú ešte nikto neprijal, zrušíte v časti <b>Čakajúce pozvánky</b> tlačidlom <b>✕</b> — odkaz prestane platiť.",
    },
  ],
},
// ───────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────── KNIHA JÁZD
jazdy: {
  vJednejVete: "Zapisovať jazdy autom a pripraviť knihu jázd na kontrolu",
  uvod: "Kniha jázd eviduje, kam, kedy a prečo ste autom išli a koľko kilometrov ste prešli. Jazdu zapíšete ručne, necháte si ju <b>zmerať</b> alebo ju načítate z auta — a pred odovzdaním knihu skontroluje sprievodca.",
  ulohy: [
    {
      id: "zapisat",
      nazov: "Zapísať jazdu ručne",
      kedy: "Po ceste, ktorú ste nemerali, alebo keď jazdy dopisujete dodatočne.",
      kroky: [
        { text: "Ťuknite na <b>＋ Nová</b>.", tlacidlo: "＋ Nová", snimka: "jazdy-zapisat-1" },
        { text: "Vyplňte trasu, účel, dátum a počet kilometrov.", snimka: "jazdy-zapisat-2",
          tip: "Účel appka navrhne sama, keď máte na ten deň [[app:vykazy|výkaz prác]]. Inak predvyplní [[app:data#set_kjUcel|predvolený účel z nastavení]]." },
        { text: "Skontrolujte <b>Stav tachometra na začiatku</b> — appka ho doplní z predchádzajúcej jazdy a koncový stav dopočíta.", tlacidlo: "Stav tachometra na začiatku", snimka: "jazdy-zapisat-3",
          tip: "Stav tachometra sa ukladá v celých kilometroch. Kilometre jazdy môžu mať aj desatinné miesto." },
        { text: "Ak cesta s podnikaním nesúvisela, zaškrtnite <b>Súkromná jazda</b>.", tlacidlo: "Súkromná jazda", snimka: "jazdy-zapisat-4" },
        { text: "Ťuknite na <b>Uložiť</b>.", tlacidlo: "Uložiť", snimka: "jazdy-zapisat-5" },
      ],
      tip: "Jazdíte často tú istú trasu? Zapíšte si ju ako [[app:data#set_kjTrasa|predvolenú trasu]] — každá nová jazda ju predvyplní.",
      podrobnosti: [
        { nadpis: "Kilometre z mapy",
          html: "<p>Tlačidlo <b>🗺️ Odhadnúť km z trasy</b> vypočíta dĺžku cesty podľa miest v poli Trasa (aspoň dve, napríklad „Trnava – Bratislava“). Potrebuje cloudový účet a miesta sa mapovej službe pošlú až po stlačení. Pri jazde, ktorú ste už raz zapísali s rovnakou trasou, appka ponúkne kilometre z nej — bez mapy.</p><p>Pri <b>meranej</b> jazde tlačidlo <b>🗺️ Porovnať s mapou</b> namerané kilometre nemení, len ukáže, čo by vyšlo z mapy. V zozname jázd vidno pri kilometroch, odkiaľ sú: 📍 namerané, 🗺️ odhad z mapy, bez značky zapísané ručne.</p>" },
        { nadpis: "Opraviť alebo zmazať jazdu",
          html: "<p>Ťuknite na jazdu v zozname — otvorí sa na úpravu. Tlačidlo <b>Zmazať</b> ju po potvrdení odstráni.</p>" },
        { nadpis: "Musím knihu jázd viesť?",
          html: "<p>Závisí to od toho, ako uplatňujete pohonné hmoty. Nastavuje sa to v [[app:data|nastaveniach firmy]] v časti <b>Pohonné hmoty — daň z príjmov</b> a appka pri každej voľbe povie, čo znamená:</p><ul><li><b>Podľa knihy jázd</b> — uplatníte skutočnú spotrebu, knihu treba viesť.</li><li><b>Náhrady za km</b> — knihu viesť musíte, kilometre sú základ výpočtu.</li><li><b>Paušál 80 %</b> alebo <b>50 %</b> — knihu viesť nemusíte.</li></ul><p>Pri paušáli aj náhradách to appka pripomenie aj priamo tu, v Knihe jázd.</p>" },
      ],
    },
    {
      id: "merat",
      nazov: "Nechať si jazdu zmerať",
      kedy: "Pred vyrazením — kilometre sa spočítajú po trase a nemusíte ich odhadovať.",
      kroky: [
        { text: "Pred vyrazením ťuknite na <b>📍 Merať jazdu</b>.", tlacidlo: "Merať jazdu", snimka: "jazdy-merat-1" },
        { text: "Prvý raz appka vysvetlí, ako meranie funguje. Ťuknite na <b>Spustiť meranie</b> a prehliadaču povoľte polohu.", tlacidlo: "Meranie jazdy", snimka: "jazdy-merat-2" },
        { text: "Počas jazdy nechajte appku otvorenú a displej rozsvietený — hore beží pás s kilometrami." },
        { text: "Na konci ťuknite v páse na <b>Ukončiť</b>.", tlacidlo: "Ukončiť" },
        { text: "Doplňte trasu, účel a stav tachometra na začiatku a ťuknite na <b>Uložiť</b>." },
      ],
      tip: "Ak sa appka počas jazdy zavrie, jazda sa nestratí — po návrate pokračuje a chýbajúci úsek dopočíta vzdušnou čiarou. Na konci povie, koľko kilometrov takto dopočítala.",
      podrobnosti: [
        { nadpis: "Prečo musí byť appka otvorená",
          html: "<p>Prehliadač odpojí polohu v momente, keď stránka stratí popredie. Je to obmedzenie webu, nie nastavenie, ktoré by sa dalo zapnúť.</p>" },
        { nadpis: "Čo sa ukladá",
          html: "<p>Súradnice zostávajú v telefóne. Do knihy jázd sa uloží len počet kilometrov, čas a názov trasy. Miesto, ktoré na konci jazdy raz pomenujete, appka nabudúce doplní sama.</p>" },
        { nadpis: "Spustil som jazdu omylom",
          html: "<p>V záverečnom okne je <b>Zahodiť jazdu</b> — nič sa nezapíše.</p>" },
      ],
    },
    {
      id: "sprievodca",
      nazov: "Pripraviť a stiahnuť knihu jázd za obdobie",
      kedy: "Na konci mesiaca alebo roka, keď chcete mať knihu v poriadku a stiahnuť ju.",
      kroky: [
        { text: "Ťuknite na <b>✨ Sprievodca</b>.", tlacidlo: "Sprievodca", snimka: "jazdy-sprievodca-1" },
        { text: "Vyberte obdobie — zobrazený mesiac, tento rok alebo celú knihu.", tlacidlo: "Zobrazený mesiac", snimka: "jazdy-sprievodca-2" },
        { text: "Ťuknite na <b>↳ Doplniť účel z výkazu</b> — jazdy dostanú účel podľa toho, čo ste v ten deň robili.", tlacidlo: "Doplniť účel z výkazu", snimka: "jazdy-sprievodca-3",
          tip: "Doplní sa len prázdny alebo predvolený účel — ten, ktorý ste napísali sami, ostane. Pôvodný účel sa uchová. Nesedí vám nový? V Knihe jázd ho pre zobrazený mesiac vrátite tlačidlom <b>↩ Vrátiť pôvodné</b>." },
        { text: "V kroku <b>Kontrola knihy</b> pozrite, čo appka našla, a opravte to.", tlacidlo: "Kontrola knihy", snimka: "jazdy-sprievodca-4" },
        { text: "Na konci ťuknite na <b>↧ Exportovať knihu jázd do XLS</b>.", tlacidlo: "Exportovať knihu jázd do XLS", snimka: "jazdy-sprievodca-5" },
      ],
      tip: "Bez sprievodcu knihu stiahnete hneď tlačidlom <b>↧ XLS mesiac</b> alebo <b>↧ XLS celá</b>.",
      podrobnosti: [
        { nadpis: "Domáce nabíjanie (elektromobil a plug-in hybrid)",
          html: "<p>Pri aute s elektrinou má sprievodca krok navyše. Či auto elektrinu má, appka odvodí z jázd — alebo to nastavíte v [[app:data#set_kjTypVozidla|nastaveniach knihy jázd]] v poli <b>Pohon</b>. Porovná spotrebu podľa vozidla s tým, čo ste nabili verejne na staniciach ZSE — rozdiel ste nabili doma. Tlačidlom <b>+ Vytvoriť výdavok</b> z neho vznikne interný doklad s celým výpočtom v popise. Cenu za kWh zmeníte v [[app:data#set_kjCenaElektro|nastaveniach knihy jázd]].</p>" },
        { nadpis: "Krok Rozloženie a export",
          html: "<p>Appka ho sama označuje <b>Iba ukážka — na daňové účely sa nepoužíva</b>: prepisuje dátumy jázd a výsledok už nezodpovedá tomu, čo hlási vozidlo. Do knihy sa nič neuloží, kým návrh výslovne nepoužijete — vtedy sa najprv stiahne záloha a treba potvrdiť napísaním slova.</p>" },
        { nadpis: "Čo je v exporte",
          html: "<p>Súbor Excel s hárkom za každý mesiac: dátum a čas, trasa, účel, stav tachometra na začiatku a na konci, prejdené kilometre a spotreba. Do PDF appka knihu jázd neexportuje.</p>" },
      ],
    },
    {
      id: "import",
      nazov: "Načítať jazdy z auta",
      kedy: "Auto si jazdy zaznamenáva samo a nechcete ich prepisovať ručne.",
      kroky: [
        { text: "Ťuknite na <b>🚗 Z vozidla</b> a vyberte export jázd z auta (súbor .xlsx z VW TripStatistics).", tlacidlo: "Z vozidla", snimka: "jazdy-import-1" },
        { text: "Appka ukáže nájdené jazdy po mesiacoch. Odškrtnite tie, ktoré do knihy nepatria." },
        { text: "Ťuknite na <b>Uložiť</b>." },
      ],
      tip: "Jazdy, ktoré už v knihe sú, sa preskočia a dni, ktoré už vediete, sú vopred odznačené — väčší export tak môžete načítať aj cez mesiace, ktoré v knihe už máte.",
      podrobnosti: [
        { nadpis: "Kontrola oproti vozidlu",
          html: "<p>Pred uložením appka porovná stav tachometra vo vozidle so stavom v knihe a natankované litre podľa auta s litrami z bločkov. Keď litre chýbajú, chýbajú aj doklady za tankovanie.</p>" },
        { nadpis: "Krátke jazdy",
          html: "<p>Jazdy do limitu z [[app:data#set_kjAutoLimit|nastavení knihy jázd]] (predvolene 50 km) dostanú predvolenú trasu a účel. Kratšie ako 2 alebo 5 km môžete v náhľade skryť.</p>" },
        { nadpis: "Z GPX alebo CSV",
          html: "<p><b>📥 GPX/CSV</b> načíta trasy z GPS aplikácie (jedna trasa = jedna jazda) alebo tabuľku so stĺpcami dátum, km, trasa, účel. Jazdy pridá hneď, bez náhľadu a bez kontroly, či už v knihe sú — ten istý súbor preto nenačítavajte dvakrát.</p>" },
      ],
    },
    {
      id: "nabijanie",
      nazov: "Nahrať výpis nabíjaní ZSE",
      kedy: "Nabíjate na staniciach ZSE Drive a prišiel podrobný výpis nabíjaní.",
      kroky: [
        { text: "Ťuknite na <b>⚡ ZSE</b> a vyberte podrobný výpis nabíjaní zo ZSE Drive (PDF alebo text).", tlacidlo: "⚡ ZSE", snimka: "jazdy-nabijanie-1" },
        { text: "Nabíjania sa objavia v prehľade <b>Nabíjania (ZSE)</b>.", tlacidlo: "Nabíjania (ZSE)", snimka: "jazdy-nabijanie-2" },
      ],
      tip: "Ten istý výpis môžete načítať aj druhý raz — nabíjanie, ktoré už v knihe je, sa nepridá znova.",
      podrobnosti: [
        { nadpis: "Výpis som nahral medzi doklady",
          html: "<p>Keď výpis nahráte [[navod:vydavky/fotka|ako doklad do výdavkov]], appka ho spozná a opýta sa, či ho má načítať medzi nabíjania. Faktúra za ten istý mesiac je samostatný doklad a do výdavkov patrí ona.</p>" },
        { nadpis: "Na čo sú nabíjania v knihe",
          html: "<p>Appka z nich porovná nabitú elektrinu so spotrebou podľa jázd a [[navod:jazdy/sprievodca|sprievodca]] z nich vypočíta domáce nabíjanie.</p>" },
      ],
    },
    {
      id: "miesto",
      nazov: "Overiť, že tankovanie sedí s jazdami",
      kedy: "Chcete mať istotu, že ku každému tankovaniu či nabíjaniu je v knihe jazda.",
      kroky: [
        { text: "V prehľade <b>Tankovania (PHM)</b> alebo <b>Nabíjania (ZSE)</b> ťuknite na riadok.", tlacidlo: "Tankovania (PHM)", snimka: "jazdy-miesto-1" },
        { text: "Napíšte obec, kde ste tankovali alebo nabíjali, a ťuknite na <b>Uložiť</b>.", tlacidlo: "Miesto tankovania", snimka: "jazdy-miesto-2" },
        { text: "Keď v ten deň cez to miesto nevedie žiadna jazda, appka to v okne povie a riadok dostane značku <b>⚠ mimo trasy</b>.", tlacidlo: "mimo trasy", snimka: "jazdy-miesto-3" },
      ],
      tip: "Boli ste tam naozaj po ceste? V okne ťuknite na <b>Je to po trase</b> — upozornenie pri tomto zázname zmizne.",
      podrobnosti: [
        { nadpis: "Ako appka porovnáva",
          html: "<p>Hľadá slová z miesta v trasách jázd z toho dňa, bez ohľadu na diakritiku a veľké písmená — „Senec“ sedí na trase „Bratislava – Senec – Trnava“. Miesto je nepovinné a prázdne pole nekontroluje nič.</p>" },
        { nadpis: "Odkiaľ sa tankovania berú",
          html: "<p>Tankovanie v Knihe jázd nepridáte — vznikne samo z dokladu za pohonné hmoty s vyplnenými litrami, ktorý [[navod:vydavky/rucne|zapíšete vo výdavkoch]]. Sumu preto opravujte vo výdavku, nie tu.</p>" },
      ],
    },
  ],
},
// ───────────────────────────────────────────────────────────────────────

// ────────────────────────────────── KALENDÁR, ŠTATISTIKY, NASTAVENIA
kalendar: {
  vJednejVete: "Kedy čo zaplatiť a podať — a vlastné pripomienky",
  uvod: "Kalendár sám dopočíta daňové a odvodové termíny z vašich [[app:data|nastavení]] — DPH, odvody, preddavky aj daňové priznanie. Pridať si môžete aj vlastné udalosti.",
  ulohy: [
    {
      id: "terminy",
      nazov: "Zistiť, čo ma v najbližších týždňoch čaká",
      kedy: "Keď chcete vedieť, čo treba zaplatiť alebo podať a dokedy.",
      kroky: [
        { text: "V zozname <b>Nadchádzajúce</b> je najbližší termín hore — s dátumom a počtom dní, ktoré zostávajú.", tlacidlo: "Nadchádzajúce", snimka: "kalendar-terminy-1" },
        { text: "Termín, ktorý sa opakuje, je zbalený do jedného riadka — ďalšie dátumy ukáže ťuknutie na <b>ďalších … v kalendári</b>.", tlacidlo: "v kalendári", snimka: "kalendar-terminy-2" },
      ],
      tip: "Termíny, ktoré sú do 14 dní, appka ukáže aj na ploche v časti <b>Vyžaduje pozornosť</b> — kalendár netreba otvárať každý deň.",
      podrobnosti: [
        { nadpis: "Prečo mi nejaký termín chýba",
          html: "<p>Termín sa ukáže, len keď k nemu appka má údaj: sociálne odvody pri vyplnených [[app:data#set_socOdvodyMes|mesačných sociálnych odvodoch]], preddavok na daň pri vyplnenom [[app:data#set_preddavokDanQ|štvrťročnom preddavku]] a DPH, keď má firma vyplnené [[app:data#set_icdph|IČ DPH]].</p>" },
        { nadpis: "Termín cez víkend a ako ďaleko dopredu",
          html: "<p>Keď lehota pripadne na sobotu alebo nedeľu, appka ju posunie na pondelok. Termín DPH posunie aj cez sviatok, napríklad cez Vianoce; pri ostatných termínoch sviatky zatiaľ nepozná. Kalendár ukazuje termíny na pol roka dopredu.</p>" },
      ],
    },
    {
      id: "udalost",
      nazov: "Pripomenúť si vlastnú vec",
      kedy: "Stretnutie s účtovníkom, koniec zmluvy, STK — čokoľvek, na čo nechcete zabudnúť.",
      kroky: [
        { text: "Ťuknite na <b>＋ Udalosť</b>.", tlacidlo: "＋ Udalosť", snimka: "kalendar-udalost-1" },
        { text: "Napíšte názov a vyberte dátum.", snimka: "kalendar-udalost-2" },
        { text: "Pri <b>Pripomienka</b> vyberte, koľko dní vopred sa má ozvať.", tlacidlo: "Pripomienka", snimka: "kalendar-udalost-3" },
        { text: "Ťuknite na <b>Uložiť</b>.", tlacidlo: "Uložiť", snimka: "kalendar-udalost-4" },
      ],
      tip: "Pripomienka sa ukáže na ploche v časti <b>Vyžaduje pozornosť</b> — e-mail ani notifikáciu do telefónu appka neposiela.",
      podrobnosti: [
        { nadpis: "Zmeniť alebo zmazať udalosť",
          html: "<p>Uloženú udalosť upraviť nejde. Zmažte ju krížikom <b>✕</b> v jej riadku a pridajte novú.</p>" },
      ],
    },
    {
      id: "fs",
      nazov: "Mať termíny priamo od Finančnej správy",
      kedy: "Chcete v zozname vidieť aj oficiálne termíny z kalendára Finančnej správy.",
      kroky: [
        { text: "Ťuknite na <b>↧ Načítať termíny FS</b>.", tlacidlo: "Načítať termíny FS", snimka: "kalendar-fs-1" },
        { text: "Oficiálne termíny sa pridajú do zoznamu so značkou 🏛." },
      ],
      tip: "Opätovné načítanie staré termíny FS nahradí — v zozname sa nezdvoja.",
      podrobnosti: [
        { nadpis: "Vlastný kalendár z Google alebo Outlooku",
          html: "<p>Súbor .ics z vlastného kalendára Kalendár nenačíta. Odpracované dni z neho vie načítať [[navod:vykazy/novy|výkaz prác]].</p>" },
        { nadpis: "Odstrániť termíny FS",
          html: "<p>Pod modrým rámčekom je pri počte načítaných termínov odkaz <b>Vymazať</b>.</p>" },
      ],
    },
  ],
},

superdash: {
  vJednejVete: "Ako sa vám darí — rok, porovnanie s minulým a odberatelia",
  uvod: "Štatistiky zhrnú doklady z appky do čísel a grafov: koľko ste zarobili, koľko z toho zoberú dane a odvody, ako sa rok líši od minulého a od koho peniaze chodia.",
  ulohy: [
    {
      id: "rok",
      nazov: "Zistiť, koľko mi z roka ostane",
      kedy: "Priebežne počas roka, keď chcete vedieť, koľko si odložiť na dane a odvody.",
      kroky: [
        { text: "Na ploche ťuknite na dlaždicu <b>Prehľad</b>.", tlacidlo: "Prehľad", snimka: "superdash-rok-1" },
        { text: "V pohľade <b>Rok</b> hore vidíte, koľko odložiť na dane, a čistý príjem.", tlacidlo: "Odložiť na dane", snimka: "superdash-rok-2" },
        { text: "Nižšie je graf príjmov a čistého zisku po mesiacoch a rozdelenie roka na odvody, daň a to, čo ostane.", tlacidlo: "Príjmy a čistý zisk po mesiacoch", snimka: "superdash-rok-3" },
        { text: "Iný rok vyberiete vpravo hore.", snimka: "superdash-rok-4" },
      ],
      tip: "Appka si v tomto prehliadači pamätá naposledy zvolený pohľad aj rok — nabudúce sa otvorí tam, kde ste skončili.",
      podrobnosti: [
        { nadpis: "Odkiaľ sú čísla",
          html: "<p>Z dokladov, ktoré v appke máte. Nezapísaný výdavok alebo nevystavená faktúra čísla skreslí — štatistika je odhad, nie daňové priznanie.</p>" },
        { nadpis: "Pohľad Dane",
          html: "<p>V platených plánoch je navyše pohľad <b>Dane</b> s daňou po mesiacoch a odhadom celého roka. V pláne Free sa neukáže — plány porovnáte v [[navod:data/predplatne|nastaveniach predplatného]].</p>" },
      ],
    },
    {
      id: "trend",
      nazov: "Porovnať rok s minulým",
      kedy: "Chcete vedieť, či rastiete, a v ktorých mesiacoch býva práce menej.",
      kroky: [
        { text: "Ťuknite na <b>Trend</b>.", tlacidlo: "Trend", snimka: "superdash-trend-1" },
        { text: "Hore vidíte, koľko ste za rok fakturovali a o koľko percent je to viac alebo menej než minulý rok; nižšie roky vedľa seba.", tlacidlo: "Rok po roku", snimka: "superdash-trend-2" },
      ],
      tip: "Priebeh roka proti minulému a sezónnosť sa ukážu, až keď máte v appke doklady aspoň za dva roky.",
    },
    {
      id: "odberatelia",
      nazov: "Zistiť, na kom som závislý a kto platí neskoro",
      kedy: "Keď väčšina príjmu chodí od jedného klienta alebo peniaze chodia pomaly.",
      kroky: [
        { text: "Ťuknite na <b>Odberatelia</b>.", tlacidlo: "Odberatelia", snimka: "superdash-odberatelia-1" },
        { text: "<b>Najväčší podiel</b> ukáže, koľko príjmu prišlo od jedného odberateľa, a <b>Priemerne platia</b>, za koľko dní od vystavenia vám platia.", tlacidlo: "Najväčší podiel", snimka: "superdash-odberatelia-2" },
      ],
      tip: "Keď od jedného odberateľa príde 60 % príjmu alebo viac, appka na to upozorní — pri 90 % pripomenie aj otázku, či nejde o závislú prácu.",
      podrobnosti: [
        { nadpis: "Podľa čoho sa počíta",
          html: "<p>Podľa dátumu úhrady a bez DPH — teda čo naozaj prišlo, nie čo bolo vystavené. Kto vám ešte nezaplatil, [[navod:pohladavky/prehlad|zistíte v pohľadávkach]].</p>" },
      ],
    },
  ],
},

data: {
  vJednejVete: "Údaje firmy, predplatné a e-faktúry",
  uvod: "Tu vyplníte údaje, ktoré appka dáva na faktúry a do daňových podaní, a nastavíte odvody a preddavky. Zálohu dát a export pre účtovníka nájdete vo [[navod:zaloha|Firemnej agende → Export a záloha]]. Väčšinu stačí vyplniť raz — a uložiť tlačidlom <b>Uložiť všetky nastavenia</b> na konci stránky.",
  ulohy: [
    {
      id: "firma",
      nazov: "Vyplniť údaje firmy",
      kedy: "Raz na začiatku — a keď sa zmení adresa, účet v banke alebo sa stanete platiteľom DPH.",
      kroky: [
        { text: "V časti <b>Firemné údaje</b> napíšte IČO.", tlacidlo: "Firemné údaje", snimka: "data-firma-1" },
        { text: "Ťuknite na <b>Doplniť z registra</b> — appka doplní názov a adresu.", tlacidlo: "Doplniť z registra", snimka: "data-firma-2",
          tip: "DIČ a IČ DPH doplní len vtedy, keď ich register má — inak ich dopíšte sami." },
        { text: "Skontrolujte <b>DIČ</b> a <b>IČ DPH</b>; kto má IČ DPH, vyberie <b>Registrácia pre DPH</b> (platiteľ alebo len podľa § 7a) a vyplní aj <b>Daňový úrad</b>.", tlacidlo: "Daňový úrad", snimka: "data-firma-3" },
        { text: "Nižšie vyplňte <b>IBAN</b> — faktúry dostanú QR kód na platbu.", tlacidlo: "IBAN (pre QR platbu na faktúre)", snimka: "data-firma-4" },
        { text: "Na konci stránky ťuknite na <b>Uložiť všetky nastavenia</b>.", tlacidlo: "Uložiť všetky nastavenia", snimka: "data-firma-5" },
      ],
      tip: "Kým neťuknete na <b>Uložiť všetky nastavenia</b>, vyplnené polia sa neuložia — ani to, čo doplnil register.",
      podrobnosti: [
        { nadpis: "Čo bez DIČ a IČ DPH nefunguje",
          html: "<p>Bez <b>DIČ</b> sa nedajú posielať faktúry sieťou Peppol — [[navod:efaktury/zapnut|ako zapnúť odosielanie]].</p><p>Bez <b>IČ DPH</b>, názvu, adresy a daňového úradu appka nevytvorí priznanie k DPH — čo presne podania potrebujú, opisuje [[navod:dph/udaje|návod k údajom pre DPH]].</p>" },
        { nadpis: "IBAN a QR kód",
          html: "<p>Pri uložení appka IBAN skontroluje podľa kontrolných číslic. Preklep v číslici alebo prehodené číslice odhalí — taký IBAN neuloží, ponechá pôvodný a pod poľom napíše, čo nesedí. Ostatné nastavenia sa uložia.</p><p>Keď sa IBAN s preklepom dostal do dát inak (napríklad obnovením staršej zálohy), appka na to upozorní pri vystavení faktúry a pred vytvorením PDF, QR kód nevytvorí a sieťou Peppol faktúru neodošle, kým IBAN neopravíte.</p><p>Kontrola nepozná, či je účet váš: platný IBAN cudzieho účtu prejde. Po uložení si preto otvorte PDF [[navod:faktury/poslat|faktúry]] a QR kód skúšobne naskenujte v banke.</p>" },
        { nadpis: "Register neodpovedá",
          html: "<p>Údaje berie appka z registra právnických osôb Štatistického úradu. Keď neodpovie, vyplňte ich ručne — uložia sa rovnako.</p>" },
      ],
    },
    {
      id: "doklady",
      nazov: "Posielať doklady do appky e-mailom",
      kedy: "Faktúry od dodávateľov vám chodia e-mailom a nechcete ich sťahovať a nahrávať.",
      // Postup so schránkou je opísaný RAZ — vo Výdavkoch (doklady) a v Banke
      // (výpisy). Tu je len miesto, kde adresa v nastaveniach je, a rozcestník.
      kroky: [
        { text: "V časti <b>Doklady e-mailom</b> skopírujte svoju prijímaciu adresu tlačidlom <b>⧉</b>.", tlacidlo: "Doklady e-mailom" },
        { text: "Doklady od dodávateľov na ňu preposielajte a spracujte ich podľa návodu [[navod:vydavky/email|doklady e-mailom]]; výpis z účtu podľa návodu [[navod:banka/email|výpisy e-mailom]]." },
      ],
      tip: "Doklad, ktorý príde, sa do evidencie sám nedostane — vždy čaká na vaše potvrdenie.",
      podrobnosti: [
        { nadpis: "V ukážkovom režime časť chýba",
          html: "<p>Doklady e-mailom fungujú len s vlastným účtom prihláseným v cloude — bez neho sa časť Doklady e-mailom v nastaveniach nezobrazí.</p>" },
      ],
    },
    {
      id: "predplatne",
      nazov: "Pozrieť si plán a čo v ňom je",
      kedy: "Narazili ste na limit alebo chcete modul, ktorý váš plán nemá.",
      kroky: [
        { text: "V časti <b>Predplatné</b> vidíte svoj plán a koľko faktúr a dokladov v ňom ešte zostáva. Ťuknite na <b>Zobraziť plány a ceny</b>.", tlacidlo: "Zobraziť plány a ceny", snimka: "data-predplatne-1" },
        { text: "Porovnajte plány a ťuknite na <b>Predplatiť</b> pri tom, ktorý chcete.", tlacidlo: "Predplatiť", snimka: "data-predplatne-2" },
      ],
      tip: "Kto už platený plán má, nájde na tom istom mieste tlačidlo <b>Zmeniť plán</b>.",
      podrobnosti: [
        { nadpis: "V ukážkovom režime",
          html: "<p>Plány si pozriete, ale predplatiť ich ide len s vlastným účtom prihláseným v cloude.</p>" },
      ],
    },
  ],
},
// ───────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────── B2B SLUŽBY
// Spec 157.15. Modul je na pozvánku (nie v pláne) — bez prístupu sa návod
// v zozname nekreslí (nvJeB2b). Snímky sú z vymysleného projektu v pamäti
// (dev/navody/scenare/b2b.js), demo B2B nemá.
b2b_vykaz: {
  vJednejVete: "Vykazovať hodiny tímu podľa zmluvy a poslať mesačný výkaz objednávateľovi",
  uvod: "Projekt je jedna zmluva — napríklad realizačná zmluva k rámcovej dohode. Každý člen tímu si zapisuje hodiny ručne alebo z kalendára a z nich vznikne <b>spoločný pracovný výkaz</b> v tvare, aký chce objednávateľ. Čo do projektu zapíšete, vidia všetci jeho členovia, aj ľudia z iných firiem tímu.",
  ulohy: [
    {
      id: "hodiny",
      nazov: "Zapísať odpracované hodiny",
      kedy: "Priebežne počas mesiaca — po stretnutí alebo po práci na úlohe.",
      kroky: [
        { text: "V záložke <b>Môj mesiac</b> ťuknite na <b>＋ Záznam</b>.", tlacidlo: "＋ Záznam", snimka: "b2b_vykaz-hodiny-1" },
        { text: "Vyplňte dátum, čas od–do (alebo počet hodín) a vyberte aktivitu.", snimka: "b2b_vykaz-hodiny-2",
          tip: "Prekrývajúce sa stretnutia appka nezráta dvakrát a hodiny vo výkaze zaokrúhli za celý deň na celé hodiny — od 30 minút nahor." },
        { text: "Ťuknite na <b>Uložiť</b>.", tlacidlo: "Uložiť" },
        { text: "Keď máte mesiac zapísaný, zaškrtnite <b>Mesiac hotový</b> — tím uvidí, že na vás nečaká.", tlacidlo: "Mesiac hotový", snimka: "b2b_vykaz-hodiny-3" },
      ],
      tip: "Aktivity, ktoré používate najčastejšie, sa ukážu ako <b>Časté:</b> — ťuknutím otvoríte nový záznam s vybranou aktivitou.",
      podrobnosti: [
        { nadpis: "Aktivita nie je v zozname",
          html: "<p>Aktivity projektu pridáva správca projektu — napíšte mu, ktorá chýba. Dovtedy záznam uložte bez aktivity a prácu opíšte v <b>Popise</b>; aktivitu doplníte neskôr v úprave záznamu. Aktivity zo zmluvy sú vo výbere vždy. Názvy aktivít idú klientovi do popisu pracovnej činnosti vo výkaze, preto ich nezakladá každý zvlášť.</p>" },
        { nadpis: "Aktivita inej pozície (⚠)",
          html: "<p>Výber aktivity je rozdelený podľa vašej pozície zo zmluvy: <b>Moja pozícia</b>, <b>Spoločné a ostatné</b> a <b>Iné pozície</b>. Keď vyberiete aktivitu, ktorá podľa zmluvy patrí inej pozícii (napríklad junior aktivitu kľúčového experta alebo naopak), appka upozorní — zápis nezablokuje, ale upozornenie uvidí aj ten, kto skladá výkaz. Ak má práca variant pre vašu pozíciu, ponúkne ho jedným klikom a v Mojom mesiaci prepne záznamy tlačidlom <b>↺ Prepnúť na variant pre moju pozíciu</b>. Čo vaša pozícia robí podľa zmluvy, ukáže <b>Moja náplň podľa zmluvy</b>.</p>" },
        { nadpis: "Kto vidí moje záznamy",
          html: "<p>Všetci členovia projektu. Súkromné ostáva len to, čo do projektu nevošlo — napríklad udalosti kalendára, ktoré ste pri importe neoznačili.</p>" },
        { nadpis: "Len moje hodiny v súbore",
          html: "<p><b>⬇ Môj výkaz</b> stiahne len vaše hodiny v tvare výkazu objednávateľa aj s hárkom Detail — na vlastnú kontrolu.</p>" },
        { nadpis: "Skutočné hodiny dňa",
          html: "<p>Záznamy a kalendár ukazujú, čo sa v ten deň robilo; odpracované hodiny dňa nastavíte pri dni — <b>Na 8 h</b> alebo <b>Upraviť hodiny dňa</b> — a pre celý mesiac či obdobie cez <b>Dni na 8 h…</b>. Nahradia súčet záznamov vo výkaze aj vo faktúre. Keď správca hodiny dňa upraví v spoločnom výkaze, vaše ostanú, ako ste ich zadali — pri dni aj pri súčte mesiaca uvidíte <b>vo výkaze</b> s hodinami, ktoré idú klientovi.</p>" },
        { nadpis: "Zmazať záznamy alebo celé dni",
          html: "<p>V Mojom mesiaci zaškrtnite políčko pri zázname, alebo pri dátume celý deň, a dole ťuknite na <b>🗑 Zmazať vybrané</b>. Celý deň zmaže záznamy aj ručne zadané hodiny dňa; deň, z ktorého vyberiete len niektoré záznamy, si ručné hodiny nechá. Jeden záznam zmažete aj v jeho okne tlačidlom <b>Zmazať</b>.</p>" },
        { nadpis: "Hodiny už mám vo Výkazoch",
          html: "<p><b>← Z Výkazov</b> v Mojom mesiaci prevezme dni výkazu, ktorý už máte vo Výkazoch (napríklad z kalendára): deň ako jeden záznam bez času s hodinami dňa, vybrané činnosti v popise. Deň, v ktorom už v projekte máte záznamy, je odškrtnutý — hodiny by sa sčítali; dovolenka sa nepreberá. Opakované prevzatie nahradí len dni z toho istého výkazu. Po prevzatí celého mesiaca môžete výkaz <b>prepojiť</b> s projektom — ďalej ho aktualizuje <b>→ Do Výkazov</b> a druhý výkaz nevznikne.</p>" },
        { nadpis: "Interné záznamy",
          html: "<p>Záznam, ktorý nejde do výkazu pre klienta (napríklad interná porada dodávateľa), označte v jeho okne políčkom <b>Interné</b> — alebo viac naraz: zaškrtnite ich v Mojom mesiaci a dole ťuknite na <b>⊘ Interné</b>. Ostanú v Mojom mesiaci so štítkom, do spoločného výkazu ani čerpania nejdú; ručne zadané hodiny dňa sa nemenia. Pri importe z kalendára vyberte namiesto aktivity <b>⊘ Interné</b> — predmet si appka zapamätá. <b>→ Do Výkazov</b> sa pri interných opýta, či majú ísť aj do vašej faktúry.</p>" },
      ],
    },
    {
      id: "kalendar",
      nazov: "Načítať hodiny z kalendára",
      kedy: "Stretnutia a práca na projekte sú v Outlooku a nechcete ich prepisovať ručne.",
      kroky: [
        { text: "Uložte si kalendár za mesiac ako súbor .ics, alebo bez počítača ako tabuľku udalostí v Exceli (návod je nižšie v podrobnostiach)." },
        { text: "V záložke <b>Môj mesiac</b> ťuknite na <b>📅 Z kalendára (.ics, .xlsx)</b> a vyberte súbor.", tlacidlo: "📅 Z kalendára (.ics, .xlsx)", snimka: "b2b_vykaz-kalendar-1" },
        { text: "Označte udalosti, ktoré patria projektu (alebo <b>Označiť všetky</b>), a každej vyberte aktivitu.", tlacidlo: "Označiť všetky", snimka: "b2b_vykaz-kalendar-2",
          tip: "Výber aktivity riadok sám označí. Nový projekt aktivity ešte nemá — vo výbere zvoľte ＋ Nová aktivita…. Odmietnuté a zrušené stretnutia appka sama neoznačí." },
        { text: "Ťuknite na <b>Importovať označené</b>.", tlacidlo: "Importovať označené", snimka: "b2b_vykaz-kalendar-3" },
      ],
      tip: "Výber si appka zapamätá: budúci mesiac budú stretnutia s rovnakým predmetom označené samy, aj s aktivitou.",
      podrobnosti: [
        { nadpis: "Ako dostať .ics z Outlooku",
          html: "<p>V Outlooku pre Windows: <b>Súbor → Uložiť kalendár</b>, v <b>Ďalšie možnosti</b> nastavte rozsah dátumov na mesiac a uložte. Z Google kalendára: <b>Nastavenia → Import a export → Exportovať</b>.</p>" },
        { nadpis: "Bez počítača: tabuľka z Copilota",
          html: "<p>V mobile sa .ics z Outlooku uložiť nedá. Microsoft 365 Copilot vie z kalendára vytvoriť tabuľku v Exceli — požiadajte ho napríklad <i>„exportuj udalosti môjho kalendára za október do Excelu“</i>. Tabuľku so stĺpcami Dátum, Začiatok, Koniec (alebo Trvanie) a Predmet appka načíta rovnako ako .ics. Tabuľka nehovorí, ktoré stretnutia ste odmietli; tie odškrtnite sami.</p>" },
        { nadpis: "Práca z e-mailov, Teams a dokumentov",
          html: "<p>Prácu medzi stretnutiami (pripomienky, analýzy, odpovede) nenačítavate z kalendára, ale cez [[navod:b2b_vykaz/resers|Rešerš z Copilota]] — Copilot ju zloží z vašej pošty, četov v Teams a dokumentov a pridá aj zoznam výstupov.</p>" },
        { nadpis: "Čo sa z kalendára ukladá",
          html: "<p>Len dátum, čas a predmet označených udalostí. Účastníci ani text pozvánky do projektu nejdú a neoznačené udalosti sa neukladajú vôbec.</p>" },
        { nadpis: "Ten istý súbor dvakrát",
          html: "<p>Udalosť, ktorá už v projekte je, ostane v zozname sivá s poznámkou „už v projekte“ — druhýkrát sa nenačíta, ani keď ten istý mesiac načítate raz z tabuľky a raz z .ics (spozná ju deň, čas začiatku a predmet). Stretnutie, ktoré ste zo svojich hodín zmazali, appka pri ďalšom importe neoznačí sama (poznámka „zmazané z vašich hodín“); keď ho predsa chcete, zaškrtnite ho.</p>" },
        { nadpis: "Kategórie z Outlooku",
          html: "<p>Ak projektovým stretnutiam dávate kategóriu, ťuknite na ňu hore v okne — označí všetky udalosti s ňou a appka si ju zapamätá.</p>" },
        { nadpis: "Úprava pred importom",
          html: "<p>Pri riadku ťuknite na <b>✎</b> — upravíte čas od–do a popis, ktorý pôjde do záznamu. Udalosť cez víkend alebo sviatok sa appka pred importom opýta.</p>" },
      ],
    },
    {
      id: "resers",
      nazov: "Rešerš z Copilota",
      kedy: "Časť práce na projekte je v e-mailoch, četoch v Teams či dokumentoch — pripomienky, analýzy, odpovede — a chcete z nej záznamy aj zoznam výstupov.",
      kroky: [
        { text: "V záložke <b>Môj mesiac</b> ťuknite na <b>🔎 Rešerš z Copilota</b>, vyberte týždeň, zaškrtnite, čo má Copilot prejsť (kalendár, e-maily, Teams, dokumenty), a doplňte kľúčové slová, podľa ktorých spozná projekt.", tlacidlo: "🔎 Rešerš z Copilota" },
        { text: "Ťuknite na <b>📋 Kopírovať pokyn</b> a vložte ho do Microsoft 365 Copilota (Copilot Chat, karta Práca).", tlacidlo: "📋 Kopírovať pokyn" },
        { text: "Súbor, ktorý Copilot vráti, uložte ako .xlsx — keď vráti len text s bodkočiarkami, uložte ho ako .csv. V tom istom okne ťuknite na <b>📂 Načítať výsledok rešerše</b>.", tlacidlo: "📂 Načítať výsledok rešerše" },
        { text: "Skontrolujte riadky — stretnutia majú čas z kalendára, ostatné odhad (≈), aktivitu vybral Copilot z činností vašej pozície — a ťuknite na <b>Importovať označené</b>.", tlacidlo: "Importovať označené" },
        { text: "V Mojom mesiaci odhadnutý čas skontrolujte a potvrďte tlačidlom <b>✓ Potvrdiť čas</b>.", tlacidlo: "✓ Potvrdiť čas" },
      ],
      tip: "Púšťajte Copilota po týždňoch — za dlhšie obdobie niektoré správy vynechá. Teams a dokumenty vie len Microsoft 365 Copilot, nie Copilot v mobilnom Outlooku.",
      podrobnosti: [
        { nadpis: "Čo pokyn od Copilota chce",
          html: "<p>Súbor v Exceli s hárkom <b>Výkaz</b> (Dátum, Začiatok, Koniec, Trvanie (h), Zdroj, Predmet, Aktivita, Výstup, Typ výstupu, Istota, Druh práce, Počet správ, Vlákno), hárkom <b>Výstupy</b> (Výstup, Typ výstupu, Dátum, Fáza, Odkaz, Spoluautori, Popis) a hárkom Kontrola. Do Predmetu činnosť do výkazu, nie predmet e-mailu, do Aktivity názov z činností vašej pozície a do Typu výstupu typ zo zmluvy — pokyn ich nesie, Copilot vyberá len z nich. Stĺpce Od, Komu, Do, Stav ani Odpoveď v ňom nesmú byť.</p>" },
        { nadpis: "Čas: stretnutia presne, ostatné odhad",
          html: "<p>Stretnutie z kalendára má čas z kalendára. E-maily, čety a dokumenty majú čas, ktorý Copilot odhadol podľa vašej práce (≈). Riadok, ktorý sa prekrýva so stretnutím, appka navrhne posunúť; v Mojom mesiaci ho skontrolujete a potvrdíte (<b>✓ Potvrdiť čas</b> alebo uložením záznamu). Kým nie je potvrdený, spoločný výkaz ho ukáže v Kontrolách.</p>" },
        { nadpis: "Kalendár z importu aj z rešerše",
          html: "<p>Keď už máte stretnutia z [[navod:b2b_vykaz/kalendar|Načítať hodiny z kalendára]], okno rešerše má kalendár vypnutý. Keď ho zapnete, stretnutie s tým istým dňom a časom ako z importu kalendára ostane sivé s poznámkou „už v projekte“. Tabuľku stretnutí bez stĺpca Zdroj rešerš nenačíta — tá ide cez import kalendára.</p>" },
        { nadpis: "Istota",
          html: "<p>Riadok, pri ktorom si Copilot nie je istý, že patrí projektu (Istota = nízka), je v okne neoznačený so znakom ?. Označte ho, ak patrí.</p>" },
        { nadpis: "Výstupy z rešerše",
          html: "<p>Výstupy zo stĺpca Výstup a z hárku Výstupy appka po uložení ponúkne pridať (<b>📎 Výstupy z rešerše</b>) — výstup založíte vy, so súborom alebo odkazom. Typ zo zmluvy appka predvyplní, keď ho Copilot vybral presne zo zoznamu, odkaz na dokument a spoluautorov z tímu projektu tiež; výstup s tým istým názvom, ktorý projekt už má, len priradí k záznamom. Ponuku vidíte len vy a ostane, kým výstup nepridáte alebo ho neodmietnete (✕).</p>" },
        { nadpis: "Deň, ktorý už hodiny má",
          html: "<p>Keď deň už má hodiny — celodenný záznam ← Z Výkazov alebo stretnutia z kalendára —, voľba <b>Hodiny dní nemeniť — pridať len obsah</b> zachová hodiny dňa, ako sú: appka ich zapíše ako hodiny dňa a riadky z rešerše pridajú len činnosť, aktivitu a prílohu. Pri dňoch so záznamom bez času je zapnutá sama. Záznamy z kalendára, ručné hodiny dňa ani spoločný výkaz sa nemenia; hodiny dňa zmeníte v Mojom mesiaci.</p>" },
        { nadpis: "Ten istý týždeň dvakrát",
          html: "<p>Riadok toho istého vlákna a dňa, ktorý už v projekte je, ostane sivý s poznámkou „už v projekte“ — aj keď ho Copilot pri ďalšom behu pomenuje inak alebo odhadne iný čas.</p>" },
      ],
    },
    {
      id: "vykaz",
      nazov: "Zložiť a odoslať spoločný výkaz",
      kedy: "Po skončení mesiaca, keď má tím hodiny zapísané.",
      kroky: [
        { text: "V záložke <b>Spoločný výkaz</b> pozrite náhľad a zoznam <b>Kontroly</b>.", tlacidlo: "Spoločný výkaz", snimka: "b2b_vykaz-vykaz-1" },
        { text: "Doplňte číslo výkazu a akceptujúceho a ťuknite na <b>Uložiť verziu</b>.", tlacidlo: "Uložiť verziu", snimka: "b2b_vykaz-vykaz-2" },
        { text: "Ťuknite na <b>⬇ Výkaz na odoslanie</b> a súbor pošlite objednávateľovi.", tlacidlo: "⬇ Výkaz na odoslanie", snimka: "b2b_vykaz-vykaz-3" },
        { text: "Ťuknite na <b>Odoslané objednávateľovi…</b> a zadajte dátum doručenia.", tlacidlo: "Odoslané objednávateľovi…", snimka: "b2b_vykaz-vykaz-4" },
      ],
      tip: "Výkaz na odoslanie sa nestiahne, kým má chyby (✗) — napríklad hodiny osoby, ktorá nemá miesto v prílohe so zoznamom expertov.",
      podrobnosti: [
        { nadpis: "Čo je v súbore",
          html: "<p>Rovnaké hárky a vzorce ako vzor objednávateľa: Nastavenia a <b>jeden hárok za celý tím</b> — poskytovateľ je hlavný dodávateľ a riadok pozície sčíta hodiny jej expertov zo všetkých organizácií. Výkaz na odoslanie je bez hárku Detail; <b>⬇ Interný (s Detailom)</b> má navyše Detail (kto, kedy, čo, výstupy) a hárok Výstupy, a so zaškrtnutým <b>Interný výkaz po organizáciách</b> hárok za každú organizáciu.</p>" },
        { nadpis: "Typ 1 — hárok na každú osobu",
          html: "<p>Ak objednávateľ chce výkaz za každého experta zvlášť (vzor MIRRI, príloha 5b), správca v záložke Projekt → Zmluva a nastavenia → <b>Pracovný výkaz podľa zmluvy</b> zvolí <b>Typ 1 — hárok na osobu</b> a doplní kód projektu v ITMS21+. Súbor má hárok na každú osobu s hodinami: číslo výkazu s poradím osoby (PV1-01, PV1-02…), pozíciu podľa zmluvy, hodiny po dňoch, popis činností z objednávky pre jej pozíciu a Výstup/Výsledok z jej výstupov podľa typu zo zmluvy — keď vlastný výstup v mesiaci nemá, ponúknu sa výstupy jej pozície. Popis, výsledok aj akceptujúceho zmeníte pri osobe v náhľade výkazu. Blok POO K-17 a ďalšie pracovné pomery ostávajú v súbore prázdne na doplnenie.</p>" },
        { nadpis: "Lehota a schválenie",
          html: "<p>Po odoslaní appka ukáže lehotu 5 dní na vyjadrenie s posunom cez víkend a sviatok. Potom zapíšete <b>Schválený…</b> alebo <b>Pripomienky…</b>; keď lehota uplynie bez odpovede, ponúkne <b>Schválený mlčky (bod 2.8)</b>.</p>" },
        { nadpis: "Oprava hodín kolegu",
          html: "<p>V Detaile náhľadu je pri riadku <b>upraviť</b>. Je to korekcia vo verzii výkazu — záznam kolegu sa nemení a korekcia je v Detaile označená.</p>" },
        { nadpis: "Hodiny dňa a dni na 8 h",
          html: "<p><b>＋ Hodiny dňa</b> (alebo ťuk na deň v tabuľke pozície) upraví hodiny osoby za deň v spoločnom výkaze — aj tam, kde záznam nemá. <b>Dni na 8 h…</b> nastaví dni osoby alebo celého tímu za mesiac či obdobie na celý človekodeň, nahor aj nadol, alebo ich vráti podľa osoby. Úprava platí pre spoločný výkaz a ide doň ako nová verzia (schválený výkaz sa nemení); Môj mesiac osoby, jej záznamy ani hodiny, ktoré si zadala sama, sa nemenia — v Detaile vidíte oboje: hodiny vo výkaze aj hodiny osoby. Víkendy a sviatky len so súhlasom. Každá verzia je v logu projektu aj s tým, kto ju uložil.</p>" },
        { nadpis: "Hodiny expertov — rýchla úprava",
          html: "<p>Nad hárkom pre objednávateľa je tabuľka <b>Hodiny expertov</b>: riadok je expert, bunka jeho hodiny v deň. Číslo prepíšete priamo (Tab a šípky idú na ďalší deň, Enter o riadok nižšie), blok hodín z Excelu vložíte cez Ctrl+V do bunky, kde má začínať. Viac buniek označíte ako v Exceli — ťahaním myšou, Shift+klikom alebo Shift+šípkami: napísané číslo s Enter vyplní celý výber (víkendy, sviatky a dni bez pozície len vtedy, keď sú označené samé), Delete ho vymaže, Ctrl+C, Ctrl+X a Ctrl+V idú aj do Excelu a z neho, Ctrl+D a Ctrl+R vyplnia nadol a doprava, Ctrl+Z alebo <b>↶ Späť</b> vráti poslednú úpravu a pod tabuľkou je súčet výberu. Prázdna bunka znamená, že deň do výkazu nejde — záznamy ostanú podkladom v Detaile. Hneď pri mene vidíte súčet, objednané hodiny z objednávky mesiaca, rozdiel a počet dní s hodinami, v riadku Spolu celú objednávku a nad tabuľkou to isté po pozíciách. Porovnáva sa s potvrdenou, inak s poslanou objednávkou; keď má mesiac len koncept, s ním (<b>Upraviť objednávku</b> je hneď pri ňom) a bez objednávky ju pripravíte tlačidlom <b>＋ Objednávka na</b> mesiac. Zaškrtnutým expertom za obdobie (aj klikom na deň v hlavičke, Shift+klik = rozsah) <b>Doplniť pracovné dni</b> (aj tým bez výkazu, len v dni zaradenia na pozíciu, bez víkendov a sviatkov), <b>Doplniť do objednaných</b>, <b>Znížiť na objednané</b> (uberá po hodine z najvyšších dní), <b>Vymazať dni</b> alebo <b>↺ Podľa osoby</b> (deň znova podľa toho, čo má osoba v Mojom mesiaci). Do výkazu ide všetko až tlačidlom <b>Uložiť zmeny</b> — ako nová verzia spoločného výkazu; Môj mesiac expertov sa nemení. <b>⛶ Celá obrazovka</b> dá tabuľke celé okno.</p>" },
        { nadpis: "Zmazať záznamy dňa",
          html: "<p>V Detaile zaškrtnite záznamy (aktivity dňa) a ťuknite na <b>🗑 Zmazať vybrané záznamy</b>. Políčko je pri vlastných záznamoch a pri záznamoch osôb bez účtu; záznam iného člena tímu zmaže on sám — jeho deň vyprázdnite v Hodinách expertov.</p>" },
        { nadpis: "Kolega appku nepoužíva",
          html: "<p>Jeho výkaz načítate v záložke Tím cez <b>⬆ Výkaz osoby bez účtu (XLSX)</b> — appka spozná hárok Detail z exportu appky, jednoduchú tabuľku, výkaz prác (Pracovník, Dátum · Počet hodín · Poznámka) aj hárok v tvare vzoru. Osobu navrhne podľa mena v hárku, aktivitu vyberiete pre všetky riadky alebo po riadkoch. Výkaz môže kolega poslať aj na [[navod:b2b_vykaz/email|e-mail projektu]].</p>" },
        { nadpis: "Na telefóne",
          html: "<p>Na úzkom displeji sa výkaz otočí: riadok je deň, stĺpce sú pozície a Spolu — celý mesiac sa číta zhora nadol. Ťuk na bunku zadá hodiny dňa rovnako ako v tabuľke na počítači.</p>" },
        { nadpis: "Verzie výkazu",
          html: "<p>Každý export uloží novú verziu, ak sa od poslednej niečo zmenilo — rovnaká verzia dá vždy rovnaký súbor. Schválený výkaz sa už nemení.</p>" },
      ],
    },
    {
      id: "vystupy",
      nazov: "Pridať výstup a priradiť ho k práci",
      kedy: "Vznikol zápis zo stretnutia, report, stanovisko alebo iný dokument, ktorý zmluva vyžaduje.",
      kroky: [
        { text: "V záložke <b>Výstupy</b> ťuknite na <b>＋ Výstup</b>.", tlacidlo: "＋ Výstup", snimka: "b2b_vykaz-vystupy-1" },
        { text: "Vyberte typ zo zmluvy (bez neho sa výstup nezaloží), napíšte názov a ťuknite na <b>Založiť</b> — výstup dostane ID projektu, napríklad RZ7-V-001. Dokument v SharePointe stačí vložiť ako odkaz.", tlacidlo: "Založiť", snimka: "b2b_vykaz-vystupy-2" },
        { text: "Ak výstup nemá odkaz, pri výstupe ťuknite na <b>⬆ Nahrať súbor</b>.", tlacidlo: "Nahrať súbor", snimka: "b2b_vykaz-vystupy-3" },
        { text: "V úprave záznamu, ku ktorému výstup patrí, otvorte <b>Výstupy záznamu</b> a výstup označte.", tlacidlo: "Výstupy záznamu", snimka: "b2b_vykaz-vystupy-4" },
      ],
      tip: "Rýchlejšie priamo v Mojom mesiaci: 📎 pri zázname, 📎 Výstup pri dni, alebo zaškrtnite záznamy aj z viacerých dní a v lište dole ťuknite na 📎 Výstup — priradí nový alebo existujúci výstup ku všetkým naraz. ID výstupu sa nikdy nepoužije znova.",
      podrobnosti: [
        { nadpis: "Typ podľa zmluvy",
          html: "<p>Typy výstupov sú formy výstupov, ktoré vymenúva zmluva (napríklad zápis zo stretnutia, správa o stave, odborné stanovisko). Pri každom novom výstupe je typ povinný — v hárku Výstupy aj v pracovnom výkaze Typ 1 sa podľa neho výstupy zoskupia. Zoznam typov upravuje správca v Projekt → Zmluva a nastavenia → Typy výstupov.</p>" },
        { nadpis: "Odkaz namiesto súboru",
          html: "<p>Keď dokument žije v SharePointe alebo OneDrive, do výstupu vložte jeho odkaz (v SharePointe <i>Kopírovať prepojenie</i>) — musí začínať https://. Appka dokument nesťahuje ani nekopíruje: odkaz otvorí v novej karte a otvorí sa tomu, kto má do SharePointu prístup. V balíku ZIP je výstup s odkazom ako skratka <i>ID_názov.url</i> a v hárku Výstupy v stĺpci Odkaz.</p>" },
        { nadpis: "Balík pre objednávateľa",
          html: "<p>V záložke Spoločný výkaz ťuknite na <b>⬇ Balík so výstupmi (ZIP)</b>: výkaz a súbory výstupov mesiaca premenované na <i>ID_názov</i> (napríklad RZ7-V-001_Zapis.docx); výstup s odkazom ako skratka .url. Výstup bez súboru aj odkazu alebo zmazaný v balíku nebude — okno to ukáže vopred. Všetky výstupy mesiaca bez výkazu, zato s prehľadom v Exceli — [[navod:b2b_vykaz/vystupy-mesiac|stiahnuť výstupy mesiaca]].</p>" },
        { nadpis: "Ako sú súbory chránené",
          html: "<p>Súbor sa uloží zašifrovaný kľúčom projektu a otvoriť ho dá len člen projektu cez appku; každé stiahnutie sa zapíše. Šifrovanie chráni úložisko a zálohy, nie pred prevádzkovateľom servera.</p>" },
        { nadpis: "Aké súbory",
          html: "<p>PDF, Word, Excel, PowerPoint, OpenDocument, obrázky PNG a JPG, text, CSV, e-mail (MSG, EML) a ZIP do 25 MB. Obsah súboru musí sedieť s príponou.</p>" },
        { nadpis: "Opravený súbor",
          html: "<p><b>⬆ Nová verzia</b> nahrá opravený súbor. Staré verzie ostanú a odoslaný výkaz aj jeho balík ukazujú na tú, ktorá platila pri odoslaní.</p>" },
      ],
    },
    {
      id: "vystupy-mesiac",
      nazov: "Stiahnuť všetky výstupy mesiaca s prehľadom",
      kedy: "Výstupy za mesiac treba odovzdať alebo odložiť naraz — so zoznamom v Exceli.",
      kroky: [
        { text: "V záložke <b>Výstupy</b> vyberte mesiac a ťuknite na <b>⬇ Stiahnuť mesiac</b> — je vedľa <b>＋ Výstup</b>.", tlacidlo: "Stiahnuť mesiac" },
        { text: "Okno ukáže, čo pôjde do ZIP, a veľkosť. Vyberte report — <b>interný</b> (s väzbami na záznamy a hodinami) alebo <b>na odoslanie</b> (bez nich) — a ťuknite na <b>Stiahnuť ZIP</b>.", tlacidlo: "Stiahnuť ZIP", snimka: "b2b_vykaz-vystupy-6" },
      ],
      tip: "Len prehľad bez súborov dá Len report XLSX — nič sa pri ňom nesťahuje ani nezapisuje do logu.",
      podrobnosti: [
        { nadpis: "Ktoré výstupy",
          html: "<p>Tie isté, ktoré záložka ukazuje pre zvolený mesiac: výstup s dátumom v mesiaci alebo výstup, na ktorý odkazuje záznam mesiaca (aj s dátumom v inom mesiaci). Zmazané nie.</p>" },
        { nadpis: "Čo je v ZIP",
          html: "<p>Report XLSX a priečinok <i>vystupy</i> so súbormi premenovanými na <i>ID_názov</i> — posledná verzia každého súboru; so zaškrtnutým <b>aj staršie verzie súborov</b> aj predchádzajúce verzie v <i>vystupy/_starsie_verzie</i>. Výstup s odkazom do SharePointu je skratka <i>ID_názov.url</i>. Každé stiahnutie súboru sa zapíše do logu projektu ako pri ⬇ Stiahnuť.</p>" },
        { nadpis: "Report v Exceli",
          html: "<p>Hárok <b>Prehľad</b>: počty (so súborom, len s odkazom, bez súboru aj odkazu, bez typu zo zmluvy), výstupy po typoch zo zmluvy aj po autoroch. Hárok <b>Výstupy</b>: riadok na výstup s typom, dátumom, autormi, stavom a odkazom na súbor v balíku — po rozbalení ZIP ho Excel otvorí kliknutím. Interný report má navyše kontroly, kto súbor nahral, záznamy a hodiny pri výstupe a hárok <b>Väzby</b> (ktorý záznam na ktorý výstup odkazuje). Report na odoslanie nič zo záznamov nenesie.</p>" },
        { nadpis: "Keď sa súbor nestiahne",
          html: "<p>Ostatné sa stiahnu ďalej: chýbajúci súbor v ZIP nebude, v reporte má stav <i>nestiahnutý</i> s dôvodom a appka ho vymenuje. Keď sa nestiahne ani jeden alebo vyprší prihlásenie, ZIP nevznikne. Balík sa skladá v pamäti zariadenia — nad 150 MB to okno povie vopred.</p>" },
      ],
    },
    {
      id: "objednavka",
      nazov: "Pripraviť objednávku pre klienta",
      kedy: "Klient (objednávateľ) vám na ďalší mesiac pošle e-mailovú objednávku a koncept mu pripravujete vy — ktorí experti, koľko hodín a aké činnosti.",
      kroky: [
        { text: "V záložke <b>Objednávky</b> ťuknite na <b>＋ Nová objednávka</b> — predvyplní sa z poslednej na ďalší mesiac.", tlacidlo: "＋ Nová objednávka", snimka: "b2b_vykaz-objednavka-1" },
        { text: "Zaškrtnite expertov z Prílohy 4, zadajte predpokladaný počet ČH na experta, zaškrtnite činnosti zo zmluvy a ťuknite na <b>Uložiť koncept</b>.", tlacidlo: "Uložiť koncept", snimka: "b2b_vykaz-objednavka-2",
          tip: "Pod poľom hodín vidíte hneď súčet a sumu s DPH; pri pozícii aj koľko hodín z rozpočtu ostáva voľných." },
        { text: "Hodiny si môžete spočítať v <b>📅 Spočítať z kalendára</b>: označte dni (pracovné sú predvybrané), zadajte hodín za deň a ťuknite na <b>Použiť</b>.", tlacidlo: "Spočítať z kalendára", snimka: "b2b_vykaz-objednavka-5" },
        { text: "Pri objednávke ťuknite na <b>Náhľad a e-mail</b> a potom na <b>⬇ Koncept pre Outlook (.eml)</b> — alebo <b>Kopírovať formátovaný text</b> a vložte ho do novej správy.", tlacidlo: "Koncept pre Outlook (.eml)", snimka: "b2b_vykaz-objednavka-3" },
        { text: "Keď koncept odíde klientovi, ťuknite na <b>✓ Poslaná klientovi</b>; keď ho pošle späť ako objednávku, na <b>✓ Potvrdená klientom</b> — alebo jeho mail prepošlite na [[navod:b2b_vykaz/email|e-mail projektu]] a potvrdí sa podľa neho.", tlacidlo: "✓ Poslaná klientovi", snimka: "b2b_vykaz-objednavka-4" },
      ],
      tip: "Na ďalší mesiac stačí pri objednávke <b>Kopírovať na ďalší mesiac</b> — experti, hodiny, činnosti aj texty ostanú.",
      podrobnosti: [
        { nadpis: "Čo je v e-maile",
          html: "<p>E-mail má tvar objednávky klienta: zmluva so záznamovým číslom a účinnosťou, súvisiace zmluvy, prijímateľ a poskytovateľ, veta s predmetom a obdobím, tabuľka pozícií (počet expertov, ČH na experta, spolu ČH, cena za ČH s DPH, suma) so súčtom a činnosti po pozíciách. Adresátov doplníte v Outlooku.</p>" },
        { nadpis: "Vlastný text e-mailu",
          html: "<p>Správca projektu upraví text v <b>✉ Šablóna e-mailu</b> (záložka Objednávky): oslovenie, vety aj predmet pre všetky objednávky projektu. Polia v zložených zátvorkách — napríklad {od}, {do}, {spolu_ch} — doplní appka z objednávky a zmluvy; tabuľka, sumy a činnosti sa skladajú vždy z objednávky ako bloky {tabulka} a {cinnosti} na samostatnom riadku. Keď tabuľka nemá mať stĺpec Predpokladaný počet expertov, namiesto {tabulka} patrí {tabulka_bez_poctu}; {mesiac_slovom} doplní mesiac obdobia slovom (december 2026). Náhľad v okne ukazuje poslednú objednávku. <b>↺ Predvolený text</b> vráti tvar predlohy.</p>" },
        { nadpis: "Odkiaľ sú údaje",
          html: "<p>Zo záložky Projekt → <b>Zmluva a nastavenia projektu</b>: názov zmluvy v 2. páde, DIČ a označenie objednávateľa, sídlo, DIČ a IČ DPH poskytovateľa (hlavný dodávateľ), súvisiace zmluvy, sadzby a činnosti pozícií a názov pozície v objednávke. Cena za ČH s DPH je sadzba bez DPH zvýšená o DPH zo zmluvy a zaokrúhlená na centy.</p>" },
        { nadpis: ".eml sa otvorí len na čítanie",
          html: "<p>Klasický Outlook otvorí .eml ako novú správu na odoslanie. Nový alebo webový Outlook ho môže ukázať len na čítanie — vtedy použite <b>Kopírovať formátovaný text</b>; tabuľka sa vloží aj s formátom.</p>" },
        { nadpis: "Stav objednávky",
          html: "<p>Koncept sa dá upraviť a zmazať. Poslaná a potvrdená sa už nemení — <b>Späť do konceptu</b> ju vráti na úpravu. Stav je len záznam pre tím; výkaz ani faktúru nemení. Hodiny expertov v spoločnom výkaze porovnávajú s konceptom, kým mesiac nemá poslanú ani potvrdenú objednávku.</p>" },
        { nadpis: "Koľko hodín zo zmluvy ostáva",
          html: "<p>V záložke Projekt je karta <b>Čerpanie zmluvy</b>: pri každej pozícii rozpočet, vyčerpané (odpracované hodiny do konca zobrazeného mesiaca), objednané (potvrdené objednávky na ďalšie mesiace) a voľné hodiny. Z priemeru posledných troch ukončených mesiacov odhadne, kedy sa rozpočet minie, a porovná to s koncom zmluvy.</p>" },
      ],
    },
    {
      id: "email",
      nazov: "Preposlať objednávku alebo výkaz na e-mail projektu",
      kedy: "Klient poslal objednávku alebo kolega poslal výkaz v Exceli a chcete ich dostať do projektu bez sťahovania a nahrávania.",
      kroky: [
        { text: "V záložke <b>Projekt</b> v karte <b>E-mail projektu</b> skopírujte adresu projektu (správca ju raz vytvorí: zvolí meno — návrh je z kódu projektu — a ťukne na <b>Vytvoriť adresu</b>; potom sa nemení).", tlacidlo: "Kopírovať" },
        { text: "Mail s objednávkou alebo s výkazom (XLSX) prepošlite na túto adresu — ako bežné preposlanie, nie ako prílohu.", tlacidlo: "" },
        { text: "Objednávka čaká v záložke <b>Objednávky</b> v karte <b>Objednávky z e-mailu</b> — ťuknite na <b>Priradiť k objednávke</b>. Výkaz čaká v záložke <b>Projekt</b> v zozname <b>Na spracovanie</b> — ťuknite na <b>Importovať</b>.", tlacidlo: "Priradiť k objednávke", snimka: "b2b_vykaz-email-2" },
        { text: "Pri objednávke skontrolujte porovnanie s vaším konceptom a ťuknite na <b>Potvrdiť objednávku</b> — keď sa mail líši, hodiny a počty expertov sa prevezmú z neho.", tlacidlo: "Potvrdiť objednávku", snimka: "b2b_vykaz-email-3" },
      ],
      tip: "Nič sa neuloží samo — všetko počká na spracovanie. Keď je na adrese niečo nové, nad záložkami svieti pás a počet pri záložke Objednávky (objednávka) alebo Projekt (výkaz a ostatné). Spracovanú objednávku otvoríte v Objednávkach pod „Spracované a odmietnuté“ — tam sa dá z mailu prevziať znova.",
      podrobnosti: [
        { nadpis: "Čo adresa prijme",
          html: "<p>Výkazy v Exceli (XLSX, XLS, CSV), export kalendára (ICS), PDF, Word, obrázky, preposlaný mail (EML, MSG) a ZIP do 15 MB. Telo mailu sa uloží ako objednávka, keď hovorí o objednávke a má obdobie (napr. 1.11.2026 – 30.11.2026). Iné typy sa preskočia a v zozname je napísané prečo.</p>" },
        { nadpis: "Kto adresu vidí",
          html: "<p>Adresu a všetko, čo na ňu príde, vidia členovia projektu. Adresa je náhodná; keď sa dostane k niekomu, komu nepatrí, správca vydá <b>novú adresu</b> a stará prestane prijímať.</p>" },
        { nadpis: "Výkaz za iný mesiac",
          html: "<p>Keď je výkaz za iný mesiac, než máte otvorený, okno importu ponúkne <b>Prepnúť</b> na mesiac súboru a importuje ho tam.</p>" },
        { nadpis: "Kalendár a výkaz podľa odosielateľa",
          html: "<p>Pri exporte kalendára (.ics alebo tabuľka udalostí v Exceli) ťuknite na <b>Importovať z kalendára</b> — otvorí sa ten istý import ako v Mojom mesiaci. Hodiny idú osobe, ktorej kontaktný e-mail sa zhoduje s odosielateľom (dá sa zmeniť); výkaz v Exceli sa jej predvyberie rovnako. Osoba s účtom si svoj kalendár importuje sama. Stretnutia sa čítajú za otvorený mesiac — keď ich súbor má za iný, appka povie za ktorý.</p>" },
      ],
    },
    {
      id: "fakturovat",
      nazov: "Vyfakturovať svoje hodiny",
      kedy: "Výkaz je schválený a svoju časť fakturujete cez vlastnú firmu v eživnostníku.",
      kroky: [
        { text: "V záložke <b>Môj mesiac</b> ťuknite na <b>→ Do Výkazov</b>.", tlacidlo: "→ Do Výkazov", snimka: "b2b_vykaz-fakturovat-1" },
        { text: "V okne odškrtnite dni, ktoré nemajú ísť do vašej faktúry, a ťuknite na <b>Pokračovať do editora</b>.", tlacidlo: "Pokračovať do editora",
          tip: "Hodiny sú tie isté, aké dostane klient v spoločnom výkaze. Odškrtnutý deň si výkaz zapamätá." },
        { text: "Skontrolujte dni, hodiny a číslo zákazky, ktoré prišli z projektu, a ťuknite na <b>Uložiť</b>.", tlacidlo: "Uložiť", snimka: "b2b_vykaz-fakturovat-2" },
        { text: "V [[app:vykazy|Výkazoch]] na karte výkazu ťuknite na <b>🧾 Vystaviť faktúru</b> — [[navod:vykazy/export|ako vyfakturovať výkaz]].", tlacidlo: "Vystaviť faktúru" },
      ],
      tip: "Odberateľa a sadzbu berie faktúra zo zákazkového listu v [[app:dokumenty|Dokumentoch]]. Keď pre zákazku list nie je, appka na to upozorní ešte pred faktúrou.",
      podrobnosti: [
        { nadpis: "Hodiny sa v projekte zmenili",
          html: "<p><b>→ Do Výkazov</b> výkaz aktualizuje: ukáže rozdiel po dňoch v hodinách aj činnostiach a zmení len dni — hlavička a zákazka ostanú, ako ste ich upravili. Odoslaný alebo podpísaný výkaz zmení až po zaškrtnutí <b>Rozumiem, aktualizovať aj tak</b>; vyfakturovaný sa už nemení.</p>" },
        { nadpis: "Ktoré dni idú do faktúry",
          html: "<p>Tie isté hodiny, aké dostane klient v spoločnom výkaze — aj s opravami vo verzii výkazu, pri schválenom výkaze jeho schválená verzia. Deň bez zaradenia na pozíciu klient vo výkaze nemá, preto je odškrtnutý; keď ho fakturovať chcete, zaškrtnite ho. Odškrtnutý deň si výkaz zapamätá a ďalší prenos ho nevráti. Interné záznamy pridáte voľbou <b>Aj interné</b>.</p>" },
        { nadpis: "Výkaz za mesiac už vo Výkazoch mám",
          html: "<p>Keď vo Výkazoch je výkaz za tú istú zákazku a mesiac (napríklad z importu kalendára), okno ponúkne <b>prepojiť</b> ho s projektom — jeho dni nahradia dni z projektu a druhý výkaz (a druhá faktúra) nevznikne. Vyfakturovaný výkaz alebo výkaz za časť mesiaca sa prepojiť nedá.</p>" },
        { nadpis: "Človekodne",
          html: "<p>Výkaz z projektu počíta človekodne z hodín (8 hodín = 1 deň), rovnako ako spoločný výkaz — nie z nastavení výkazov.</p>" },
      ],
    },
    {
      id: "projekt",
      nazov: "Založiť projekt a pozvať tím",
      kedy: "Začínate novú zmluvu a máte právo zakladať projekty.",
      kroky: [
        { text: "V zozname projektov ťuknite na <b>＋ Nový projekt</b>.", tlacidlo: "＋ Nový projekt", snimka: "b2b_vykaz-projekt-1" },
        { text: "Vložte odkaz na zmluvu v Centrálnom registri zmlúv a ťuknite na <b>Načítať</b>.", tlacidlo: "Načítať", snimka: "b2b_vykaz-projekt-2" },
        { text: "Pri prílohe zmluvy ťuknite na <b>Prečítať asistentom</b> a v návrhu ťuknite na <b>Prevziať označené</b>.", tlacidlo: "Prečítať asistentom", snimka: "b2b_vykaz-projekt-3",
          tip: "Pri každom riadku návrhu je strana a bod zmluvy — prevezme sa len to, čo nechávate označené." },
        { text: "Doplňte kód projektu, svoje meno a svoje miesto v Prílohe 4 a ťuknite na <b>Založiť projekt</b>.", tlacidlo: "Založiť projekt",
          tip: "Vložený odkaz na CRZ sa pri založení načíta, aj keď ste nestlačili Načítať. Bez miesta v Prílohe 4 idú vaše hodiny do súhrnu bez miesta — doplníte ho aj neskôr v záložke Projekt." },
        { text: "V záložke <b>Projekt</b> pridajte ľudí cez <b>＋ Osoba</b> a pošlite im pozvánku — <b>pozvať e-mailom</b>.", tlacidlo: "pozvať e-mailom", snimka: "b2b_vykaz-projekt-5" },
      ],
      tip: "Kto ešte nemá účet, dostane e-mail s odkazom; pozvánku prijme len účet s tou istou e-mailovou adresou.",
      podrobnosti: [
        { nadpis: "Kto zakladá projekty",
          html: "<p>B2B služby sú na pozvánku. Projekt zakladá len ten, komu to povolíme; ostatní sa do projektu dostanú pozvánkou od jeho správcu.</p>" },
        { nadpis: "Zmluva nie je v registri",
          html: "<p>Zmluvu prečíta asistent aj z PDF — <b>vybrať PDF</b> v okne nového projektu. Pred odoslaním sa appka opýta, lebo súbor pôjde k poskytovateľovi jazykového modelu.</p>" },
        { nadpis: "Správcovia",
          html: "<p>Správca mení projekt a osoby a pozýva. Ďalšieho správcu určíte pri osobe s účtom — <b>urobiť správcom</b>. Projekt má vždy aspoň jedného.</p>" },
        { nadpis: "Aktivity projektu",
          html: "<p>Opakované úlohy projektu (napríklad „Riadiaci výbor“), ktoré tím vyberá pri zázname, spravuje správca v záložke Projekt, časť <b>Aktivity</b>: <b>＋ Aktivita</b>, <b>upraviť</b> a <b>skryť</b>. Názvy aktivít mesiaca idú klientovi do popisu pracovnej činnosti vo výkaze. Skrytá aktivita sa vo výbere neponúka, záznamy na ňu ostanú.</p>" },
        { nadpis: "Kto čo robí podľa zmluvy",
          html: "<p>V záložke Projekt (aj z Tímu) je po pozíciách náplň zo zmluvy, aktivity, ktoré k pozícii patria, hodiny mesiaca a čo je mimo náplne. Aktivita s väzbou na činnosť pozície patrí tej pozícii sama; ostatné priradí správca v <b>Upraviť priradenie</b> — bez zaškrtnutej pozície je aktivita spoločná (porady, riadiaci výbor). Prácu, ktorú robí viac expertov, správca <b>zdvojí</b> pri aktivite: každá pozícia dostane svoj variant s názvom, ktorý ide klientovi do výkazu (napríklad senior <i>metodické zastrešenie</i>, junior <i>administratívna podpora</i>). <b>✨ Návrh asistenta</b> navrhne priradenia, zdvojenia a názvy bližšie zmluve — prevezme sa len zaškrtnuté. Vo výkaze kontrola upozorní na záznam na aktivite inej pozície; pri nej je <b>riešiť</b> — korekcia na variant alebo výnimka s dôvodom.</p>" },
        { nadpis: "Údaje projektu zo súboru",
          html: "<p>Pozície, miesta a činnosti sa dajú nahrať aj z JSON vo formáte eživnostníka — v záložke Projekt <b>⬆ Nahradiť z JSON</b>.</p>" },
        { nadpis: "Report o stave programu",
          html: "<p>Keď projekt sleduje program s plánom v MS Project, report z neho zostavíte v module [[app:b2b_report|Reporting]] — [[navod:b2b_report/reporting|ako zostaviť report]].</p>" },
        { nadpis: "Zmluva, zákazka a nastavenia",
          html: "<p>V záložke Projekt je časť <b>Zmluva a nastavenia projektu</b>: zmluva, objednávateľ, obdobie,cena, pravidlá výkazu, organizácie, pozície s činnosťami, zoznam expertov, oblasti a typy výstupov — pri každej časti strana a bod zmluvy. Správca ich upraví tlačidlom <b>Upraviť</b>; tam je aj <b>Číslo zákazky</b>, ktoré sa ponúkne vo Výkazoch a pri faktúre.</p>" },
      ],
    },
  ],
},
// ─────────────────────────────────────────────── B2B SLUŽBY · REPORTING
// Samostatný modul od č. 305 (predtým záložka Pracovného výkazu). Prístup
// ako B2B — na pozvánku (nvJeB2b). Snímky sú z vymysleného programu
// (dev/navody/scenare/reporting.js nad dev/reporting/gen_vzorka.js).
// Modul Štatistiky (superdash) je iná vec než štatistiky v reporte: v texte sa
// preto píšu malým písmenom a veľkým len v presnom názve tlačidla (test_navody).
b2b_report: {
  vJednejVete: "Zostaviť roadmapu, QA report a štatistiky programu z plánu MS Project, registrov a počtov v Exceli",
  uvod: "Program je plán v MS Project s registrami — Issue Log, Commitment Tracker, Dependency Log a register zistení —, prípadne aj so štatistickými dátami z Excelu. Program sa otvára zoznamom <b>reportov</b> — každý je k stavu ku dňu a pamätá si súbory, z ktorých vznikol. Rozpracovaný report má kroky kontrola dát, úsudok, náhľad a export. Reporting patrí projektu B2B a vidia ho jeho členovia.",
  ulohy: [
    {
      id: "reporting",
      nazov: "Zostaviť report o stave programu",
      kedy: "Projekt sleduje program s plánom v MS Project a na pravidelný status treba roadmapu. Report sa tvorí na počítači; na mobile je len prehľad uzavretého reportu.",
      kroky: [
        { text: "V module <b>Reporting</b> vyberte projekt, napíšte názov a kód programu a ťuknite na <b>Založiť</b> — program zakladá správca projektu.", tlacidlo: "Založiť", snimka: "b2b_report-reporting-1" },
        { text: "Otvorte program, ťuknite na <b>Nahrať plán</b> a vyberte plán z MS Project (súbor .mpp alebo XML; dá sa aj pretiahnuť na kartu). Skontrolujte navrhnuté fázy, oblasti a cieľový termín a ťuknite na <b>Uložiť profil</b>.", tlacidlo: "Uložiť profil", snimka: "b2b_report-reporting-2" },
        { text: "Ťuknite na <b>+ Nový report</b>. Na jednej obrazovke skontrolujte stav ku dňu (návrh je zo súboru plánu), súbory — oranžový čip <b>nezmenený</b> znamená ten istý súbor ako minule, novší nahráte priamo tu — a s čím report porovnať. Ťuknite na <b>Vytvoriť report</b> a v kroku <b>Kontrola dát</b> si pozrite, čo v pláne a registroch nesedí.", tlacidlo: "+ Nový report", snimka: "b2b_report-reporting-3" },
        { text: "V kroku <b>Úsudok</b> potvrďte alebo zmeňte hodnotenie RAG — farba iná než návrh z dát potrebuje dôvod — a v tabuľke Issue Logu označte kľúčové otázky ★. Pri dlhom registri pomôže hľadanie a filter priority či stavu.", snimka: "b2b_report-reporting-6" },
        { text: "V kroku <b>Náhľad a výber</b> odznačte strany a oblasti, ktoré do reportu nepatria — pri strane alebo v náhľade <b>⛶ Cez celú obrazovku</b> — a vyberte dlaždice na strane Prehľad. V kroku <b>Export</b> stiahnite <b>⬇ Roadmapa (PPTX)</b>, QA report, PDF, HTML alebo dáta v XLSX, prípadne e-mail pre Outlook s prílohami. Keď report odišiel, ťuknite na <b>Uzavrieť report</b>.", tlacidlo: "⬇ Roadmapa (PPTX)", snimka: "b2b_report-reporting-5" },
      ],
      tip: "Náhľad je ten istý obraz, z ktorého sa skladá PowerPoint aj PDF — čo je v náhľade odznačené, v súbore nebude. Koncept nesie na každej strane vodoznak PRACOVNÁ VERZIA.",
      podrobnosti: [
        { nadpis: "Plán z MS Project",
          html: "<p>Appka číta súbor <b>.mpp</b> z MS Project 2010 a novšieho aj MS Project XML (Súbor → Uložiť ako → XML). Z .mpp berie úlohy, termíny, % plnenia, míľniky, väzby, rezervu a vlastné textové polia (Text1–Text30); keď súbor nevie prečítať spoľahlivo — starší MS Project, heslo, poškodenie —, nenahrá ho a poradí uložiť plán ako XML. Plán sa prečíta v prehliadači; na server ide len výťah — úlohy, termíny, % plnenia, väzby a vlastné polia — a pôvodný súbor, oboje šifrovane. Pri ďalšom importe appka ukáže, koľko úloh pribudlo, zmizlo alebo sa premenovalo.</p>" },
        { nadpis: "Registre z Excelu",
          html: "<p>Issue Log, Commitment Tracker a Dependency Log sa nahrávajú z Excelu — aj viac súborov naraz spolu s plánom; či ide o plán alebo ktorý register, appka rozpozná podľa hárku a hlavičky. Appka nájde hárok aj riadok hlavičky, zjednotí stavy a dátumy a v protokole ukáže, čo nesedí — duplicitné ID, dátumy bez roka alebo v americkom tvare, chýbajúce stĺpce. Registre potom vedie appka a Excel je ich vstup aj výstup: nový import je ďalšia verzia a appka pri ňom napíše, koľko riadkov pribudlo, zmenilo sa a zmizlo. V Commitment Trackeri „x“ pri dodávateľovi znamená, že dodávateľ je určený, ale termín ešte nedal — záväzok má stav <b>Čaká na termín dodávateľa</b> a v QA reporte je medzi záväzkami s menom dodávateľa. Pri každom registri je <b>Šablóna</b> — prázdny Excel so zoznamami povolených hodnôt a pokynmi, ktorý appka načíta bez úprav. Plán aj registre môžete aj preposlať e-mailom — adresa je v programe v záložke <b>Vstupy a registre</b>, v karte <b>E-mail programu</b> (adresa projektu doplnená o kód programu). Súbory počkajú zašifrované, kým ťuknete na <b>Načítať</b> alebo <b>Načítať všetky</b>; text mailu sa neukladá. Register zistení sa vedie priamo v appke — [[navod:b2b_report/zistenia|ako viesť register zistení]].</p><p>Stĺpec <b>Ďalšie kroky</b> (NEXT STEPS) appka číta ako denník: záznam začína dátumom, napríklad „28.5.: čaká sa na dodávateľa“. QA report z neho ukáže, ktoré problémy sa od minulého reportu pohli, ktoré stoja a ktoré nemajú záznam; Kontrola dát povie, koľko textu je bez dátumu.</p>" },
        { nadpis: "Človekodni expertov po mesiacoch",
          html: "<p>Report šablóny Analytický projekt vie čerpanie človekodní čítať z Excelu <b>Človekodni expertov</b>: jeden hárok s hlavičkou <b>Mesiac · Výstup / oblasť · stĺpec na každého experta · spolu</b> a pod ňou bloky mesiacov — názov mesiaca v prvom stĺpci (aj zlúčený cez riadky oblastí; rok z rozsahu v zátvorke, napr. „(1.12.-31.12.2026)“, alebo z poradia mesiacov) a v riadkoch oblasti s človekodňami expertov. Riadok nad hlavičkou môže niesť plán MD na experta, stĺpec „Plán…“ za expertmi plán MD na oblasť. Súčtové riadky a stĺpce appka nečíta, súčty ráta sama. Súbor nahráte ako ostatné vstupy (appka ho rozpozná) a vyberiete v Súboroch reportu.</p><p>Strana <b>Čerpanie MD</b> potom ukáže za jeden mesiac <b>oblasti v riadkoch a expertov v stĺpcoch</b> — len oblasti, ktorým sa v mesiaci niekto venoval —, s posledným stĺpcom Spolu a riadkom Spolu za mesiac. Mesiac je predvolene posledný mesiac súboru do stavu ku dňu a zmeníte ho v kroku Úsudok → Čerpanie človekodní. Pás hore porovná čerpanie od začiatku s limitom (limit z profilu, z registra, inak súčet plánu oblastí). So súborom sa hodiny z Pracovného výkazu v reporte nepoužijú; pravidelné dodávky idú na vlastnú stranu.</p><p>Ten istý súbor je aj vstupom <b>Pracovného výkazu</b>. V záložke <b>Objednávky</b> tlačidlo <b>＋ Zo súboru človekodní (XLSX)</b> predvyplní objednávku z vybraného mesiaca: stĺpec experta = pozícia zmluvy (appka ju navrhne podľa názvu, zmeníte ju vo výbere), človekodni × hodiny človekodňa projektu = ČH na experta, obdobie z rozsahu pri mesiaci. Tabuľka v e-maile takej objednávky má v riadkoch oblasti súboru a v stĺpcoch pozície (ČH), pod nimi spolu ČH, cenu a sumu; keď v editore zmeníte hodiny alebo expertov, e-mail sa vráti k tabuľke po pozíciách. Činnosti expertov doplníte v editore. Objednávku skontrolujete v editore a uložíte ako koncept. V záložke <b>Tím</b> tlačidlo <b>⬆ Zo súboru človekodní (XLSX)</b> vytvorí záznamy zobrazeného mesiaca: človekodni experta sa rozložia rovnomerne na jeho voľné pracovné dni ako záznamy bez času s oblasťou v popise (oblasť s názvom aktivity dostane tú aktivitu). Deň, ktorý už hodiny má, sa nemení; keď voľných dní nie je dosť, deň dostane viac hodín a okno to povie. Opakovaný import nahradí len záznamy z tohto importu. Za kolegu s účtom zapisuje správca alebo Management a support.</p>" },
        { nadpis: "Zmeny od minula a trend",
          html: "<p>Nový report sa predvolene porovná s plánom predošlého reportu — po identifikátoroch úloh a k stavu ku dňu každej snímky; pri zakladaní môžete vybrať iný starší report alebo porovnanie vypnúť. Strany <b>Čo sa zmenilo od minula</b>, <b>Podstatné zmeny v projekte</b> a <b>Trend míľnikov</b> ukážu posunuté, novo oneskorené a dokončené míľniky a poklesy postupu; QA report pridá zmeny v registroch. Inú staršiu snímku plánu alebo registrov a body trendu zmeníte v reporte tlačidlom <b>Porovnanie a trend</b> nad krokmi.</p><p>Pevný bod — <b>baseline</b> — vyberiete v profile programu ako jednu z nahratých snímok plánu. Strana <b>Sklz proti baseline</b> ukáže, o koľko sa fázové míľniky oblastí posunuli proti nej; plán v MS Projecte vlastnú baseline mať nemusí.</p>" },
        { nadpis: "Štatistiky v reporte",
          html: "<p>Počty z Excelu — napríklad podania po týždňoch a službách, forma podania alebo notifikácie po dňoch — pridá report ako vlastné strany s dlaždicami a grafmi a ako samostatný súbor: [[navod:b2b_report/statistiky|ako pridať do reportu štatistiky]].</p>" },
        { nadpis: "Finančný report",
          html: "<p>V kroku Úsudok pridáte finančný report — zložky rozpočtu so sumami a farbami. Strana ukáže rozpad v koláčovom grafe; keď celok nesedí so súčtom zložiek, rozdiel svieti červeno. Sumy appka nepredvypĺňa, do nového reportu ich prenesie na prepísanie a jazykovému modelu ich neposiela.</p>" },
        { nadpis: "Hodnotenie QA",
          html: "<p>Pri rozsahu, harmonograme a rizikách appka navrhne farbu RAG z dát a povie prečo; akceptáciu a riadenie hodnotí len QA. Zmenu návrhu aj prepis čísla na dlaždici treba zdôvodniť — výstup ich označí a vypočítanú hodnotu ukáže vedľa. Tlačidlo <b>použiť návrh</b> či <b>použiť vypočítané</b> vráti hodnotu z dát; komentár ostane.</p><p>Uzavretie reportu si zapamätá výsledné farby. Ďalší report pri každej dimenzii ukáže farbu z minula a QA report pridá stranu <b>Vývoj hodnotenia RAG</b> — zhoršenie a zlepšenie proti uzavretým reportom.</p>" },
        { nadpis: "Kritická cesta a rezerva",
          html: "<p>Kritickú cestu appka nepočíta sama — berie ju z plánu, ako ju vypočítal MS Project: úloha je kritická, keď nemá rezervu a nie je hotová. Strana <b>Kritická cesta a rezerva</b> ukáže kritické úlohy a míľniky podľa termínu, potom tie, ktorým ostáva rezerva do 5 dní; záporná rezerva a termín, ktorý už uplynul, svietia červeno. V Gantte majú kritické míľniky jantárový obrys, v Detaile značku ◆. Záporná rezerva — termín alebo obmedzenie v pláne sa nedá dodržať — je aj v Kontrole dát.</p><p>Z .mpp sa berie rezerva uložená pri poslednom prepočte plánu v MS Projecte; XML ju pri uložení prepočíta. Keď .mpp rezervu nemá alebo ju appka nevie spoľahlivo prečítať, strana sa neukáže a Kontrola dát to povie.</p>" },
        { nadpis: "Diagnostika",
          html: "<p>Karta <b>🔬 Diagnostika (experimentálne)</b> v kroku Úsudok odpovedá na otázku, ktorým termínom sa dá veriť a prečo. <b>Skóre dôvery</b> oblasti je 100 bodov mínus zrážky: za rozpory v pláne (vysoký postup a ďaleký termín, nízky postup tesne pred termínom, chýbajúca prvá fáza, míľnik po konci oblasti, okrúhly dátum, oblasť, ktorá mala začať a stojí na 0 %), za sklz posledného míľnika z bodov trendu, za posledný míľnik po termíne a za aktívne problémy z Issue Logu. Každá zrážka má v tabuľke dôvod. Druhá strana zoradí rozpory v pláne a signály z registrov a zmien plánu od najzávažnejších.</p><p>Je to interpretácia dát, nie hodnotenie — dve strany idú do QA reportu (a hárky do XLSX), len keď zaškrtnete <b>Pridať diagnostiku do QA reportu</b>.</p>" },
        { nadpis: "Reporty, vstupy a nastavenie",
          html: "<p>Program má štyri záložky. <b>Reporty</b>: rozpracovaný report hore, pod ním uzavreté — pri každom súbory, z ktorých vznikol (zelený čip = nový súbor oproti predošlému reportu, oranžový = ten istý ako minule), a tlačidlá <b>⬇ PPTX</b> a <b>⬇ PDF</b> na stiahnutie bez otvárania. <b>Porovnanie</b>: ľubovoľné dve obdobia vedľa seba (viac nižšie). <b>Vstupy a registre</b>: knižnica všetkých nahratých súborov s históriou verzií, šablóny, e-mail programu a register zistení. <b>Nastavenie programu</b>: profil a baseline.</p><p>V otvorenom reporte je nad krokmi pás <b>Súbory reportu</b>: tlačidlom <b>Zmeniť súbory</b> vymeníte verziu alebo nahráte novší súbor, tlačidlom <b>Porovnanie a trend</b> zmeníte, s čím sa report porovnáva. Šípkami ‹ › vedľa názvu reportu prejdete na starší alebo novší report; pri neuložených zmenách sa appka opýta.</p><p>Uzavretý report sa otvára stránkou <b>Prehľad obdobia</b>: výstupy na stiahnutie (PowerPoint, QA report, PDF, dáta, e-mail), čo sa zmenilo od porovnávaného reportu (postup, posunuté a dokončené míľniky, zmeny v registroch — tie isté čísla ako strany Zmeny a Zdržania), súbory, z ktorých vznikol, a náhľad strán. Všetko je z uzavretej snímky — presne to, čo sa vtedy odoslalo. Podrobnosti sú v častiach <b>Náhľad strán</b> a <b>Export a Výstupy projektu</b>.</p><p>Záložka <b>Porovnanie</b> postaví vedľa seba ľubovoľné dve obdobia — napríklad október a december, aj keď december sa v reporte porovnáva s novembrom. Vyberiete staršie a novšie obdobie (poradie appka zoradí sama podľa stavu ku dňu) a uvidíte ukazovatele oboch so zmenou (zelená = lepšie, červená = horšie), posunuté míľniky, zmeny v Issue Logu, záväzkoch a závislostiach s rozbaľovacím zoznamom a súbory oboch období. Ukazovatele uzavretého reportu sú zo snímky, rozpracovaného z posledného uloženia. Z prehľadu obdobia sa sem dostanete tlačidlom <b>Porovnať s iným obdobím</b>.</p><p>Rad značiek pod krokmi rozpracovaného reportu ukáže, čo je hotové (✓), čo má upozornenia (⚠), čo je ďalší krok (○) a čo je nepovinné (–); ťuknutie otvorí miesto, kde sa to rieši.</p>" },
        { nadpis: "Dlaždice na strane Prehľad",
          html: "<p>Strana Prehľad nesie najviac šesť dlaždíc — postup programu, skupiny alebo oblasti, oneskorené oblasti, dni do konca a ďalšie. Profil programu dáva predvolený výber; v kroku Náhľad a výber (aj v úprave výberu cez celú obrazovku) ich pre tento report preusporiadate potiahnutím myšou alebo šípkami, vymeníte, pridáte alebo odoberiete. <b>Podľa profilu</b> vráti predvolený výber.</p>" },
        { nadpis: "Pomoc ku kroku",
          html: "<p>Tlačidlo <b>? Čo tu robiť</b> v reporte ukáže, čo sa v práve otvorenom kroku robí, a ponúkne prechod na ďalší krok aj tento návod.</p>" },
        { nadpis: "Náhľad cez celú obrazovku",
          html: "<p>Tlačidlo <b>⛶ Náhľad</b> v reporte otvorí report cez celú obrazovku: roadmapu, QA report alebo oboje vedľa seba. V režime <b>✏ Upraviť výber</b> sa strany a oblasti zapínajú priamo na snímke, pri detaile oneskorenej oblasti aj jej pod-sekcie (balíky); čo do výstupu nepôjde, je stlmené a lišta ukáže, koľko strán súbor bude mať. Zatvára sa klávesom Esc.</p>" },
        { nadpis: "Kontrola dát",
          html: "<p>Krok <b>Kontrola dát</b> ukáže chyby v pláne — chýbajúcu fázu, fázy v zlom poradí, nehotový míľnik so starým rokom alebo na deň pracovného pokoja, fázu, ktorá nie je míľnikom — a súhrn registrov. Appka chyby len ukáže; opravuje ich ten, kto plán vedie. Záväzok spárovaný so zlou úlohou, problém, ktorý sa nemá rátať, alebo neznámy zápis oblasti v registri upravíte s dôvodom — [[navod:b2b_report/vyhodnotenie|ako upraviť vyhodnotenie]].</p>" },
        { nadpis: "Detail oblastí",
          html: "<p>Strana <b>Detail</b> ukáže za každú skupinu jej oblasti s postupom, termínmi fáz a poznámkou — v tabuľke aj s balíkmi pod oblasťou, alebo ako karty. Tvar vyberiete v kroku Náhľad a výber.</p>" },
        { nadpis: "Hárky k bodom OPZ",
          html: "<p>XLSX reportu má hárky k bodom OPZ 5.8, 5.9 a 5.11 v tvare šablón. <b>5.11</b> (analytický report) je predvyplnený z reportu — ukazovatele QA s trendom, hodnotenie RAG s vývojom, postup, zistenia a plnenie odporúčaní, záväzky a závislosti. <b>5.9</b> (podklad pre riadiaci výbor) nesie kľúčové otázky ★ s požadovaným rozhodnutím z Issue Logu a červené hodnotenia. <b>5.8</b> (akceptácia) je tabuľka akceptačných kritérií na vyplnenie, stĺpec Splnené má výber Á / N / Č.</p>" },
        { nadpis: "Výstupy projektu",
          html: "<p>Po uzavretí reportu ponúkne krok Export uloženie súborov reportu do Výstupov projektu — šifrovane a s väzbou na verziu reportu, vidí ich celý tím. Koncept s vodoznakom sa do Výstupov neukladá.</p>" },
        { nadpis: "Oblasti a fázy",
          html: "<p>Oblasť je naviazaná na úlohu plánu jej identifikátorom, nie názvom — premenovanie v pláne ju neodpojí a podobné názvy sa nezlejú. Míľnik patrí fáze podľa textu v názve, ktorý nastavíte v profile.</p>" },
        { nadpis: "Kto čo vidí",
          html: "<p>Programy, vstupy a reporty vidia všetci členovia projektu; rola Management a support ich len číta. Úprava vyhodnotenia nesie dôvod, kto ju urobil a kedy. Údaje sa ukladajú šifrovane; jazykovému modelu ide len agregát reportu pri návrhu textov, a to len keď ho profil programu povolí.</p>" },
        { nadpis: "Návrh textov",
          html: "<p>Keď to profil programu povolí (so súhlasom objednávateľa), v kroku Úsudok tlačidlo <b>Navrhnúť texty</b> pripraví návrh exekutívneho súhrnu, celkového stavu QA a komentárov k hodnoteniu RAG. Model dostane len čísla a termíny reportu s názvami oblastí a fáz z profilu — nie texty registrov, mená, poznámky ani financie. Návrh prevezmete tlačidlom <b>Použiť</b>; v úsudku je označený ako AI návrh, po úprave ako AI návrh, upravený.</p>" },
      ],
    },
    {
      id: "statistiky",
      nazov: "Pridať do reportu štatistiky",
      kedy: "Program má popri pláne aj počty z prevádzky — podania po týždňoch a službách, formu podania, notifikácie po dňoch — a do reportu ich doteraz niekto prepisoval z Excelu ručne.",
      kroky: [
        { text: "V programe otvorte záložku <b>Vstupy a registre</b> a pri riadku <b>Štatistické dáta</b> ťuknite na <b>Nahrať</b> — vyberte jeden alebo viac súborov XLSX naraz. Ďalší súbor neskôr pridáte tlačidlom <b>Pridať alebo vymeniť súbor</b>.", tlacidlo: "Pridať alebo vymeniť súbor", snimka: "b2b_report-statistiky-1",
          tip: "Všetky nahraté súbory tvoria jeden vstup: nový súbor sa k nim pridá a vymení len hárok s rovnakým názvom." },
        { text: "V záložke <b>Nastavenie programu</b> ťuknite na <b>Upraviť profil</b> a v karte štatistík na <b>Navrhnúť zo súborov a upraviť</b>. V číselníku dajte položkám krátke názvy a skupiny, skontrolujte snímky a ich dlaždice a ťuknite na <b>Uložiť profil</b>.", tlacidlo: "Navrhnúť zo súborov a upraviť", snimka: "b2b_report-statistiky-2",
          tip: "Rovnaký krátky názov zlúči viac položiek do jednej — napríklad starú a novú verziu toho istého formulára." },
        { text: "Založte report tlačidlom <b>+ Nový report</b> — štatistické dáta si vezme sám; do rozpracovaného reportu ich pridáte cez <b>Zmeniť súbory</b>. V kroku <b>Kontrola dát</b> si pozrite kartu štatistík: súčty ráta report z riadkov a upozorní, keď súčet v súbore nesedí alebo položka nie je v číselníku.", tlacidlo: "Zmeniť súbory", snimka: "b2b_report-statistiky-3" },
        { text: "V kroku <b>Úsudok</b> nastavte v karte štatistík <b>Dáta do</b> — deň, ku ktorému sa čísla rátajú; prázdne pole znamená stav ku dňu reportu. Pod ním môžete pri každej snímke s grafom prepísať text bloku „Čo čísla hovoria“; prázdne pole nechá automatický text z dát.", tlacidlo: "Dáta do", snimka: "b2b_report-statistiky-4" },
        { text: "V kroku <b>Náhľad a výber</b> rozhodnite prepínačom <b>Štatistiky aj v hlavnom reporte</b>, či ich strany pôjdu aj na koniec hlavného reportu. V kroku <b>Export</b> stiahnite <b>⬇ Štatistiky (PPTX)</b> alebo <b>⬇ Štatistiky (PDF)</b> — vlastný súbor vznikne vždy.", tlacidlo: "⬇ Štatistiky (PPTX)", snimka: "b2b_report-statistiky-5" },
      ],
      tip: "Čo čísla znamenajú — krátke názvy, skupiny a zloženie snímok — je nastavenie programu, nie jedného reportu: platí pre každý ďalší report a dá sa stiahnuť do súboru a načítať v inom programe.",
      podrobnosti: [
        { nadpis: "Aké súbory appka prečíta",
          html: "<p>Súbor XLSX s počtami. Hárok appka spozná podľa tvaru, nie podľa názvu: položky po týždňoch (hlavička z čísel týždňov), položky podľa rozmerov (napríklad forma podania), denný rad so stĺpcom dátumov a denný rad s dvojriadkovou hlavičkou, kde prvý riadok je položka a druhý miera. Súčtové riadky a stĺpce nečíta ako dáta — súčty ráta z riadkov a so súborom ich len porovná. Pomlčka v bunke znamená „ešte nespustené“, nie nulu. Hárok bez tabuľky s počtami preskočí a pri vstupe to napíše. Súbory môžete aj pretiahnuť do poľa nad vstupmi — že ide o štatistické dáta, appka rozpozná.</p>" },
        { nadpis: "Viac súborov, jeden vstup",
          html: "<p>Vstup štatistík je jeden a skladá sa zo všetkých nahratých súborov — pri vstupe vidíte, ktoré to sú a aké hárky nesú. Ďalší súbor sa pridá; hárok s rovnakým názvom nahradí staršiu tabuľku ako novšia verzia tých istých dát. Keď je rovnomenný hárok v dvoch súboroch nahratých naraz, appka na to upozorní a ostane len z jedného — premenujte hárok v jednom z nich a nahrajte oba znova. Každé nahratie je nová verzia vstupu pod <b>História verzií</b>; report si pamätá tú, z ktorej vznikol.</p>" },
        { nadpis: "Číselník, miery a snímky",
          html: "<p>Číselník dáva položkám zo súboru krátky názov, skupinu a poradie; názvy mier premenujú stĺpce súboru. Snímka je <b>Prehľad</b> (dlaždice, stĺpcový graf po týždňoch a tabuľka vedľa neho), <b>Tabuľka položiek</b> (medzisúčty skupín a položky pod nimi) alebo <b>Rebríček</b> (pruhy zostupne podľa položiek, skupín alebo mier, voliteľne v pomere k inej miere — napríklad koľko z prijatých sa odoslalo). Dlaždíc je na snímke najviac päť: súčet, podiel v %, priemer na pracovný deň alebo týždeň, posledné úplné obdobie, vývoj posledných týždňov a počet položiek. Rôzne miery denného radu sa nesčítajú — dlaždica alebo snímka si vyberie, ktoré ráta.</p><p>Bez vlastného nastavenia ide report podľa automatického návrhu zo súborov. <b>Doplniť číselník zo súborov</b> pridá položky a miery, ktoré v číselníku chýbajú, a snímky nechá; <b>Navrhnúť snímky nanovo</b> ich zloží znova z tvaru tabuliek. <b>⬇ Nastavenie do súboru</b> a <b>⬆ Nastavenie zo súboru</b> prenesú nastavenie do iného programu.</p>" },
        { nadpis: "Dáta do a neúplné týždne",
          html: "<p>Denné dáta a týždne sa orežú k dňu <b>Dáta do</b>. Týždeň, ktorý dáta nepokrývajú celý, ostáva v súčtoch, ale graf v čase ho nekreslí a snímka to pod grafom napíše. Tabuľka bez času sa orezať nedá — keď nesie súčty po dátume reportu, Kontrola dát na to upozorní, rovnako ako na súbory, ktoré nekončia v ten istý deň.</p>" },
        { nadpis: "Zmeny oproti minulému reportu",
          html: "<p>Od druhého reportu ukážu dlaždice zmenu oproti predošlému reportu, ktorý štatistické dáta mal — je to ten istý výpočet nad jeho súbormi k jeho dňu „Dáta do“, s dnešným číselníkom. Podiel sa mení v percentuálnych bodoch; položka, ktorú minulý report nemal, je „nové“. Strana <b>Vývoj ukazovateľov</b> postaví vedľa seba až päť minulých reportov a tento. Keď sa porovnať nedá — minulý report tabuľku nemal, mal dáta od iného dňa alebo rovnaký či neskorší koniec dát —, zmena sa neukáže a Kontrola dát povie prečo.</p>" },
        { nadpis: "Report len zo štatistík",
          html: "<p>Program nemusí mať plán: v záložke Reporty nahráte súbory tlačidlom <b>Nahrať štatistiky</b> a tlačidlom <b>Nastaviť štatistiky</b> potvrdíte návrh snímok. Keď program plán má, obrazovka nového reportu ponúkne <b>Druh reportu</b> — <b>Úplný report</b> alebo <b>Len štatistiky</b>, napríklad týždenne medzi mesačnými úplnými reportmi. Taký report má stranu Súhrn a snímky štatistík, stav ku dňu navrhne appka z posledného dňa dát a porovnáva sa s predošlým reportom, ktorý štatistické dáta mal. Na jeden deň môže mať program jeden report.</p>" },
        { nadpis: "Návrh komentárov modelom",
          html: "<p>Keď profil programu povoľuje návrh textov, tlačidlo <b>Navrhnúť texty</b> v kroku Úsudok navrhne aj komentáre k snímkam štatistík. Model dostane len čísla snímok s názvami položiek, skupín a mier z číselníka v profile — nie súbory, denné rady ani položky mimo číselníka. Kým program ide podľa automatického návrhu bez uloženého nastavenia, zo štatistík modelu nejde nič. Prevzatý komentár je označený ako AI návrh.</p>" },
        { nadpis: "Kde všade sa štatistiky objavia",
          html: "<p>Vlastný súbor PowerPoint a PDF, časť v HTML reporte, hárky s ukazovateľmi, položkami a dátami v čase v XLSX, príloha e-mailu pre Outlook a po uzavretí reportu Výstupy projektu. PDF celého reportu ich nesie raz. Ukazovateľ snímky sa dá dať aj ako dlaždica na stranu Prehľad — v kroku Náhľad a výber ho nájdete medzi metrikami dlaždíc.</p>" },
      ],
    },
    {
      id: "vyhodnotenie",
      nazov: "Upraviť vyhodnotenie registrov",
      kedy: "Problém z Issue Logu sa nemá rátať do ukazovateľov, záväzok sa nespároval so správnou úlohou plánu, alebo appka nepozná zápis oblasti v registri.",
      kroky: [
        { text: "V kroku <b>Úsudok</b> v tabuľke Issue Logu ťuknite pri probléme na <b>Nezapočítať</b> a napíšte dôvod. Problém ostane v registri aj vo výstupe, ukazovatele ho nerátajú.", tlacidlo: "Nezapočítať", snimka: "b2b_report-vyhodnotenie-1" },
        { text: "V kroku <b>Kontrola dát</b> v časti Záväzky zadajte pri záväzku UID úlohy z MS Projectu, alebo vyberte stav a napíšte dôvod — výstup ho označí „(ručne)“.", snimka: "b2b_report-vyhodnotenie-2" },
        { text: "V časti <b>Oblasti v registroch</b> priraďte neznámy zápis k oblasti programu alebo k celému programu, prípadne ho vynechajte.", snimka: "b2b_report-vyhodnotenie-3" },
      ],
      tip: "Úpravy patria programu, nie reportu — platia pre každý ďalší report aj import. Keď sa ID v registri zmení, úprava sa ukáže medzi osirelými a dá sa odstrániť.",
      podrobnosti: [
        { nadpis: "Dôvod a história",
          html: "<p>Každá úprava nesie dôvod, kto ju urobil a kedy; zrušenie úpravy (Započítať, prázdny stav) ju odstráni celú. Keď medzitým upravil vyhodnotenie niekto iný, appka to povie a načíta jeho stav.</p>" },
        { nadpis: "Oblasti v registroch",
          html: "<p>Zápis oblasti sa páruje celý, nie po častiach — A14 nie je A1. Ručné priradenie má prednosť pred automatikou; zápis priradený k celému programu sa do problémov jednotlivých oblastí nerozpočíta. QA report podľa toho ukáže počet problémov pri každej oblasti.</p>" },
      ],
    },
    {
      id: "verzie",
      nazov: "Upraviť register a jeho verzie",
      kedy: "V Issue Logu, Commitment Trackeri alebo Dependency Logu treba opraviť stav, doplniť problém alebo riadok vymazať — bez prepisovania Excelu. Registre vedie appka; Excel je ich vstup aj výstup.",
      kroky: [
        { text: "Otvorte program, prejdite na záložku <b>Vstupy a registre</b> a pri registri ťuknite na <b>Upraviť</b>. Otvorí sa jeho posledná verzia.", tlacidlo: "Upraviť", snimka: "b2b_report-verzie-1" },
        { text: "Rozbaľte riadok a prepíšte bunky — stav, prioritu, termín, ďalšie kroky. <b>+ Nový riadok</b> pridá záznam, <b>Vymazať riadok</b> ho odoberie. Hotové uložte tlačidlom <b>Uložiť ako novú verziu</b>.", tlacidlo: "Uložiť ako novú verziu", snimka: "b2b_report-verzie-2" },
        { text: "Staršie verzie sú pod <b>História verzií</b> pri registri: kto a kedy ich uložil a koľko riadkov pribudlo, zmenilo sa a zmizlo. <b>Zobraziť</b> otvorí verziu na čítanie aj s rozdielom oproti poslednej; <b>Obnoviť túto verziu</b> z nej urobí novú.", tlacidlo: "Obnoviť túto verziu", snimka: "b2b_report-verzie-3" },
      ],
      tip: "Bunky sa čítajú presne ako z Excelu — „Closed“ je uzavretý problém, dátum píšte ako d. m. rrrr. ⬇ XLSX stiahne verziu v tvare šablóny; jej nový import je ďalšia verzia.",
      podrobnosti: [
        { nadpis: "Verzie a mazanie",
          html: "<p>Každé uloženie aj import je nová verzia s dátumom a menom toho, kto ju uložil. Vymazaný riadok v novej verzii nebude, predošlé verzie ho zachovajú — v histórii ho nájdete. Report berie verziu, ktorá platila pri jeho zostavení; nový report ponúkne poslednú. Plán sa v appke neupravuje — nová verzia plánu je nový súbor z MS Project.</p>" },
        { nadpis: "Keď upravuje viac ľudí",
          html: "<p>Pred uložením appka overí, či medzičasom nepribudla novšia verzia (kolega uložil úpravu alebo nahral Excel). Ak áno, povie kto a kedy a vaša verzia ju nahradí, len keď to potvrdíte — jeho zmeny ostanú v histórii a dajú sa obnoviť.</p>" },
      ],
    },
    {
      id: "zistenia",
      nazov: "Viesť register zistení",
      kedy: "Dohľad kvality (QA) eviduje zistenia a odporúčania k programu. Register sa vedie v appke a QA report berie jeho aktuálny stav.",
      kroky: [
        { text: "Otvorte program v module <b>Reporting</b>, prejdite na záložku <b>Vstupy a registre</b> a pri Registri zistení ťuknite na <b>Otvoriť register</b>.", tlacidlo: "Otvoriť register", snimka: "b2b_report-zistenia-1" },
        { text: "Ťuknite na <b>+ Nové zistenie</b>, vyplňte zistenie, závažnosť, odporúčanie a termín a ťuknite na <b>Uložiť</b>. Zistenia z Excelu pridáte cez <b>Import z Excelu</b>.", tlacidlo: "+ Nové zistenie", snimka: "b2b_report-zistenia-2" },
      ],
      tip: "Číslo zistenia (QA-01, QA-02…) dáva appka a po zrušení sa znova nepoužije. Import z Excelu pridá len zistenia s novým číslom — to, čo je v appke, neprepíše.",
      podrobnosti: [
        { nadpis: "Zrušenie a história",
          html: "<p>Zistenie sa ruší s dôvodom — ostane v registri medzi zrušenými a dá sa obnoviť —, alebo sa <b>vymaže</b>: v novej verzii registra nebude, predošlé verzie ho zachovajú. Číslo zrušeného ani vymazaného zistenia sa znova nepoužije. Každé uloženie je nová verzia; pod <b>História verzií</b> otvoríte staršiu na čítanie a <b>Obnoviť túto verziu</b> z nej urobí novú. Keď medzitým uložil register niekto iný, appka to povie a načíta jeho stav. Uzavretie reportu zamkne stav zistení do jeho snímky.</p>" },
      ],
    },
  ],
},
// ───────────────────────────────────────────────────────────────────────

},
};
