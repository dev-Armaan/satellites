/**
 * Hungarian copy for the results panel (see docs/i18n/hu.md §3.3, §3.6, §3.7, §5, §6, §7): the headline and its second
 * line, the reasons no image was made public, the summary's readouts and footnotes, the computing readout, the headers
 * and footer, the timeline, the replay controls, the plan view, the geostationary rows, the pictures' product lines
 * and the time-lapse row.
 *
 * Why it is built this way:
 *  - **No suffix on an inserted name** (§5.1). A Hungarian case ending follows the name's vowels, sound and spelling
 *    («Waterloot, Párizst, Bordeaux-t»), which code cannot know, so the place stands only where it is bare: before a
 *    postposition («Waterloo fölött») or before a colon («Waterloo: a hét megosztása»), and it always OPENS its
 *    sentence, title or accessible name («Waterloo fölött elhaladó műholdak»): there a bare name reads as a title (so
 *    «Eiffel-torony», which after a verb or a noun would want an article, still reads right). The headline is
 *    «*Waterloo* fölött az elmúlt 7 napban **256 műhold figyelt**.», the count in the focus slot before the verb.
 *    English's "the" before seas and deserts is nothing here: the accent is the label as it arrives. Prose under the
 *    headline says «ez a hely», «fölötte», «innen» (§1.4).
 *  - **A satellite's article is computed** by `az()` wherever its name stands in a sentence («Waterloo fölött a
 *    Sentinel-2C figyelt», «az ISS felszíni nyomvonala», each name of the radar list), never typed and never a suffix:
 *    where a case is needed the possessed noun of ours carries it («a Sentinel-2C felvétele»). Rows, chips and names
 *    before a colon stay bare. A nameless satellite is «egy műhold», written by the frame (§5.2).
 *  - **A noun after a numeral is singular, and so is its verb** («1 műhold», «256 műhold figyelt», «31 felvételt»), so
 *    CLDR's `one` and `other` are the same words here and the count messages write them once; `f.plural` is used where
 *    English says one as a word («egyszer» / «3 alkalommal», «percenként» / «10 percenként»). «-szor/-szer/-ször» and
 *    a spelled ordinal ending never go on a number (they harmonise): «3 alkalommal». A position is the ordinal written
 *    with its full stop, which is only punctuation: «3. áthaladás, összesen 31». Zero is its own sentence («egyetlen …
 *    sem», «nincs»), never «0 műhold» (§5.3).
 *  - **The second line** is «31 felvételt tettek közzé.»: «közzétesz» is the one verb for "made public" on every
 *    screen (the card must say the same sentence on one line, §3.3), the impersonal plural is Hungarian's passive
 *    (§2.2), and «Legalább », the strong part shown only while the count can grow, stands before the number, so the
 *    sentence reads with and without it. «felvétel», never «fotó»: the count holds mosaics, radar and full-disc images.
 *  - **Verdicts are named by their titles**, title first, then a colon and the count with its unit («Figyelte: 12
 *    áthaladás»): the titles are finite verbs, and a bare «12 figyelte» does not parse (§3.6).
 *  - **Buttons** are action nouns («Megosztás», «Bezárás», «Mégse», «Újra»); invitations speak in te («Keress másik
 *    helyet», «Mutasd a legtisztábbat») (§1.3). Three labels are shorter than the glossary's first word because their
 *    row has no room (§7); each says why where it stands: the footer's «Lejátszás», the crumb «Áthaladások», the plan
 *    corner «Észak fönt».
 *  - Days come from the hu 'time' namespace («nov. 1., V», «okt. 29.», «nov. 1. → 8.»), so this panel and the pass list
 *    write a day the same way; a date never takes «-án/-én» (the old window is «okt. 29. és nov. 5. között», §5.4).
 *    Numbers come from fmt('hu') («7,46», «1715», «12 345»). A number is tied to its noun or unit, and a clock to its
 *    zone, by a no-break space (§6.7); clocks, zones, coordinates and UTC stamps arrive written and stay international.
 *    Mono labels are stored in sentence case and uppercased by CSS.
 */
