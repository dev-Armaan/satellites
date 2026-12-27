/**
 * Hungarian copy for the photo gallery and the photo frames it shows (see docs/i18n/hu.md §0, §3.5, §4.1, §5, §6.3,
 * §7): the bar, each slide's buttons and chips, what a picture shows at the place, and a frame's waiting and error
 * states.
 *
 * Why these words:
 *  - The gallery holds photos, daily mosaics, radar images and full-disc frames alike, so every item is a «felvétel»
 *    (§0); «fotó» would be true of Sentinel-2 and Landsat only. A cover's reason says the share card's words (§3.5
 *    `look`): «Legközelebbről», «Utolsó felhőtlen kép», «Beborult». No cloud is «felhőtlen», never «tiszta»
 *    (§9.1); "your spot" is «a pontod» where a chip speaks to the reader and «a pont» where it only names a state.
 *  - No suffix is ever attached to an inserted name, day or clock (§5): they stand after a colon or a comma. The alt
 *    text opens with the place, bare, before a colon (§5.1: the place comes first, and a name that ends in a full
 *    stop, «Washington, D.C.», never meets the sentence's own); the satellite takes its article from `withAz()` and
 *    our noun carries the possessive («Waterloo: a Sentinel-2C felvétele.»). A position is an ordinal written with
 *    its full stop, which is only punctuation and takes no ending: «3. felvétel, összesen 27» (§5.3).
 *  - The Replay button reads «Lejátszás» on phones and laptops and «Lejátszás a földgömbön» on portrait tablets. The
 *    glossary's «Visszajátszás» stays in the accessible names, but at 13 characters it is twice REPLAY's width in a
 *    slot that takes its room from the caption beside it (§7). «Megnyitás» stands in the same slot on the last clear
 *    look, the same width.
 *  - Zoom owns «Nagyítás» in the viewer (lightbox.ts), so the F key's expand is «nagyban»: «Megnyitás nagyban (F)».
 *  - Chips and statuses are mono caps in measured boxes, so they are nouns or one-word states: «Felhős · 86%»,
 *    «Fátyolfelhő» (the everyday word for thin cirrus). The two waiting chips carry their ending on our own noun,
 *    before the countdown («Áthaladásig · T−00:00:41»).
 *  - The filter is «Mind · Fotók · Időjárás · Radar». The detailed segment is Sentinel-2 and Landsat, exactly what
 *    the guide calls «fotó» (§0), and the footnote's «részletes fotó (Sentinel-2, Landsat, 10–30 m)» names the
 *    same set. «Részletes» was measured in the bar: with four segments and the last clear look's counter it pushed
 *    the ‹ › 16 px out of the 382 px dock and 18 px out of the 350 px one; «Fotók» leaves 14 px and 10 px. For the
 *    same reason the past window's counter is «27 a hétről» (the week the headline dates), inside the 12 characters
 *    the box has, where «27 azon a héten» is 15.
 *  - North is «É», as every Hungarian readout writes the compass (§0). A number never parts from its unit (U+00A0),
 *    and a percent sign follows its number without a space (§6.3).
 */
import type en from '../en/gallery'
import type { CoverLead } from '../en/gallery'
import { withAz } from '../../../api/_lib/i18n/card/huNames'
import { fmt } from '../../../api/_lib/i18n/format'
import { strong, type Rich } from '../../../api/_lib/i18n/parts'

const f = fmt('hu')
const pct = (n: number) => `${f.int(n)}%`

const LEAD: Record<CoverLead, string> = {
  closest: 'Legközelebbről',
  lastClear: 'Utolsó felhőtlen kép',
  clouded: 'Beborult',
}

/** «Sentinel-2C, november 1., vasárnap, 16:14»: the name, the day and the clock as they come, each after a comma */
const who = (sat: string, day: string, time: string) => `${sat}, ${day}, ${time}`

