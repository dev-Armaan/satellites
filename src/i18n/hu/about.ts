/**
 * Hungarian copy for the About page ("Így működik.", src/ui/pages/AboutPage.tsx; see docs/i18n/hu.md §1, §2, §3.6,
 * §3.7, §4, §5, §8.1): every heading, paragraph, fact, credit and key.
 *
 * Why it reads this way:
 *  - The title is «Így / működik.»: a display headline is declarative with a full stop (§1.1), and «Hogyan működik.»
 *    would be a question that lost its mark. The accent is the verb, the full stop outside it.
 *  - About is the owner's plain voice: te, a little more conversational than the results, "we" only through the verb
 *    ending («kiszámoljuk», «megnézzük», «nem olvassuk ki») and «mi» only for contrast («mi pedig hatóránként…», «nem
 *    mi készítettük»). "Your" is the possessive suffix («a pontod», «a böngésződ», «a képernyődhöz»). The questions
 *    are the ones a reader would ask («Ez élő?», «Lát engem?», the guide's own). «Te nem vagy rajta.» keeps its
 *    pronoun on purpose: it is set against the car in the sentence before.
 *  - Glossary words throughout: «áthaladás», «képpont», «üzemeltető», «hatótávolságon belül», «irányítható kamera»,
 *    «követési adatok» (never «figyel» for tracking, §1.4). «fotó» only where the English says photo about Sentinel-2,
 *    Landsat or daylight cameras; anything that can be radar, a mosaic or a full-disc frame is «felvétel» (§0), so the
 *    lede, the archives paragraph, verdictMore, the privacy row and the footer say «felvétel». A spectral band is
 *    «csatorna», as in sats.ts and the pass view («sáv» is the swath).
 *  - "Spy satellites" is «felderítő műholdak», the Hungarian term for reconnaissance satellites: §2.3 keeps
 *    «kémműhold» out of the product.
 *  - The credits section is «Készítők és források»: its rows are the maker, the ask, the data's sources and the
 *    typefaces' makers, and «Források» alone would leave the first and the last out. An image is matched to the
 *    pass «amelyiken készült»: a pass is an event, it makes nothing.
 *  - The tilting row quotes the verdict's title in „…” («Ide nézhetett», §3.6); verdictMore is the next sentence after
 *    each definition from the 'verdicts' namespace, and «megtette-e» follows the could definition's «odanézett-e».
 *  - No name takes a suffix: satellites and services are subjects, stand after a colon, or lend the case to our noun
 *    («a Sentinel-1 radarjának», «az SGP4 nevű … pályamodellel», «a Nominatim szolgáltatáshoz»). The loaded count
 *    stands before its singular noun («16 893 objektumot»), zero is its own sentence («egyetlen objektumot sem»,
 *    §5.3), and the stamp follows a colon. The one exception is «az X-en»: fixed copy, and how Hungarian writes it.
 *  - The north arrow is «É», as the photo viewer labels it (gallery.ts). The privacy rows say exactly what the
 *    English says, with no reassurance added (§8.1); a cookie is «süti», which a host «elhelyez». Licence lines,
 *    product, agency and person names stay as they are; OpenStreetMap's credit is in its Hungarian form. A number
 *    is tied to its unit by a no-break space (§6.3).
 */
import type en from '../en/about'
import type { AboutPart, LinkPart } from '../en/about'
import { fmt } from '../../../api/_lib/i18n/format'
import { accent, num, type Part, type Rich } from '../../../api/_lib/i18n/parts'

const f = fmt('hu')

const link = (...parts: Part[]): LinkPart => ({ link: parts })

/** A count as it is set: grouped from five digits («16 893»), a fraction kept. */
const count = (n: number) => (Number.isInteger(n) ? f.int(n) : f.dec(n, 1))

