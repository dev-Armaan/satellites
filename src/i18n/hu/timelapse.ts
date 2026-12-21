/**
 * Hungarian copy for the time-lapse: the player, its waiting screen, its share and video buttons, and the words drawn
 * into the MP4 (see docs/i18n/hu.md §3.7, §4.1, §5.1, §5.3, §5.4, §6.4, §7, §8.2).
 *
 * Why it is built this way:
 *  - The feature is «Évről évre», an adverbial phrase that needs no case from the place: the name opens a title bare
 *    («Waterloo évről évre», §5.1), for the dialog and the share sheet alike.
 *  - Dates come from Intl at UTC (the frames' days arrive as UTC midnights), in the Hungarian order with its full
 *    stops: the short month for the readout and the lists («2015. okt. 22.», «okt. 22.»), the full month for what a
 *    screen reader hears («2019. július 30.»). The video uppercases them itself («2015. OKT. 22.»).
 *  - A year never takes a suffix (*2015-ben* depends on how the number is read): it stands before the postposition
 *    «óta» («2015 óta», §5.4), and is never grouped.
 *  - A frame is a «képkocka»; a clear look is a «felhőtlen felvétel», singular after a number («11 felhőtlen
 *    felvétel», §5.3). The waiting step drops the noun («Felhőtlenek válogatása»): the row with its counter has no
 *    room for it (§7), and the adjective alone names the clear ones. The line under the too-cloudy head wraps on
 *    a phone, so a year is tied to its «óta» and the needed count to «kell» (U+00A0).
 *  - The single-season loop (war zones, glaciers) names only its season, as the guide's whole phrase («minden évben
 *    ősszel»), and its note says only what the pictures show («Minden évben ugyanaz az évszak látható»): never why
 *    (§8.2).
 *  - The waiting steps are verbal nouns («Archívum átnézése», «Képkockák előhívása»: the darkroom word for
 *    developing); "we" is the verb ending («keresünk», «állítottuk be»), and «keresünk» because a year aims for a
 *    season and falls back to any clear date, so «más évszak» alone would overclaim.
 *  - The video button keeps one 132 px width through its labels: «Videó», «Készül 42%», «Nem sikerült», and «Mentés»
 *    with its object dropped (the same button said «Videó» a moment before and carries the download glyph).
 *  - A frame's position is an ordinal written with its full stop, which takes no ending: «3. képkocka, összesen 11»
 *    (§5.3). Progress is a count, not a position: «3 kész, összesen 12», with no «-ból» on a number.
 *    Browser and archive names stay bare, as subjects («a Chrome és a Firefox játssza le»).
 */
import type en from '../en/timelapse'
import { fmt } from '../../../api/_lib/i18n/format'
import { formatDate } from '../../../api/_lib/i18n/dates'
import type { SeasonName } from '@/imagery/seasonRegions'

const f = fmt('hu')
const pad2 = (n: number) => String(n).padStart(2, '0')

/** «okt. 22.» */
const dayMonth = (ms: number) => formatDate('hu', ms, 'UTC', { day: 'numeric', month: 'short' })
/** «2015. okt. 22.» */
const day = (ms: number) => formatDate('hu', ms, 'UTC', { day: 'numeric', month: 'short', year: 'numeric' })
/** «2019. július 30.» (spoken) */
const daySpoken = (ms: number) => formatDate('hu', ms, 'UTC', { day: 'numeric', month: 'long', year: 'numeric' })
/** «1 felhőtlen felvétel», «11 felhőtlen felvétel»: the noun stays singular after a number */
const looks = (n: number) => `${f.int(n)}\u00a0felhőtlen felvétel`
/** The season of a single-season loop, as a whole phrase (a southern glacier's February is still «nyáron») */
const EACH: Record<SeasonName, string> = {
  winter: 'minden évben télen',
  spring: 'minden évben tavasszal',
  summer: 'minden évben nyáron',
  autumn: 'minden évben ősszel',
}
/** What every frame is: the same square, by Sentinel-2, toned as the app's photos are */
const square = (km: number) =>
  `Minden képkocka a Sentinel-2 felvétele ugyanarról a ${f.int(km)}\u00a0km oldalú négyzetről. A színeit ugyanúgy állítottuk be, mint itt minden fotón.`