import type en from '../en/results'
import type { PlaceWhen, UtcWhen, WindowWhen } from '../en/results'
import { fmt } from '../../../api/_lib/i18n/format'
import { accent, num, strong, type Part, type Rich } from '../../../api/_lib/i18n/parts'
import { withAz, WithAz } from '../../../api/_lib/i18n/card/huNames'
import type { Pass, SatCategory } from '@/types'
import { localParts, type DateFields } from '@/ui/results/lib/time'
import huTime from './time'
import huVerdicts from './verdicts'

const f = fmt('hu')
type Verdict = Pass['verdict']
const VERDICTS: readonly Verdict[] = ['imaged', 'likely', 'could', 'overhead']

/** «7 nap»: a grouped count and its noun, singular after any number, never parted */
const dayCount = (n: number) => `${f.int(n)}\u00a0nap`
/** «okt. 29.» / «nov. 1., V» at a zone, exactly as the 'time' namespace writes them */
const dayMonth = (ms: number, timeZone: string) => huTime.dayMonth(ms, timeZone, localParts(ms, timeZone))
const day = (ms: number, timeZone: string) => huTime.day(ms, timeZone, localParts(ms, timeZone))
/** In the display headline a day's number never parts from its month: «okt. 29.» */
const tie = (s: string) => s.replace(/ (\d)/g, '\u00a0$1')

/**
 * After the place: « fölött az elmúlt 7 napban », « fölött az elmúlt 24 órában », « fölött okt. 29. és nov. 5. között ».
 * The suffix sits on our noun («napban»), the dates stand before a postposition and keep their own full stops (§3.3).
 */
const windowPhrase = (when: WindowWhen) =>
  'lastDays' in when
    ? when.lastDays === 1
      ? ' fölött az elmúlt 24\u00a0órában '
      : ` fölött az elmúlt ${f.int(when.lastDays)}\u00a0napban `
    : ` fölött ${tie(dayMonth(when.fromMs, when.timeZone))} és ${tie(dayMonth(when.toMs, when.timeZone))} között `

/**
 * «250 képalkotó műhold és űrállomás 1234 áthaladását néztük át.»: the case ending sits on our noun, never on a
 * number, and "we" is only the verb's ending (§1.4). The satellites come first so the two counts never touch.
 */
const checked = (passes: number, sats: number) =>
  `${f.int(sats)}\u00a0képalkotó műhold és űrállomás ${f.int(passes)}\u00a0áthaladását néztük át.`

/** «percenként», «10 percenként»: the suffix sits on the unit, and one minute needs no number */
const every = (min: number) => f.plural(min, { one: 'percenként', other: `${f.int(min)}\u00a0percenként` })

/** «12 áthaladás», or «nincs áthaladás» for a verdict with no pass: zero is said in words (§5.3) */
const passCount = (n: number, verdict: Verdict) => (n ? `${f.int(n)}\u00a0${huVerdicts[verdict].unit(n)}` : 'nincs áthaladás')

/** A satellite inside a sentence, with its article, or «egy műhold» when the share did not name it (§5.2) */
const theSat = (sat: string | undefined) => (sat !== undefined ? withAz(sat) : 'egy műhold')

/**
 * What a pass's mark stands for in the timeline's tooltip: the kind of satellite (each reads before an unsaid
 * «műhold») and the mark's shape. «nyílt archívumú», as `why.none` says it: a bare «nyílt» says nothing.
 */
const MARK_KIND: Partial<Record<SatCategory, string>> = {
  'open-optical': 'nyílt archívumú · ◇',
  'commercial-optical': 'kereskedelmi · □',
  radar: 'radar · ▣',
  'weather-leo': 'időjárási · ○',
  crewed: 'űrállomás · ✛',
}