const about: typeof en = {
  bar: 'Névjegy',
  close: 'Bezárás',
  sectionsLabel: 'Szakaszok',
  title: [['Így'], [accent('működik'), '.']] as Rich[],
  lede: 'Válassz egy pontot a Földön. Kiszámoljuk, mely műholdak haladtak el fölötte az elmúlt héten, aztán megkeressük a felvételeiket. Az egész a böngésződben fut, nyilvános adatokkal.',

  sections: {
    short: 'Röviden',
    method: 'Így keressük az áthaladásokat',
    words: 'Mit jelentenek a címkék',
    accuracy: 'Amit nem látunk',
    privacy: 'Adatvédelem',
    credits: 'Készítők és források',
    keys: 'Billentyűzet',
  },

  short: {
    live: {
      term: 'Ez élő?',
      text: 'Nem egészen. A fotók néhány óra vagy egy-két nap múlva kerülnek be az archívumokba, így a legfrissebb áthaladásokhoz lehet, hogy még nincs fotó.',
    },
    seeMe: {
      term: 'Lát engem?',
      text: 'Nem. Itt egy képpont legjobb esetben 10\u00a0m-es. Egy autó egyetlen képpont. Te nem vagy rajta.',
    },
    every: {
      term: 'Ez az összes műhold?',
      text: 'Nem. A katonai és a felderítő műholdak többnyire nincsenek benne a nyilvános katalógusokban, a cégek pedig nem árulják el, hová irányítják a kameráikat.',
    },
  },

  method: {
    orbits: [
      'Minden Föld körül keringő objektumhoz tartozik egy nyilvános számsor, amely leírja a pályáját. A ',
      link('CelesTrak'),
      ' az amerikai űrhaderő követési adataiból teszi közzé ezeket, mi pedig hatóránként letöltünk egy friss másolatot.',
    ] as AboutPart[],
    // The stamp after a colon, so it takes no suffix; zero is its own sentence (§5.3).
    loaded: (n: number, stamp: string): AboutPart[] =>
      n <= 0
        ? ['Ez az oldal egyetlen objektumot sem töltött be. A katalógus letöltve: ', num(stamp), '.']
        : ['Ez az oldal ', num(count(n)), '\u00a0objektumot töltött be. A katalógus letöltve: ', num(stamp), '.'],
    sgp4: 'Minden műhold elmúlt hét napját végigszámoljuk az SGP4 nevű szabványos pályamodellel, és feljegyzünk minden alkalmat, amikor a pontod beleesett abba, amit a műhold láthatott.',
    facts: {
      straightDown: {
        term: 'Egyenesen lefelé',
        text: 'A Sentinel-2 és a Landsat egyenesen lefelé néz, egy sávnyi földre: a Sentinel-2 sávja körülbelül 290\u00a0km széles, a Landsat sávja 185\u00a0km. Ebben a sávban kell lenned.',
      },
      tilting: {
        term: 'Irányítható kamerák',
        text: 'Sok kereskedelmi műhold 30–45 fokkal oldalra tud dőlni. Ha hatótávolságon belül voltál, az áthaladás „Ide nézhetett” besorolást kap.',
      },
      daylight: {
        term: 'Nappali fény',
        text: 'A hagyományos kameráknak napfény kell. Sötétben az áthaladás sosem számít fotónak.',
      },
      radar: {
        term: 'Radar',
        text: 'A Sentinel-1 és a NISAR radarjának nem kell napfény. Mikrohullámokat bocsát ki, és a visszhangjukat rögzíti, így átlát a felhőn, és éjjel is lát; a műhold nyomvonalától oldalra néz. A felvételeik is nyilvánosak, ezért megmutatjuk őket, szürkében: ami világos, az egyenetlen talaj és épület; ami sötét, az nyugodt víz.',
      },
      weather: {
        term: 'Időjárási műholdak',
        text: 'Néhány közülük az Egyenlítő fölött áll, és 10\u00a0percenként a fél bolygót figyeli. Ha a Föld feléjük eső oldalán vagy, minden képkockán rajta vagy.',
      },
    },
    archives:
      'Ezután átnézzük a képarchívumokat (Microsoft Planetary Computer, Element 84 és NASA), és minden felvételt párosítunk azzal az áthaladással, amelyiken készült. Minden felvétel, amit látsz, valódi: a pontod köré vágtuk.',
    photoFacts: {
      touchUps: {
        term: 'Utómunka',
        text: 'A Sentinel-2 és a Landsat fotóinak színeit kiegyensúlyozzuk, a képet simítjuk és enyhén élesítjük a képernyődhöz, az egész képen ugyanúgy. Semmit nem adunk hozzá, és semmit nem veszünk el.',
      },
      whichWayUp: {
        term: 'Merre van fönt',
        text: 'A Sentinel-2 és a Landsat fotói megtartják azt a térképi rácsot, amelyet az archívum a helyedhez használ, így észak néhány fokkal eltérhet a függőlegestől. Ha megnyitsz egy fotót, az É betűs nyíl pontosan megmutatja, merre van.',
      },
    },
  },

  verdictMore: {
    imaged: 'Ha megmutatjuk, az maga a valódi felvétel.',
    likely: 'A felvétel még nem nyilvános, vagy a felhők miatt kidobták.',
    could: 'Nem tudhatjuk, tényleg megtette-e.',
    overhead: '',
  },

  accuracy: {
    positions: {
      term: 'Pontos pozíciók',
      text: 'A nyilvános pályaadatok nagyjából egy kilométerre pontosak, és naponta egy kicsit elcsúsznak. Az időpontok néhány másodperccel eltérhetnek.',
    },
    secret: {
      term: 'Titkos műholdak',
      text: 'A Föld körül keringő legjobb kamerák közül néhány hadseregeké. Ezek itt nem jelennek meg.',
    },
    clouds: {
      term: 'Felhők',
      text: 'Sok fotón csak felhő látszik. Ha az archívum megadja, hol van felhő, megnézzük azt a képpontot, amelyik épp a pontod fölött van, és szólunk.',
    },
    delays: { term: 'Késések', text: 'A fotók akár egy-két napot is késhetnek.' },
  },

  privacy: {
    where: { term: 'Hol fut', text: 'A pályákat a böngésződ számolja ki.' },
    kept: {
      term: 'Mit tárolunk',
      text: 'A kereséseket település és egy nagyjából 10\u00a0km-es terület szerint számoljuk, a pontos helyed szerint soha, és összeszámoljuk, mit nyitnak meg és mit osztanak meg. Nincs IP-cím, nincs saját süti, és nincs semmi, ami az egyik látogatást a következőhöz kötné.',
    },
    others: {
      term: 'Ki más látja',
      text: 'A legtöbb helynév az oldalba épített listából jön. A többi keresés az Open-Meteo, a Photon vagy a Nominatim szolgáltatáshoz megy. A felvételek közvetlenül az archívumokból töltődnek be. A tárhelyszolgáltatónk sütik nélkül számolja az oldalmegtekintéseket és méri a sebességet, és elhelyezhet egyetlen biztonsági sütit, hogy megkülönböztesse az embereket a botoktól. Ezt mi soha nem olvassuk ki.',
    },
    links: {
      term: 'Megosztási linkek',
      text: 'Csak akkor készülnek, ha megosztasz valamit. Akinek megvan a link, látja a hely nevét, egy nagyjából 1\u00a0km-re kerekített pontot és az általad választott áthaladást.',
    },
  },

  credits: {
    madeBy: { who: 'Készítette', text: (handle: string): AboutPart[] => ['Armaan, ', link(handle), ' az X-en'] },
    support: { who: 'Támogatás', text: [link('Segíts, hogy a Watched ingyenes maradjon :)')] as AboutPart[] },
    gibs: 'A felvételek a NASA GIBS szolgáltatásából származnak, amely az EOSDIS része. GOES a NOAA és a CIRA, Himawari a JMA révén.',
    archives: {
      who: 'Archívumok',
      text: 'Microsoft Planetary Computer és Element 84 Earth Search; a Landsat 15\u00a0m-es csatornája a Copernicus Data Space Ecosystem rendszeréből.',
    },
    orbits: { who: 'Pályák', text: 'Pályaelemek: CelesTrak. SGP4: satellite.js.' },
    placeNames: { who: 'Helynevek', text: 'Photon: komoot. Térképadatok © OpenStreetMap közreműködők (ODbL).' },
    textures: {
      who: 'Földtextúrák',
      text: 'Solar System Scope (CC BY 4.0), a NASA Blue Marble és Black Marble képei alapján.',
    },
    type: {
      who: 'Betűtípusok',
      text: 'Instrument Sans és Serif: Instrument. Martian Mono: Evil Martians (SIL OFL).',
    },
  },

  keys: {
    search: 'Hely keresése',
    suggestions: 'Lépkedés a javaslatok között',
    choose: 'Kiválasztás',
    passes: 'Lépkedés az áthaladások között',
    photos: 'Előző / következő felvétel',
    expand: 'Felvétel megnyitása nagyban',
    zoom: 'Nagyítás (nagyban megnyitva)',
    play: 'Visszajátszás indítása vagy szüneteltetése',
    back: 'Vissza vagy bezárás',
    help: 'Ez az oldal',
  },
  keyNames: { enter: 'Enter', space: 'Szóköz', esc: 'Esc' },

  builtBy: (handle: string): AboutPart[] => ['Készítette: ', link(handle)],
  footerNote: 'Nyilvános adatokból készült. Ezeket a felvételeket nem mi készítettük.',
}
export default about
