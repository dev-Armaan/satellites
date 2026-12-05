/**
 * Hungarian copy for the landing (see docs/i18n/hu.md §3.1, §3.2, §3.7, §5.3, §6.4, §7): the hero, the place search,
 * "Use my location", the example chips and the maker's credit.
 *
 * Why it is built this way:
 *  - The hero is the guide's three lines, «Valami / figyelt *téged* / a héten.»: English's own order, which is also
 *    neutral Hungarian, with the accent on «téged» alone (§3.1). The sub is the guide's sentence word for word (§3.2):
 *    «Válassz» covers every way in, «felvételeket» because the pictures include mosaics and radar, and the number is
 *    tied to «napban» by a no-break space. A one-day window says «24 órában», as the results headline does (§3.3).
 *  - The kicker's range is built from Intl's parts at UTC in the Hungarian order (year, month, day, each with its full
 *    stop), the house arrow between the ends and what both ends share written once, on the left where Hungarian puts
 *    it: «2026. nov. 1. → 8. UTC», «2026. okt. 29. → nov. 5. UTC», «2026. dec. 29. → 2027. jan. 5. UTC» (§6.4). Never
 *    Intl's formatRange, whose en dash reads as a minus beside mono digits.
 *  - The reader is «te» (§1): invitations are imperatives («Keress egy helyet», «Lepj meg», «Hol vagyok?» for the
 *    phone's locate button), standard commands are action nouns («Keresés törlése», «Bezárás», «Mégse»; stopping the
 *    locator is «leállítása», never «megszakítás», §1.3), and what runs is a verbal noun («Helyzet lekérése»). Errors
 *    say what happened and then the one action, with no «kérjük» and no «sajnos» (§1.1, §2.4).
 *  - The reader's position is «helyzet», the searched place «hely» (§9.1). A noun after a numeral stays singular
 *    («3 találat») and zero has its own words («Nincs találat», §5.3).
 *  - What the visitor typed stands after a colon in „…”, so it never takes a case (§5.1, §6.1). The example
 *    coordinates keep their decimal points and the real minus exactly as the English writes them: the field parses
 *    only that form. «Photon» stays bare before our own noun («a Photon geokódolónak»), and the cell's suffix sits on
 *    the unit («10 km-es», §6.3).
 *  - «Bemérés…» for the chip while locating (§3.7): the word for a position fix, and about as wide as «A közelben»,
 *    so the chip row does not shift.
 *  - The mouse hint beside «Vagy próbáld ki» is clipped where it runs out of room, and that lead is 15 characters
 *    against the English 6, so the hint is the bare invitation («Vagy tűzz jelölőt a földgömbre») and leaves the
 *    click unsaid: with a mouse there is no other way to do it. The browser cannot share «a helyzetedet»: the
 *    position is the reader's, as in every other locate error, not the browser's own.
 */
import type en from '../en/landing'
import { dateFormat } from '../../../api/_lib/i18n/dates'
import { fmt } from '../../../api/_lib/i18n/format'
import { accent, type Rich } from '../../../api/_lib/i18n/parts'

const f = fmt('hu')

/** A count as it is set: grouped from five digits («12 345»), a fraction kept with its decimal comma. */
const count = (n: number) => (Number.isInteger(n) ? f.int(n) : f.dec(n, 1))

const UTC_DAY: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }

/** An instant's year, short month («nov.», with Intl's own full stop) and day at UTC, from Intl's parts. */
function utcDay(ms: number) {
  const parts = dateFormat('hu', 'UTC', UTC_DAY).formatToParts(ms)
  const get = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? ''
  return { year: get('year'), month: get('month'), day: get('day') }
}

const SUB_HEAD = 'Válassz egy helyet bárhol a Földön. Nézd meg az összes műholdat, amely az elmúlt '
const SUB_TAIL = ' elhaladt fölötte, és a róla készült valódi felvételeket.'

/** What to try instead when nothing matched. */
const TRY = 'Próbálkozz várossal, nevezetességgel vagy koordinátákkal.'

/** The one action after a locate error (§1.1). */
const INSTEAD = 'Keress inkább egy helyet.'