const gallery: typeof en = {
  // ── the bar over the photos ──────────────────────────────────────────────────────────────
  barLabel: 'Felvételek',
  filterLabel: 'Felvételek szűrése',
  filter: { all: 'Mind', detailed: 'Fotók', weather: 'Időjárás', radar: 'Radar' },
  filterTitle: {
    all: 'Minden felvétel: elöl a legközelebbi, utána a legújabbtól visszafelé',
    detailed: 'Sentinel-2 és Landsat, képpontonként 10–30\u00a0m',
    weather: 'Napi időjárási mozaikok, képpontonként 250\u00a0m vagy durvább',
    radar: 'Radarfelvételek, képpontonként 20\u00a0m: felhőn át, éjjel-nappal',
  },
  photosThisWeek: (n: number) => `${f.int(n)} a héten`,
  photosThatWeek: (n: number) => `${f.int(n)} a hétről`,
  prevPhoto: 'Előző felvétel',
  prevTitle: 'Előző (←)',
  nextPhoto: 'Következő felvétel',
  nextTitle: 'Következő (→)',
  carousel: 'képváltó',
  trackLabel: 'Felvételek erről a helyről, a többihez lapozz',

  // ── a slide ──────────────────────────────────────────────────────────────────────────────
  slide: 'dia',
  lead: LEAD,
  slideLabel: (lead: CoverLead | undefined, sat: string, day: string, time: string, photo?: { k: number; n: number }) =>
    `${lead ? `${LEAD[lead]}: ` : ''}${who(sat, day, time)}${photo ? `, ${f.int(photo.k)}. felvétel, összesen ${f.int(photo.n)}` : ''}`,
  replayLabel: (sat: string, day: string, time: string) => `Az áthaladás visszajátszása a földgömbön: ${who(sat, day, time)}`,
  // Phones and laptops read «Lejátszás», portrait tablets «Lejátszás a földgömbön»: both are labels.
  replay: ['Lejátszás', strong(' a földgömbön')] as Rich,
  viewLabel: {
    lastClear: (sat: string, day: string, time: string) => `Az utolsó felhőtlen felvétel megnyitása nagyban: ${who(sat, day, time)}`,
    photo: (sat: string, day: string, time: string) => `A felvétel megnyitása nagyban: ${who(sat, day, time)}`,
  },
  view: 'Megnyitás',
  sharePass: 'Az áthaladás megosztása',
  radarTag: 'Radar',
  // The cloud is in the pictures: an «áthaladás» is an event, it does not see.
  noteMostlyCloud: 'A heti felvételeken főleg felhő látszik',
  noteLastClear: 'Ez az utolsó felhőtlen felvétel',
  clouded: {
    pct: (p: number) => `Beborult · ${pct(p)}`,
    coverAtSpot: 'Beborult · felhő a pontod fölött',
    atSpot: 'Felhő a pontod fölött',
  },
  status: {
    cloudedPct: (p: number) => `Felhős · ${pct(p)}`,
    cloudAtSpot: 'Felhő a ponton',
    clear: 'Felhőtlen',
    cirrus: 'Fátyolfelhő',
    shadow: 'Felhőárnyék',
    // The whole scene's cover is «felhőzet» (§4.1), a single cloud at the place «felhő».
    cloudPct: (p: number) => `Felhő ${pct(p)}`,
    mosaic: 'Napi mozaik',
  },
  cropKm: (km: number) => `${km >= 100 ? f.int(km) : f.dec(km, 1)}\u00a0km`,

  // ── a photo frame ────────────────────────────────────────────────────────────────────────
  // The place opens it (§5.1), as the shared picture's alt does (results.ts `sharedAlt`).
  photoAlt: (sat: string, place: string) => `${place}: ${withAz(sat)} felvétele. A hely a felvétel közepén van.`,
  // A blinking caret follows, so no ellipsis (the card, which has none, says «Betöltés…»).
  acquiring: 'Betöltés',
  noImage: 'Nem érkezett felvétel',
  retry: 'Újra',
  scaleKm: (km: number) => `${km >= 1 ? f.int(km) : f.dec(km, 1)}\u00a0km`,
  north: 'É',
  expandLabel: 'Felvétel megnyitása nagyban',
  expandTitle: 'Megnyitás nagyban (F)',

  // ── a photo developing (the pushbroom reveal) ────────────────────────────────────────────
  // Two lines of ≤ 30 characters: «Még készül. Nagy felvételnél» / «10 mp vagy több is lehet.»
  stillRendering: 'Még készül. Nagy felvételnél 10\u00a0mp vagy több is lehet.',
  cropMissing: 'Az archívum nem küldte el ezt a kivágást. Lehet, hogy most túlterhelt. Maga a felvétel megvan.',
  scanLine: (line: string, lines: string): Rich => ['Sor ', strong(line), ` → ${lines}`],
  // A countdown follows: «ÁTHALADÁSIG · T−00:00:41».
  awaiting: { pass: 'Áthaladásig', scan: 'Pásztázásig' },
}
export default gallery