const timelapse: typeof en = {
  // ── The dialog and its bar ────────────────────────────────────────────────────────────────
  dialog: (place: string) => `${place} évről évre`,
  title: 'Évről évre',
  close: 'Bezárás',
  escKey: 'Esc',

  // ── The two versions ──
  versions: 'Időszak',
  since: (year: number) => `${year}\u00a0óta`,
  noLong: 'Túl kevés felhőtlen felvétel 2015 előttről',

  // ── Controls ──────────────────────────────────────────────────────────────────────────────
  play: 'Lejátszás',
  pause: 'Szünet',
  slider: 'Képkocka',
  frameList: 'Képkockák',

  // ── Dates and the readout ─────────────────────────────────────────────────────────────────
  date: day,
  dayMonth,
  readout: (ms: number, satellite: string) => `${day(ms)} · ${satellite}`,
  frameSpoken: (index: number, total: number, ms: number) => `${f.int(index)}. képkocka, összesen ${f.int(total)}: ${daySpoken(ms)}`,

  // ── The caption ───────────────────────────────────────────────────────────────────────────
  captionYearly: (count: number) => `${looks(count)} · évente egy`,
  captionSeason: (count: number, season: SeasonName) => `${looks(count)} · ${EACH[season]}`,
  captionLong: (count: number, first: number, last: number) => `${looks(count)} · ${first}–${last}`,
  captionGatheringLong: 'Nagyjából háromévente egy felhőtlen felvétel',
  captionGathering: (since: number) => `Évente egy felhőtlen felvétel · ${since}\u00a0óta`,
  // Why there is no loop, in the caption's own terms: too few clear looks (the head and `tooFew` say the rest).
  captionShort: 'Itt nincs elég felhőtlen felvétel',
  captionError: 'Az archívum nem válaszolt',

  // ── The note under the frames ─────────────────────────────────────────────────────────────
  note: (km: number) =>
    `${square(km)} Minden évből más évszakot keresünk. Amelyik évből nincs felhőtlen felvétel, az kimarad.`,
  noteOneSeason: (km: number) =>
    `${square(km)} Minden évben ugyanaz az évszak látható. Amelyik évben abból az évszakból nincs felhőtlen felvétel, az kimarad.`,
  // "via" as the share post's credit keeps it (§3.5): the two names stay, and a Hungarian noun would need a case on one.
  source: 'Copernicus Sentinel-2, via Planetary Computer',
  noteLong: (km: number) =>
    `Minden képkocka a Landsat felvétele ugyanarról a ${f.int(km)}\u00a0km oldalú négyzetről, ugyanabból az évszakból, nagyjából háromévente. A színeket egymáshoz igazítottuk, mert a kamerák változtak. Amelyik időszakból nincs felhőtlen felvétel, az kimarad.`,
  sourceLong: 'Landsat (USGS és NASA), via Planetary Computer',

  // ── The waiting screen ────────────────────────────────────────────────────────────────────
  listing: 'Archívum átnézése',
  // With «03 / 12» beside it the row is cut by the picture's edge: 245 px here, where «Felhőtlen képek válogatása»
  // was 277 px in a phone's ~280 px picture (256 px on a small phone held sideways).
  choosing: 'Felhőtlenek válogatása',
  developing: 'Képkockák előhívása',
  choosingProgress: (done: number, total: number) => `Felhőtlenek válogatása: ${f.int(done)} kész, összesen ${f.int(total)}`,
  developingProgress: (done: number, total: number) => `Képkockák előhívása: ${f.int(done)} kész, összesen ${f.int(total)}`,
  // The bar above already names the feature; the line under this head says how many clear looks there are.
  tooCloudy: 'Itt túl sok a felhő.',
  tooFew: (count: number, since: number, needed: number) =>
    `${since}\u00a0óta ${count === 0 ? 'nincs felhőtlen felvétel' : looks(count)} · ${f.int(needed)}\u00a0kell`,
  noAnswer: 'Az archívum nem válaszolt.',
  unreachable: 'A Planetary Computer nem érhető el',
  retry: 'Újra',

  // ── Sharing and the video ─────────────────────────────────────────────────────────────────
  share: 'Megosztás',
  linkCopied: 'Link másolva',
  shareTitle: (place: string) => `${place} évről évre`,
  video: 'Videó',
  // Padded so the 132 px button never changes width as it counts.
  rendering: (pct: number) => `Készül ${pad2(pct)}%`,
  videoFailed: 'Nem sikerült',
  saveVideo: 'Mentés',
  noH264: 'Ebben a böngészőben nincs H.264 kódoló: a fájlt a Chrome és a Firefox játssza le',
  // Lowercase a–z only: the file name's stand-in for a place with no Latin name.
  fileNamePlace: 'hely',
}
export default timelapse