const landing: typeof en = {
  // ── Hero ──────────────────────────────────────────────────────────────────────────────────
  lastDays: (days: number) => f.plural(days, { one: 'Elmúlt 24\u00a0óra', other: `Elmúlt ${count(days)}\u00a0nap` }),
  windowRange: (startMs: number, endMs: number) => {
    const a = utcDay(startMs)
    const b = utcDay(endMs)
    const start = `${a.year}. ${a.month} ${a.day}.`
    const end = a.year !== b.year ? `${b.year}. ${b.month} ${b.day}.` : a.month !== b.month ? `${b.month} ${b.day}.` : `${b.day}.`
    return `${start} → ${end} UTC`
  },
  hero: [['Valami'], ['figyelt ', accent('téged')], ['a héten.']] as Rich[],
  sub: (days: number): Rich =>
    f.plural<Rich>(days, {
      one: [SUB_HEAD, '24', `\u00a0órában${SUB_TAIL}`],
      other: [SUB_HEAD, count(days), `\u00a0napban${SUB_TAIL}`],
    }),
  builtBy: (handle: string) => `Készítette: ${handle}`,
  support: 'Segíts, hogy a Watched ingyenes maradjon :)',
  supportShort: 'Segíts, hogy ingyenes maradjon :)',
  welcome: 'Üdv újra itt.',

  // ── The place search ──────────────────────────────────────────────────────────────────────
  searchPlaceholder: 'Keress egy helyet',
  placeLabel: 'Hely',
  // With its ellipsis (§3.7): a bare «Keresés» would read as the field's name, not as something running.
  searching: 'Keresés…',
  searchUnavailable: 'A keresés nem érhető el',
  matches: (n: number) =>
    n === 0 ? 'Nincs találat' : f.plural(n, { one: `${count(n)}\u00a0találat`, other: `${count(n)}\u00a0találat` }),
  noMatch: 'Nincs találat',
  searchHint: 'Név, cím vagy szél., hossz.',
  clearSearch: 'Keresés törlése',
  go: 'Mutasd, mi haladt el a hely fölött',
  searchDown: 'A helykereső nem válaszol. Koordinátákkal így is kereshetsz, például: 43.47, −80.54.',
  nothingMatches: (query: string) => (query.trim() ? `Nincs találat erre: „${query}”. ${TRY}` : `Nincs találat. ${TRY}`),
  suggestions: 'Helyek',

  // ── Use my location ──────────────────────────────────────────────────────────────────────
  useMyLocation: 'Saját helyzetem',
  locateMe: 'Hol vagyok?',
  nearMe: 'A közelben',
  locating: 'Bemérés…',
  cancelSearch: 'Mégse',
  cancelLocate: 'Mégse',
  cancelLocating: 'Helymeghatározás leállítása',
  requestingPosition: 'Helyzet lekérése',
  namingPlace: 'Helynév keresése',
  elapsed: (seconds: number) => `${String(Math.round(seconds)).padStart(2, '0')}\u00a0mp`,
  locatingNote:
    'A helyzetedet elküldjük a Photon geokódolónak, hogy megnevezze a helyet. Csak egy körülbelül 10\u00a0km-es cellát tárolunk.',
  locationLabel: 'Helyzet',
  dismiss: 'Bezárás',
  locateErrors: {
    denied: 'A helyhozzáférés le van tiltva. Engedélyezd a böngésződ beállításaiban, vagy keress egy helyet.',
    unavailable: `A helyzeted most nem érhető el. ${INSTEAD}`,
    timeout: 'A helyzeted meghatározása túl sokáig tartott. Próbáld újra, vagy keress egy helyet.',
    unsupported: `Ez a böngésző nem tudja megosztani a helyzetedet. ${INSTEAD}`,
    insecure: `A helymeghatározáshoz biztonságos (https) kapcsolat kell. ${INSTEAD}`,
    other: `A helyzeted most nem érhető el. ${INSTEAD}`,
  },

  // ── Examples ──────────────────────────────────────────────────────────────────────────────
  orTry: 'Vagy próbáld ki',
  // Clipped, not wrapped, right of «02 / Vagy próbáld ki»: 283 px of room at 1024, 310 at 1280 (this is 248).
  pinHint: 'Vagy tűzz jelölőt a földgömbre',
  examplesLabel: 'Példahelyek',
  dropPin: 'Jelölő letűzése',
  chipName: (label: string, sublabel: string) => (sublabel ? `${label}, ${sublabel}` : label),
  surprise: 'Lepj meg',
  surpriseName: 'Lepj meg: egy véletlenszerűen választott híres hely',
}
export default landing