const results: typeof en = {
  // ── the headline ─────────────────────────────────────────────────────────────────────────
  headline: {
    // One accent (the place alone, not «fölött»), one strong part with the num() inside it, the full stop outside.
    watched: (n: number, place: string, when: WindowWhen): Rich => [
      accent(place),
      windowPhrase(when),
      strong(num(f.int(n)), '\u00a0műhold figyelt'),
      '.',
    ],
    // «egyetlen … sem» is the natural negative. «általunk követett»: «követ» for what we track, «figyel» only for
    // satellites watching places (§1.4).
    none: (place: string, past: boolean): Rich => [
      accent(place),
      ` fölött ${past ? 'azon a héten' : 'a héten'} egyetlen általunk követett műhold sem figyelt.`,
    ],
  },

  // ── the second line ──────────────────────────────────────────────────────────────────────
  // «közzétesz», the guide's one verb for "made public": never «nyilvánosságra hoz» (too long for the card's line)
  // nor «nyilvánosságra került», which would hint at a leak (§3.3).
  imagesPublic: (k: number): Rich => [strong('Legalább '), num(f.int(k)), '\u00a0felvételt tettek közzé.'],
  noImages: {
    thisWeek: 'A héten egyetlen felvételt sem tettek közzé.',
    thatWeek: 'Azon a héten egyetlen felvételt sem tettek közzé.',
  },
  archiveDown: 'A képarchívumok nem válaszoltak, így most nem tudjuk megszámolni a nyilvános felvételeket.',
  // «Újra» on a button, «Próbáld újra» only in a sentence (§1.3).
  tryAgain: 'Újra',
  share: 'Megosztás',
  // The place opens the name, bare, before a colon (§5.1).
  shareWeekLabel: (place: string, past: boolean) => `${place}: ${past ? 'annak a hétnek a megosztása' : 'a hét megosztása'}`,

  // The headline names the place, so these say «ezt a helyet», «fölötte» (§3.3).
  why: {
    sunNeverRose: 'A nap egész héten nem kelt fel, így egyetlen nappali kamera sem láthatta ezt a helyet.',
    sunBarelyRose: 'A nap alig kelt fel, így egyetlen nappali kamera sem láthatta ezt a helyet.',
    // Always follows one of the two above: the definite «végigpásztázták» is "swept it", the place they just named.
    // The English keeps a number part for one ("1 time"): «1 alkalommal».
    infrared: (n: number): Rich => ['Az időjárási műholdak infravörösben így is végigpásztázták, ', num(f.int(n)), '\u00a0alkalommal.'],
    // «Az Umbra-08, a Capella-14 és 7 további radarműhold összesen 31 alkalommal…»: each name with its own article,
    // the first capitalised, joined by Intl's list («A, B és C»). The verb stays singular after a list of singular
    // subjects, and «összesen» keeps a name that ends in a number («Capella-14») from running into the count.
    radar: (names: readonly string[], others: number, passes: number): Rich => {
      const who = names.map((name, i) => (i === 0 ? WithAz(name) : withAz(name)))
      if (others > 0) who.push(`${f.int(others)}\u00a0${names.length ? 'további radarműhold' : 'radarműhold'}`)
      return [
        `A radarnak nem kell fény. ${who.length ? f.list(who) : 'Radarműhold'} összesen `,
        num(f.int(passes)),
        '\u00a0alkalommal haladt el hatótávolságon belül.',
      ]
    },
    // English says "once" as a word for one: «egyszer áthaladt»; more are «3 alkalommal haladt át» (the count takes
    // the focus slot, so the prefix follows the verb).
    unpublished: (n: number) =>
      f.plural(n, {
        one: 'A Sentinel-2 vagy a Landsat nappal egyszer áthaladt fölötte, de még egyetlen felvételt sem tettek közzé.',
        other: `A Sentinel-2 vagy a Landsat nappal ${f.int(n)}\u00a0alkalommal haladt át fölötte, de még egyetlen felvételt sem tettek közzé.`,
      }),
    none: 'Egyetlen nyílt archívumú képalkotó műhold sem haladt át fölötte nappal.',
  },

  // ── the summary's four readouts ──────────────────────────────────────────────────────────
  // «besorolás» is what a verdict is called wherever it is named («„Figyelte” besorolást kap», §3.6).
  verdictGroup: 'Áthaladások besorolás szerint. Mindegyik a saját listájához visz.',
  verdictReadout: (n: number, verdict: Verdict, title: string) => `${f.int(n)}\u00a0${huVerdicts[verdict].unit(n)}: ${title}`,

  // ── the footnotes ────────────────────────────────────────────────────────────────────────
  notes: {
    // The first item is «részletes fotó»: Sentinel-2 and Landsat, the set the guide calls «fotó» (§0) and the gallery's
    // filter «Fotók», so the footnote and the tab name one thing; the other items stay «mozaik» and «felvétel». The
    // mosaic item says «időjárási mozaik (napi, …)»: after a number, «4 napi» would read "four days' worth". A tally
    // with no detailed photo leads with «Nincs», never «0» (§5.3).
    counted: (o: { detailed: number; mosaics: number; radar: number; geo: number; passes: number; satellites: number }): Rich => {
      const out: Part[] = [
        strong(o.detailed ? f.int(o.detailed) : 'Nincs'),
        `${o.detailed ? '\u00a0' : ' '}részletes fotó (Sentinel-2, Landsat, 10–30\u00a0m)`,
      ]
      if (o.mosaics) out.push(' · ', strong(f.int(o.mosaics)), '\u00a0időjárási mozaik (napi, 250–375\u00a0m)')
      if (o.radar) out.push(' · ', strong(f.int(o.radar)), '\u00a0radarfelvétel (20\u00a0m)')
      // «műholdaktól», the source; «műholdakról» would also read "about satellites".
      const geo = '\u00a0teljes korongos felvétel geostacionárius időjárási műholdaktól (2–5\u00a0km; mindegyiktől a legfrissebbet mutatjuk)'
      if (o.geo) out.push(' · ', strong(f.int(o.geo)), geo)
      out.push(`. ${checked(o.passes, o.satellites)}`)
      return out
    },
    checked: (passes: number, satellites: number) => checked(passes, satellites),
    // "Closest to" needs «-hoz» on the place, so the footnote, which sits under its results, says «ehhez a helyhez».
    passTimes: (_place: string, fetched: string | undefined, zoneLabel: string) =>
      'Az áthaladás időpontja az a pillanat, amikor a műhold a legközelebb volt ehhez a helyhez. Nyilvános pályaelemekből számoljuk' +
      `${fetched ? ` (letöltve: ${fetched})` : ''}. Helyi idő: ${zoneLabel}.`,
  },

  // ── the panel ────────────────────────────────────────────────────────────────────────────
  // The place first, before its postposition; «elhaladó», the verb of every pass that is not a picture (§5.1).
  sheetLabel: (place: string) => `${place} fölött elhaladó műholdak`,
  computingPasses: 'Áthaladások számítása',
  sections: { summary: 'Összegzés', passes: 'Áthaladások', watchedContinuously: 'Folyamatosan figyelik' },
  // A status line while it runs is a verbal noun (§1.1); the caret after it stands for the «…». «átnéz», as the
  // computing row's «Archívumok átnézve».
  checkingArchives: 'Archívumok átnézése',
  invite: {
    // The hero with «is» after the word it adds: "you too" (§3.5, §9.1).
    text: 'Valami téged is figyelt a héten.',
    checkPlace: 'Nézd meg a saját helyed',
    dismiss: 'Bezárás',
  },
  searchAnother: 'Keress másik helyet',
  // The back crumb shares a phone's row with the counter, the two steppers and the search icon: beside «999 / 999» a
  // 360 px phone leaves it about 79 px, ten mono capitals (the English fills it). «Összes áthaladás» (16) runs past
  // the sheet's padding there, so the crumb is the section's own name («02 / Áthaladások»), which says where it goes;
  // the tooltip keeps «Összes áthaladás (Esc)».
  allPasses: 'Áthaladások',

  footer: {
    // «Lejátszás», beside the play glyph, not the glossary's «Visszajátszás»: on a phone the row holds the back icon,
    // the share button and this one, about 18 mono capitals of words at 360 px («Megosztás» + «Lejátszás»); with
    // «Visszajátszás» (22) the words ran into the buttons' padding on every phone under 393 px. The accessible name
    // and the tooltip keep «visszajátszás».
    replay: 'Lejátszás',
    replayLabel: 'Az áthaladás visszajátszása',
    replayTitle: 'Az áthaladás visszajátszása a földgömbön',
    shareLabel: { pass: 'Az áthaladás megosztása', image: 'A felvétel megosztása' },
    // No strong part, which the English allows: with its object the noun changes form («Áthaladás megosztása»), so
    // nothing could be dropped on a narrow phone and still read. The accessible name (shareLabel) says what is shared.
    shareButton: { pass: ['Megosztás'] as Rich, image: ['Megosztás'] as Rich },
    // Beside three icon buttons and after the search glyph: about 13 capitals at 360 px, 18 from 401 px, so «Nézd meg
    // a saját helyed» (23) fits neither. A noun phrase with a possessive, as «Saját helyzetem» is (§1.3); the
    // accessible name (invite.checkPlace) is the whole invitation.
    checkPlace: ['Saját helyed'] as Rich,
    // Beside three icon buttons: «a legtisztábbat» (15) fits the 16 capitals a 360 px phone leaves and reads alone
    // (the one to show), «Mutasd a legtisztábbat» (22) the 21–22 from 401 px.
    clearest: [strong('Mutasd '), 'a legtisztábbat'] as Rich,
    clearestLabel: 'Mutasd a legtisztább felvételt',
  },

  // ── the headers ──────────────────────────────────────────────────────────────────────────
  head: {
    windowSpan: (days: number, startMs: number, endMs: number, timeZone: string) =>
      `${dayCount(days)} · ${huTime.dayRange(startMs, endMs, timeZone, localParts(startMs, timeZone), localParts(endMs, timeZone))}`,
    // As long as the English (25), within windowSpan's width; «napi mozaik» is what the product calls these pictures,
    // and the computing readout's row says the same words (engine.progress.verifyingWeather).
    verifying: 'Napi mozaikok ellenőrzése',
    // The three share one box as wide as the longest: «Új keresés» is as long as "New search". «Mégse», never
    // «Megszakítás» or «Törlés» (§1.3).
    cancel: 'Mégse',
    newSearch: 'Új keresés',
    close: 'Bezárás',
    escKey: 'Esc',
    // The place closes the name after a colon, as a label's value (§5.1): what pressing the bar does, then what it holds.
    searchBarLabel: (place: string) => `Keress másik helyet (most: ${place})`,
    change: 'Módosítás',
    computing: 'Számítás',
    recent: 'Legutóbbiak',
    // "Of this kind" is the pass's verdict, «besorolás». The position is an ordinal written with its full stop (only
    // punctuation, no ending to harmonise; a screen reader says «harmadik»), as the gallery and the photo viewer say
    // theirs («3. felvétel, összesen 27», §5.3), with no slash to read out.
    position: (k: number, n: number) => `${f.int(k)}. áthaladás, összesen ${f.int(n)} ebben a besorolásban`,
    previous: 'Előző áthaladás ebben a besorolásban',
    next: 'Következő áthaladás ebben a besorolásban',
    previousTitle: 'Előző (←)',
    nextTitle: 'Következő (→)',
    allPassesTitle: 'Összes áthaladás (Esc)',
    // The card headline's frame after the tag: the place first, then the satellite with its article and the verb
    // («Megosztva veled · Waterloo fölött a Sentinel-2C figyelt»). The line wraps on a phone.
    shared: (sat: string, place: string) => `Megosztva veled · ${place} fölött ${withAz(sat)} figyelt`,
    // As the hu 'time' namespace's `stamp` writes it, so this header and the pass's row agree; the clock never parts
    // from its zone.
    passWhen: (ms: number, timeZone: string, p: DateFields, clock: string, zone: string, approx: boolean) =>
      `${huTime.day(ms, timeZone, p)} · ${approx ? '≈\u00a0' : ''}${clock}\u00a0${zone}`,
  },

  // ── the computing readout ────────────────────────────────────────────────────────────────
  computing: {
    // Log lines in noun style (§3.7): a verbal noun before the step, a participle after it.
    stages: {
      catalog: { idle: 'Pályakatalógus', done: 'Katalógus betöltve' },
      propagate: { idle: (days: number) => `Pályaszámítás · ${dayCount(days)}`, done: 'Pályák kiszámítva' },
      archive: { idle: 'Sentinel-2 + Landsat archívumok', done: 'Archívumok átnézve' },
      // The guide's short form (§7): a phone's row holds about 33 capitals at 390 px and 29 at 360 px, and «Felvételek
      // párosítása az áthaladásokkal» (39) wrapped to a second line on both.
      match: { idle: 'Felvételek párosítása', done: 'Felvételek párosítva' },
    },
    // As the boot's own step says it (app namespace): a log line, noun first.
    ready: 'Jelentés kész',
    ok: 'OK',
    // «s», the SI second the speeds already use («7,46 km/s»); «mp» belongs to the spoken durations («4 perc 12 mp»).
    seconds: (s: number) => `${f.dec(s, 2)}\u00a0s`,
    // The strong part is «7 nap · », as head.windowSpan says the window: the line never wraps, and «7 napos időablak · »
    // made it 52 characters against the English 44, past the 432 px panel. Phones up to 420 px hide the strong part;
    // the span reads alone.
    window: (days: number, from: UtcWhen, to: UtcWhen): Rich => [
      strong(`${dayCount(days)} · `),
      `${dayMonth(from.ms, 'UTC')} ${from.time} → ${dayMonth(to.ms, 'UTC')} ${to.time}\u00a0UTC`,
    ],
    percent: (pct: number) => f.pct(pct),
    // Two sentences where English has a semicolon: the clauses share no subject (§2.2).
    slow: 'A Planetary Computer és a NASA minden felvételt kérésre állít elő. Ez a lépés eltarthat néhány másodpercig.',
    verySlow:
      'A képarchívumok lassan válaszolnak. Ha nem válaszolnak, az áthaladásokat akkor is megmutatjuk a pályageometria alapján, és ezt jelezzük.',
    // The place before a colon; the satellite keeps its name bare before our possessed noun («a Sentinel-2C
    // felvétele»), never «felvétel Waterlooról» (§5.1, §5.2).
    sharedAlt: (sat: string | undefined, place: string) => `${place}: ${theSat(sat)} felvétele, megosztva veled.`,
    // The day already holds its own comma («nov. 1., V»); the clock follows it as in a dateline (§5.4).
    sharedCaption: (sat: string | undefined, place: string, when?: PlaceWhen): Rich => [
      strong('Megosztva veled'),
      ` · ${place} fölött ${theSat(sat)} figyelt${when ? ` · ${day(when.ms, when.timeZone)}, ${when.time}` : ''}`,
    ],
  },

  // ── 03 / FOLYAMATOSAN FIGYELIK: geostationary weather satellites ─────────────────────────
  geo: {
    // «Innen nézve»: the angle is the satellite's height in this place's sky. 5° is fixed text, so it may take its
    // suffix. «operatív», the word the sats blurbs use for the same English: «működő» ("working") would also take in
    // the working spares the blurbs say are not counted.
    none: 'Innen nézve egyetlen operatív geostacionárius időjárási képalkotó sem áll 5°-nál magasabban a horizont fölött.',
    // «34,5° magasan»: how Hungarian says a height in the sky (a horizont fölötti magasság), short enough for the
    // row. The suffix sits on the unit («10 percenként»); one minute is «percenként» alone.
    facts: (lon: string, elevationDeg: number, cadenceMin: number) =>
      `${lon} · ${f.dec(elevationDeg, 1)}° magasan · ${every(cadenceMin)}`,
    images: (n: number, days: number): Rich => [
      num(f.int(n)),
      days === 7 ? '\u00a0felvétel a héten' : days === 1 ? '\u00a0felvétel 24\u00a0óra alatt' : `\u00a0felvétel ${dayCount(days)} alatt`,
    ],
    // The footer's word for the same action, beside the same play mark.
    replay: 'Lejátszás',
    replayLabel: (sat: string) => `${sat}: a legfrissebb felvétel visszajátszása`,
    // Two short words in the frame's square (§7).
    frame: {
      probing: 'Keresés…',
      noPublic: 'Nincs nyilvános',
      poorQuality: 'Gyenge minőség',
      noneNow: 'Most nincs',
      unavailable: 'Nem érhető el',
    },
    // «felvétel» in running text for a frame (§4.1); the place is «a hely», whose noun takes the case.
    frameAlt: (sat: string, infrared: boolean) => `${sat}: a legfrissebb ${infrared ? 'infravörös ' : ''}felvétel a hely környékéről`,
    infraredChip: 'IR',
    infraredTitle: 'Infravörös: a felhőtetők hőmérséklet szerint, a hidegebb a világosabb',
  },

  // ── 04 / IDŐVONAL ────────────────────────────────────────────────────────────────────────
  timeline: {
    title: 'Idővonal',
    meta: (days: number, zoneLabel: string, zones?: string) => `${dayCount(days)} · ${zoneLabel}${zones ? ` · ${zones}` : ''}`,
    zoneChange: (before: string, after: string) => `${before} → ${after}`,
    // Not «Itt nappal van»: a legend's key, not a sentence (§3.7).
    daylight: 'Nappal itt',
    // «Idővonal, 7 nap. Figyelte: 12 áthaladás. Valószínűleg figyelte: 4 áthaladás. …»: the title, a colon, the count
    // with its unit (§3.6). A verdict with no pass says «nincs áthaladás».
    summary: (days: number, counts: Record<Verdict, number>, titles: Readonly<Record<Verdict, string>>) =>
      `Idővonal, ${dayCount(days)}. ` +
      VERDICTS.map((v) => `${titles[v]}: ${passCount(counts[v], v)}.`).join(' '),
    keysHint: (summary: string) => `${summary} A bal és a jobb nyílbillentyűvel lépkedhetsz az áthaladások között.`,
    geoLane: (n: number): Rich => [strong('Geo · '), f.int(n)],
    geoNames: (names: readonly string[]) => names.join(', '),
    now: 'Most',
    // «a függőlegestől», never «nadír» (§4.1).
    geometry: (deg: number, km: number) => `${f.dec(deg, 1)}° a függőlegestől · ${f.int(km)}\u00a0km`,
    markMosaic: (gsdM: number) => `Napi mozaik, ${f.int(gsdM)}\u00a0m · ●`,
    markRadar: (gsdM: number) => `Radarfelvétel, ${f.int(gsdM)}\u00a0m · ◆`,
    markImaged: (title: string) => `${title} · ◆`,
    markKind: (title: string, category: SatCategory) => `${title} · ${MARK_KIND[category] ?? 'egyéb'}`,
  },

  // ── 02 / VISSZAJÁTSZÁS ───────────────────────────────────────────────────────────────────
  replay: {
    scrubLabel: 'Időpont az áthaladáson belül',
    scrubValue: (tMinus: string, utc: string) => `${tMinus}, ${utc}`,
    play: 'Visszajátszás indítása',
    pause: 'Visszajátszás szüneteltetése',
    speed: 'Visszajátszás sebessége',
    // «Látótérben», the card's word for "within view" («látóterébe került»): the legend names the band for every kind
    // of pass, while the geometry grid gives each its own label («A sávban», «Látótávolságon belül», «Időablak»). With
    // «Látótávolságon belül» (20) the duration fell to a line of its own on a phone, away from its label.
    inView: (duration: string) => `Látótérben ${duration}`,
    closest: 'Legközelebb',
    spaceKey: 'Szóköz',
    playPause: 'lejátszás / szünet',
    // A key hint, so the short «ilyen» ("of this kind"); the buttons' accessible names say «ebben a besorolásban».
    stepKind: 'előző / következő ilyen áthaladás',
  },

  // ── the plan view ────────────────────────────────────────────────────────────────────────
  plan: {
    // After the colon the satellite takes its article and our noun the possessive («a Sentinel-2C felszíni
    // nyomvonala»); the distance's suffix sits on the unit («61 km-re»).
    label: (sat: string, km: number) =>
      `Felülnézet: ${withAz(sat)} felszíni nyomvonala, a legközelebbi ponton ${km < 1 ? 'kevesebb mint 1' : f.int(km)}\u00a0km-re a helytől.`,
    // The two top corners share one row and never wrap (the English pair is at most 15 + 20 characters). «Felülnézet ·
    // észak fönt» (23) beside «Felszíni nyomvonal» (18) is 41 and collides on a plan narrower than about 310 px, so
    // the corner says only which way is up, the form the guide keeps for that case (§7).
    northUp: 'Észak fönt',
    fieldOfRegard: (deg: number) => `Rálátás ±${f.int(deg)}°`,
    // The bare «Sáv» of «pásztázási sáv»: the band drawn beside it shows what the strip is.
    swath: (km: number) => `Sáv ${f.int(km)}\u00a0km`,
    groundTrack: 'Felszíni nyomvonal',
    scale: (km: number) => `${km >= 1 ? f.int(km) : f.dec(km, 1)}\u00a0km`,
    closest: (km: number) => `Legközelebb ${km < 1 ? '<\u00a01' : f.int(km)}\u00a0km`,
  },

  // ── a picture's product line ─────────────────────────────────────────────────────────────
  // Product names stay as they are; pixels are whole numbers, never grouped.
  product: {
    mosaic: (m: number) => `Napi mozaik · ${m}\u00a0m`,
    fullDisc: (km: number) => `Teljes korong · ${km}\u00a0km`,
    infrared: (km: number) => `Infravörös · ${km}\u00a0km`,
    sentinel2: (m: number) => `Sentinel-2 L2A · ${m}\u00a0m`,
    landsat: (m: number) => `Landsat C2 L2 · ${m}\u00a0m`,
    sentinel1: (m: number) => `Sentinel-1 radar · ${m}\u00a0m`,
    nisar: (m: number) => `NISAR radar · ${m}\u00a0m`,
    other: (m: number) => `${m}\u00a0m`,
  },
  pixel: { m: (m: number) => `${m}\u00a0m`, km: (km: number) => `${km}\u00a0km` },

  // ── the time-lapse's row ─────────────────────────────────────────────────────────────────
  // «Évről évre» is the feature's name (§0). The row sets the two side by side, so the line beside the name must not
  // say it again: the guide's «Ez a hely az évek során» (§3.7).
  timelapse: {
    title: 'Évről évre',
    sub: 'Ez a hely az évek során',
    noEarly: 'Innen nincs felhőtlen régi felvétel',
    finding: 'A legrégebbi felhőtlen felvétel keresése',
    noAnswer: 'Az archívum nem válaszolt',
  },
  colophon: {
    // The brand as a subject takes no suffix (§2.3).
    ask: 'Segíts, hogy a Watched ingyenes maradjon :)',
    // A classifier carries the case, never the brand («a Buy Me a Coffee oldalon»). «támogatás», not «borravaló»,
    // which is what a waiter gets.
    via: 'Apró támogatás a Buy Me a Coffee oldalon',
  },
}
export default results
