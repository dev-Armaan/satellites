/**
 * Thai copy for the results panel (see docs/i18n/th.md §3.3, §3.6, §3.7, §4, §5, §6, §7): the headline and its second
 * line, the reasons no image was made public, the summary's readouts and footnotes, the computing readout, the headers
 * and footer, the timeline, the replay controls, the plan view, the geostationary rows, the pictures' product lines
 * and the time-lapse row.
 *
 * Why it is written this way:
 *  - **A count is noun, number, classifier** (§5.3): «ดาวเทียม 256 ดวง», «ภาพ 12 ภาพ», «31 ครั้ง», «7 วัน». The number is
 *    tied to its classifier or unit by a no-break space, always the escape, and in the display headline the noun is
 *    tied to the number too, so no line opens on a bare number. Thai has the one plural category, so every count is
 *    one string; zero is its own sentence («ไม่มี…ดวงใด», «ไม่มีภาพ…»), never «0 ดวง».
 *  - **The headline ends on the place** (§3.3): «ใน 7 วันที่ผ่านมา **ดาวเทียม 256 ดวงเฝ้ามอง** *Waterloo*». Thai is
 *    subject, verb, object, and the weight falls on the last word. The strong part is the noun, the count, the
 *    classifier and the product verb «เฝ้ามอง»; the accent is the place alone. The second line closes on its count,
 *    where Thai puts the new fact («มีภาพเผยแพร่สู่สาธารณะ 31 ภาพ», a «มี…» sentence in place of a «ถูก» passive), and
 *    «อย่างน้อย», the part shown only while the count can grow, carries its own leading space so the sentence reads
 *    with and without it.
 *  - **No full stop, no comma between clauses** (§6.1): a plain space is the stop, so each sentence opens on its
 *    subject or its time. English's semicolons and full stops are spaces here.
 *  - **Names are inserted bare** (§5.1, §5.2), a plain space on each side, never a class noun before the slot, and a
 *    Thai word (never a number) after a satellite's name. The radar line's list is joined by hand («A และ B», «A, B
 *    และ C», §5.5): Intl's Thai list closes «และ» against a Latin name.
 *  - **«เหนือ» is "over" only before its noun** («ดาวเทียมเหนือ Waterloo»); the plan's corner says «ทิศเหนืออยู่บน»,
 *    a direction always with «ทิศ» (§4.2).
 *  - **Verdicts are named by their titles**, then a colon and the count with its unit («เฝ้ามอง: 12 ครั้ง», §3.6): the
 *    titles are bare verb phrases and cannot follow a number. "Of this kind" is «ในประเภทนี้».
 *  - **Buttons are bare verbs** («แชร์», «ยกเลิก», «ปิด», «เล่นซ้ำ»), status lines «กำลัง…» and «…แล้ว», labels noun
 *    phrases stored as shown: Thai has no capitals (§1.1, §6.5). A few labels are shorter than the glossary's first
 *    word because their row has no room (§7); each says why where it stands.
 *  - Days come from the th 'time' namespace, so this panel and the pass list write a day the same way; numbers come
 *    from fmt('th') (Western digits, «12,345», «7.46»). Units are the international symbols. Clocks, zones,
 *    coordinates and UTC stamps arrive written and stay as they are.
 */
import type en from '../en/results'
import type { PlaceWhen, UtcWhen, WindowWhen } from '../en/results'
import { fmt } from '../../../api/_lib/i18n/format'
import { accent, num, strong, type Part, type Rich } from '../../../api/_lib/i18n/parts'
import type { Pass, SatCategory } from '@/types'
import { localParts, type DateFields } from '@/ui/results/lib/time'
import thTime from './time'
import thVerdicts from './verdicts'

const f = fmt('th')
type Verdict = Pass['verdict']
const VERDICTS: readonly Verdict[] = ['imaged', 'likely', 'could', 'overhead']

/** «7 วัน»: a grouped count and its unit, never parted */
const dayCount = (n: number) => `${f.int(n)}\u00a0วัน`
/** «29 ต.ค.» / «อาทิตย์ 1 พ.ย.» at a zone, exactly as the 'time' namespace writes them */
const dayMonth = (ms: number, timeZone: string) => thTime.dayMonth(ms, timeZone, localParts(ms, timeZone))
const day = (ms: number, timeZone: string) => thTime.day(ms, timeZone, localParts(ms, timeZone))
/** In the display headline a day's number never parts from its month: «29 ต.ค.» */
const tie = (s: string) => s.replace(/(\d) /g, '$1\u00a0')

/**
 * A list of names joined by hand (§5.5): one as it is, «A และ B», «A, B และ C». Never fmt('th').list, which prints
 * «A B และC».
 */
const nameList = (items: readonly string[]) =>
  items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} และ ${items[items.length - 1]}`

/**
 * The headline's opening: «ใน 7 วันที่ผ่านมา », «ใน 24 ชั่วโมงที่ผ่านมา », «ระหว่าง 29 ต.ค. ถึง 5 พ.ย. » (§3.3). The
 * time phrase opens the sentence and takes no comma.
 */
const windowPhrase = (when: WindowWhen) =>
  'lastDays' in when
    ? when.lastDays === 1
      ? 'ใน 24\u00a0ชั่วโมงที่ผ่านมา '
      : `ใน ${f.int(when.lastDays)}\u00a0วันที่ผ่านมา `
    : `ระหว่าง ${tie(dayMonth(when.fromMs, when.timeZone))} ถึง ${tie(dayMonth(when.toMs, when.timeZone))} `

/**
 * «เราตรวจสอบการโคจรผ่าน 1,234 ครั้ง ของดาวเทียมถ่ายภาพและสถานีอวกาศรวม 250 ดวง»: «รวม» makes the count the total of
 * both kinds (without it «250 ดวง» would attach to the stations alone), and «ดวง» counts the whole, most of which are
 * satellites.
 */
const checked = (passes: number, sats: number) =>
  `เราตรวจสอบการโคจรผ่าน ${f.int(passes)}\u00a0ครั้ง ของดาวเทียมถ่ายภาพและสถานีอวกาศรวม ${f.int(sats)}\u00a0ดวง`

/** «12 ครั้ง», or «ไม่มี» for a verdict with no pass: zero is said in words (§5.3) */
const passCount = (n: number, verdict: Verdict) => (n ? `${f.int(n)}\u00a0${thVerdicts[verdict].unit(n)}` : 'ไม่มี')

/**
 * A satellite inside a sentence, with the plain space a name takes on each side, or «ดาวเทียมดวงหนึ่ง» when the share
 * did not name it (§5.2): Thai words, so closed up against the words around them (a space there would read as a stop).
 */
const theSat = (sat: string | undefined) => (sat ? ` ${sat} ` : 'ดาวเทียมดวงหนึ่ง')

/**
 * What a pass's mark stands for in the timeline's tooltip: the kind of satellite (the glossary's words, §4.1) and the
 * mark's shape. A crewed craft is a station here («สถานีอวกาศ»).
 */
const MARK_KIND: Partial<Record<SatCategory, string>> = {
  'open-optical': 'ถ่ายภาพแบบเปิด · ◇',
  'commercial-optical': 'เชิงพาณิชย์ · □',
  radar: 'เรดาร์ · ▣',
  'weather-leo': 'อุตุนิยมวิทยา · ○',
  crewed: 'สถานีอวกาศ · ✛',
}

const results: typeof en = {
  // ── the headline ─────────────────────────────────────────────────────────────────────────
  headline: {
    // One strong part with the num() inside it (noun, count, classifier, verb), one accent (the place alone), nothing
    // after the place and no full stop (§3.3).
    watched: (n: number, place: string, when: WindowWhen): Rich => [
      windowPhrase(when),
      strong('ดาวเทียม\u00a0', num(f.int(n)), '\u00a0ดวงเฝ้ามอง'),
      ' ',
      accent(place),
    ],
    // «ติดตาม» for what we track: «เฝ้ามอง» is kept for satellites watching places (§1.3). «ดวงใด» is the classifier
    // saying "any".
    none: (place: string, past: boolean): Rich => [
      `${past ? 'สัปดาห์นั้น' : 'สัปดาห์นี้'}ไม่มีดาวเทียมที่เราติดตามดวงใดเฝ้ามอง `,
      accent(place),
    ],
  },

  // ── the second line ──────────────────────────────────────────────────────────────────────
  // «เผยแพร่สู่สาธารณะ», the one phrase for "made public" (§3.3). The strong part holds its own leading space: once
  // the count is final it goes, and the plain space before the number is the only one left.
  imagesPublic: (k: number): Rich => ['มีภาพเผยแพร่สู่สาธารณะ', strong(' อย่างน้อย'), ' ', num(f.int(k)), '\u00a0ภาพ'],
  noImages: { thisWeek: 'สัปดาห์นี้ไม่มีภาพเผยแพร่สู่สาธารณะ', thatWeek: 'สัปดาห์นั้นไม่มีภาพเผยแพร่สู่สาธารณะ' },
  archiveDown: 'คลังภาพไม่ตอบกลับ ตอนนี้เราจึงนับภาพสาธารณะไม่ได้',
  tryAgain: 'ลองอีกครั้ง',
  share: 'แชร์',
  // What is shared is the week's summary; the place closes the name, bare (§5.1).
  shareWeekLabel: (place: string, past: boolean) => `แชร์สรุป${past ? 'สัปดาห์นั้น' : 'สัปดาห์นี้'}ที่ ${place}`,

  // The headline names the place, so these say «สถานที่นี้» or leave it unsaid (§3.3). «ดวงอาทิตย์» in full: «อาทิตย์»
  // alone is also Sunday and the week.
  why: {
    sunNeverRose: 'ดวงอาทิตย์ไม่ขึ้นเลยทั้งสัปดาห์ กล้องกลางวันจึงมองไม่เห็นสถานที่นี้',
    sunBarelyRose: 'ดวงอาทิตย์แทบไม่ขึ้น กล้องกลางวันจึงมองไม่เห็นสถานที่นี้',
    // Always follows one of the two above, which name the place.
    infrared: (n: number): Rich => ['ดาวเทียมอุตุนิยมวิทยายังกวาดภาพผ่านด้วยอินฟราเรด ', num(f.int(n)), '\u00a0ครั้ง'],
    // «เรดาร์ไม่ต้องใช้แสง Umbra-08, Capella-14 และ ดาวเทียมเรดาร์อีก 7 ดวง เข้ามาในระยะรวม 31 ครั้ง»: the list joined
    // by hand, and a Thai word after it, so a name that ends in a number never runs into the count.
    radar: (names: readonly string[], others: number, passes: number): Rich => {
      const who = [...names]
      if (others > 0) who.push(`${names.length ? 'ดาวเทียมเรดาร์อีก' : 'ดาวเทียมเรดาร์'} ${f.int(others)}\u00a0ดวง`)
      return [`เรดาร์ไม่ต้องใช้แสง ${who.length ? nameList(who) : 'ดาวเทียมเรดาร์'} เข้ามาในระยะรวม `, num(f.int(passes)), '\u00a0ครั้ง']
    },
    // English's "once" is still «1 ครั้ง» (§5.3).
    unpublished: (n: number) => `Sentinel-2 หรือ Landsat โคจรผ่านตอนกลางวัน ${f.int(n)}\u00a0ครั้ง แต่ยังไม่มีภาพเผยแพร่`,
    none: 'ไม่มีดาวเทียมถ่ายภาพแบบเปิดดวงใดโคจรผ่านตอนกลางวัน',
  },

  // ── the summary's four readouts ──────────────────────────────────────────────────────────
  // A verdict is a «ประเภท» wherever it is named as a group (as head.position's "of this kind").
  verdictGroup: 'การโคจรผ่านแยกตามประเภท แต่ละประเภทพาไปยังรายการของประเภทนั้น',
  // The title, a colon, the count (§3.6).
  verdictReadout: (n: number, verdict: Verdict, title: string) => `${title}: ${f.int(n)}\u00a0${thVerdicts[verdict].unit(n)}`,

  // ── the footnotes ────────────────────────────────────────────────────────────────────────
  notes: {
    // Each item is noun, count, classifier, so the bold count stands between its noun and «ภาพ». The first item is
    // «ภาพถ่าย»: Sentinel-2 and Landsat, the only pictures the glossary calls photos. A tally with no detailed photo
    // leads with «ไม่มี», never «0 ภาพ» (§5.3). English's semicolon and full stop are spaces.
    counted: (o: { detailed: number; mosaics: number; radar: number; geo: number; passes: number; satellites: number }): Rich => {
      const out: Part[] = o.detailed
        ? ['ภาพถ่ายละเอียด ', strong(f.int(o.detailed)), '\u00a0ภาพ (Sentinel-2, Landsat, 10–30\u00a0m)']
        : [strong('ไม่มี'), 'ภาพถ่ายละเอียด (Sentinel-2, Landsat, 10–30\u00a0m)']
      if (o.mosaics) out.push(' · โมเสกรายวันจากดาวเทียมอุตุนิยมวิทยา ', strong(f.int(o.mosaics)), '\u00a0ภาพ (250–375\u00a0m)')
      if (o.radar) out.push(' · ภาพเรดาร์ ', strong(f.int(o.radar)), '\u00a0ภาพ (20\u00a0m)')
      if (o.geo) {
        out.push(
          ' · ภาพโลกเต็มดวงจากดาวเทียมอุตุนิยมวิทยาค้างฟ้า ',
          strong(f.int(o.geo)),
          '\u00a0ภาพ (2–5\u00a0km แสดงภาพล่าสุดของแต่ละดวง)',
        )
      }
      out.push(` ${checked(o.passes, o.satellites)}`)
      return out
    },
    checked: (passes: number, satellites: number) => checked(passes, satellites),
    // Three sentences, each opening on its subject. The place stands bare between «ใกล้» and «ที่สุด».
    passTimes: (place: string, fetched: string | undefined, zoneLabel: string) =>
      `เวลาโคจรผ่านคือเวลาที่ดาวเทียมแต่ละดวงอยู่ใกล้ ${place} ที่สุด คำนวณจากองค์ประกอบวงโคจรสาธารณะ` +
      `${fetched ? ` (ดาวน์โหลดเมื่อ ${fetched})` : ''} เวลาท้องถิ่นคือ ${zoneLabel}`,
  },

  // ── the panel ────────────────────────────────────────────────────────────────────────────
  // «เหนือ» followed at once by its noun is "over" (§4.2).
  sheetLabel: (place: string) => `ดาวเทียมเหนือ ${place}`,
  computingPasses: 'กำลังคำนวณการโคจรผ่าน',
  sections: { summary: 'สรุป', passes: 'การโคจรผ่าน', watchedContinuously: 'เฝ้ามองตลอดเวลา' },
  // A status line while it runs: «กำลัง…»; the caret after it stands for the «…».
  checkingArchives: 'กำลังตรวจสอบคลังภาพ',
  invite: {
    // The share hook, echoing the hero: «เช่นกัน» is "too" (§3.5).
    text: 'สัปดาห์นี้มีบางสิ่งเฝ้ามองคุณเช่นกัน',
    checkPlace: 'ดูสถานที่ของคุณ',
    dismiss: 'ปิด',
  },
  searchAnother: 'ค้นหาสถานที่อื่น',
  // The back crumb shares a phone's row with the counter, the two steppers and the search icon, and the English
  // fills it with ten letters. «การโคจรผ่านทั้งหมด» is 15 cells, so the crumb is the section's own name (10 cells),
  // which says where it goes; the tooltip keeps «การโคจรผ่านทั้งหมด (Esc)».
  allPasses: 'การโคจรผ่าน',

  footer: {
    replay: 'เล่นซ้ำ',
    replayLabel: 'เล่นซ้ำการโคจรผ่าน',
    replayTitle: 'เล่นซ้ำการโคจรผ่านบนลูกโลก',
    shareLabel: { pass: 'แชร์การโคจรผ่านครั้งนี้', image: 'แชร์ภาพนี้' },
    // The pass has no strong part, which the English allows: «แชร์การโคจรผ่านครั้งนี้» is 18 cells against the
    // English 15 in a row that holds two more buttons, and a clipped «แชร์ครั้งนี้» would read "share this once". The
    // accessible name (shareLabel) says what is shared. «แชร์ภาพนี้» is short enough to keep its object.
    shareButton: { pass: ['แชร์'] as Rich, image: ['แชร์', strong('ภาพนี้')] as Rich },
    // Narrow phones drop the verb: «สถานที่ของคุณ» and «ภาพที่ชัดที่สุด» read alone.
    checkPlace: [strong('ดู'), 'สถานที่ของคุณ'] as Rich,
    clearest: [strong('ดู'), 'ภาพที่ชัดที่สุด'] as Rich,
    clearestLabel: 'ดูภาพที่ชัดที่สุด',
  },

  // ── the headers ──────────────────────────────────────────────────────────────────────────
  head: {
    windowSpan: (days: number, startMs: number, endMs: number, timeZone: string) =>
      `${dayCount(days)} · ${thTime.dayRange(startMs, endMs, timeZone, localParts(startMs, timeZone), localParts(endMs, timeZone))}`,
    // «โมเสกรายวัน» is what the product calls these pictures (§4.1); 21 cells against the English 25.
    verifying: 'กำลังตรวจสอบโมเสกรายวัน',
    // The three share one box as wide as the longest: bare verbs (§3.7).
    cancel: 'ยกเลิก',
    newSearch: 'ค้นหาใหม่',
    close: 'ปิด',
    escKey: 'Esc',
    // What pressing the bar does, then what it holds: the place after a colon, as a label's value (§5.1).
    searchBarLabel: (place: string) => `ค้นหาสถานที่อื่น (ตอนนี้: ${place})`,
    change: 'เปลี่ยน',
    computing: 'กำลังคำนวณ',
    recent: 'ล่าสุด',
    // An ordinal as the guide writes one («ภาพที่ 3 จาก 27 ภาพ», §5.3), with no slash to read out.
    position: (k: number, n: number) => `การโคจรผ่านครั้งที่\u00a0${f.int(k)} จาก ${f.int(n)}\u00a0ครั้งในประเภทนี้`,
    previous: 'การโคจรผ่านก่อนหน้าในประเภทนี้',
    next: 'การโคจรผ่านถัดไปในประเภทนี้',
    previousTitle: 'ก่อนหน้า (←)',
    nextTitle: 'ถัดไป (→)',
    allPassesTitle: 'การโคจรผ่านทั้งหมด (Esc)',
    // The satellite bare as the subject, the product verb, the place bare as its object (§5.1, §5.2).
    shared: (sat: string, place: string) => `แชร์ให้คุณ · ${sat} เฝ้ามอง ${place}`,
    // The day as the th 'time' namespace writes it, so this header and the pass's row agree; the clock never parts
    // from its zone (§6.6).
    passWhen: (ms: number, timeZone: string, p: DateFields, time: string, zone: string, approx: boolean) =>
      `${thTime.day(ms, timeZone, p)} · ${approx ? '≈\u00a0' : ''}${time}\u00a0${zone}`,
  },

  // ── the computing readout ────────────────────────────────────────────────────────────────
  computing: {
    // Log lines (§3.7): a noun or a bare verb before the step, «…แล้ว» after it.
    stages: {
      catalog: { idle: 'แค็ตตาล็อกวงโคจร', done: 'โหลดแค็ตตาล็อกแล้ว' },
      propagate: { idle: (days: number) => `คำนวณวงโคจร · ${dayCount(days)}`, done: 'คำนวณวงโคจรแล้ว' },
      archive: { idle: 'คลังภาพ Sentinel-2 + Landsat', done: 'ค้นคลังภาพแล้ว' },
      // «ภาพ» for an archive's scene (§4.1).
      match: { idle: 'จับคู่ภาพกับการโคจรผ่าน', done: 'จับคู่ภาพแล้ว' },
    },
    ready: 'รายงานพร้อมแล้ว',
    ok: 'OK',
    // «s», the SI second the speeds already use («7.46 km/s»).
    seconds: (s: number) => `${f.dec(s, 2)}\u00a0s`,
    // Phones up to 420 px hide the strong part; the span reads alone. The clock never parts from «UTC».
    window: (days: number, from: UtcWhen, to: UtcWhen): Rich => [
      strong(`ช่วง ${dayCount(days)} · `),
      `${dayMonth(from.ms, 'UTC')} ${from.time} → ${dayMonth(to.ms, 'UTC')} ${to.time}\u00a0UTC`,
    ],
    percent: (pct: number) => f.pct(pct),
    // Two sentences where English has a semicolon. Every "can" stays «อาจ». "We'll say so" is «จะบอกไว้ด้วย»: the
    // word-for-word «บอกไว้ว่าเป็นเช่นนั้น» reads as a translation.
    slow: 'Planetary Computer และ NASA สร้างภาพตามคำขอ ขั้นตอนนี้อาจใช้เวลาไม่กี่วินาที',
    verySlow: 'คลังภาพตอบกลับช้า หากไม่ตอบกลับ เราจะยังแสดงการโคจรผ่านจากเรขาคณิตของวงโคจร และจะบอกไว้ด้วย',
    // «ภาพของ [PLACE] จาก [SAT]»: possession and source need no particle on the names (§5.2); a Thai word follows the
    // satellite.
    sharedAlt: (sat: string | undefined, place: string) => `ภาพของ ${place} จาก${theSat(sat)}ที่แชร์ให้คุณ`,
    // A dateline closes it: the day, a space, its clock (no comma, §6.1).
    sharedCaption: (sat: string | undefined, place: string, when?: PlaceWhen): Rich => [
      strong('แชร์ให้คุณ'),
      ` ·${sat ? '' : ' '}${theSat(sat)}เฝ้ามอง ${place}${when ? ` · ${day(when.ms, when.timeZone)} ${when.time}` : ''}`,
    ],
  },

  // ── 03 / เฝ้ามองตลอดเวลา: geostationary weather satellites ───────────────────────────────
  geo: {
    // The angle is the satellite's height in this place's sky, said as the pass sentences say it («สูงจากขอบฟ้า»).
    // «ดวงใด» counts satellites; «ดวงอาทิตย์» is nowhere near.
    none: 'ไม่มีดาวเทียมอุตุนิยมวิทยาค้างฟ้าที่ใช้งานอยู่ดวงใดอยู่สูงจากขอบฟ้าของสถานที่นี้เกิน 5°',
    // «มุมเงย», the glossary's label for elevation; the number tied to «นาที».
    facts: (lon: string, elevationDeg: number, cadenceMin: number) =>
      `${lon} · มุมเงย ${f.dec(elevationDeg, 1)}° · ทุก ${f.int(cadenceMin)}\u00a0นาที`,
    // «ภาพ» is its own classifier, so the count leads; a space after it, or «ภาพสัปดาห์นี้» would read "this week's
    // image".
    images: (n: number, days: number): Rich => [
      num(f.int(n)),
      days === 7 ? '\u00a0ภาพ สัปดาห์นี้' : days === 1 ? '\u00a0ภาพ ใน 24\u00a0ชั่วโมง' : `\u00a0ภาพ ใน ${dayCount(days)}`,
    ],
    replay: 'เล่นซ้ำ',
    replayLabel: (sat: string) => `${sat}: เล่นซ้ำภาพล่าสุด`,
    // Short notes in the frame's square (§7); the browser breaks each between its words. No public image is said as
    // the pass view says it («ไม่มีภาพสาธารณะ»): «ไม่เปิดเผย» would say someone keeps the pictures back, and here the
    // map service simply carries none.
    frame: {
      probing: 'กำลังค้นหา…',
      noPublic: 'ไม่มีภาพสาธารณะ',
      poorQuality: 'คุณภาพต่ำ',
      noneNow: 'ตอนนี้ไม่มี',
      unavailable: 'โหลดภาพไม่ได้',
    },
    frameAlt: (sat: string, infrared: boolean) => `${sat}: เฟรม${infrared ? 'อินฟราเรด' : ''}ล่าสุดรอบสถานที่นี้`,
    infraredChip: 'IR',
    infraredTitle: 'อินฟราเรด: ยอดเมฆตามอุณหภูมิ ยิ่งเย็นยิ่งสว่าง',
  },

  // ── 04 / ไทม์ไลน์ ────────────────────────────────────────────────────────────────────────
  timeline: {
    title: 'ไทม์ไลน์',
    meta: (days: number, zoneLabel: string, zones?: string) => `${dayCount(days)} · ${zoneLabel}${zones ? ` · ${zones}` : ''}`,
    zoneChange: (before: string, after: string) => `${before} → ${after}`,
    // A legend's key, not a sentence.
    daylight: 'กลางวันที่นี่',
    // «ไทม์ไลน์ 7 วัน เฝ้ามอง: 12 ครั้ง น่าจะเฝ้ามอง: 4 ครั้ง …»: the title, a colon, the count with its unit (§3.6);
    // a verdict with no pass says «ไม่มี». A space is the only stop.
    summary: (days: number, counts: Record<Verdict, number>, titles: Readonly<Record<Verdict, string>>) =>
      `ไทม์ไลน์ ${dayCount(days)} ` + VERDICTS.map((v) => `${titles[v]}: ${passCount(counts[v], v)}`).join(' '),
    keysHint: (summary: string) => `${summary} ใช้ปุ่มลูกศรซ้ายและขวาเพื่อเลื่อนดูการโคจรผ่านทีละครั้ง`,
    // «ค้างฟ้า», Thai's own word for geostationary (§4.1).
    geoLane: (n: number): Rich => [strong('ค้างฟ้า · '), f.int(n)],
    geoNames: (names: readonly string[]) => names.join(', '),
    now: 'ตอนนี้',
    // «มุมเอียง», the glossary's label for off-nadir; never «นาเดียร์».
    geometry: (deg: number, km: number) => `มุมเอียง ${f.dec(deg, 1)}° · ${f.int(km)}\u00a0km`,
    markMosaic: (gsdM: number) => `โมเสกรายวัน ${f.int(gsdM)}\u00a0m · ●`,
    markRadar: (gsdM: number) => `ภาพเรดาร์ ${f.int(gsdM)}\u00a0m · ◆`,
    markImaged: (title: string) => `${title} · ◆`,
    markKind: (title: string, category: SatCategory) => `${title} · ${MARK_KIND[category] ?? 'อื่นๆ'}`,
  },

  // ── 02 / เล่นซ้ำ ─────────────────────────────────────────────────────────────────────────
  replay: {
    scrubLabel: 'จุดเวลาภายในการโคจรผ่าน',
    scrubValue: (tMinus: string, utc: string) => `${tMinus}, ${utc}`,
    // The media pair («เล่น» / «หยุดชั่วคราว»): «เล่นการเล่นซ้ำ» says the word twice, and «เล่นซ้ำ» alone is the
    // footer button's name.
    play: 'เล่น',
    pause: 'หยุดชั่วคราว',
    speed: 'ความเร็วการเล่นซ้ำ',
    // The legend is one row with two clocks and the closest tick, and the English label is 7 letters: «ในระยะ» (6
    // cells), the glossary's "in range", not the 12 cells of «ในระยะมองเห็น».
    inView: (duration: string) => `ในระยะ ${duration}`,
    closest: 'ใกล้ที่สุด',
    // The key as Thai keyboards print it.
    spaceKey: 'Space',
    playPause: 'เล่น / หยุดชั่วคราว',
    // A key hint, so «ครั้ง» stands for the pass (its classifier); the buttons' accessible names say it in full.
    stepKind: 'ครั้งก่อนหน้า / ถัดไปในประเภทนี้',
  },

  // ── the plan view ────────────────────────────────────────────────────────────────────────
  plan: {
    // A Thai word follows the satellite's name, never the distance (§5.2).
    label: (sat: string, km: number) =>
      `แผนผังการโคจรผ่าน: แนวโคจรบนพื้นโลกของ ${sat} ห่างจากสถานที่นี้ ${km < 1 ? 'ไม่ถึง 1' : f.int(km)}\u00a0km เมื่อเข้าใกล้ที่สุด`,
    // The two top corners share one row and never wrap (15 and 20 characters at most). A direction always carries
    // «ทิศ»: 10 cells (§4.2, §7).
    northUp: 'ทิศเหนืออยู่บน',
    fieldOfRegard: (deg: number) => `หันได้ ±${f.int(deg)}°`,
    swath: (km: number) => `แนวกวาด ${f.int(km)}\u00a0km`,
    groundTrack: 'แนวโคจรบนพื้นโลก',
    scale: (km: number) => `${km >= 1 ? f.int(km) : f.dec(km, 1)}\u00a0km`,
    closest: (km: number) => `ใกล้ที่สุด ${km < 1 ? '<\u00a01' : f.int(km)}\u00a0km`,
  },

  // ── a picture's product line ─────────────────────────────────────────────────────────────
  // Product names stay as they are; pixels are whole numbers, never grouped (§3.7).
  product: {
    mosaic: (m: number) => `โมเสกรายวัน · ${m}\u00a0m`,
    fullDisc: (km: number) => `เต็มดวง · ${km}\u00a0km`,
    infrared: (km: number) => `อินฟราเรด · ${km}\u00a0km`,
    sentinel2: (m: number) => `Sentinel-2 L2A · ${m}\u00a0m`,
    landsat: (m: number) => `Landsat C2 L2 · ${m}\u00a0m`,
    sentinel1: (m: number) => `เรดาร์ Sentinel-1 · ${m}\u00a0m`,
    nisar: (m: number) => `เรดาร์ NISAR · ${m}\u00a0m`,
    other: (m: number) => `${m}\u00a0m`,
  },
  pixel: { m: (m: number) => `${m}\u00a0m`, km: (km: number) => `${km}\u00a0km` },

  // ── the time-lapse's row ─────────────────────────────────────────────────────────────────
  timelapse: {
    title: 'ไทม์แลปส์',
    sub: 'สถานที่นี้ในแต่ละปี',
    noEarly: 'ไม่มีภาพเก่าไร้เมฆของที่นี่',
    finding: 'กำลังค้นหาภาพไร้เมฆที่เก่าที่สุด',
    noAnswer: 'คลังภาพไม่ตอบกลับ',
  },
  colophon: {
    // The landing's ask, word for word (§3.7); the brand keeps its Latin letters and takes no class noun.
    ask: 'ช่วยให้ Watched ฟรีต่อไป :)',
    // «ผ่าน» is "via" here, far from any satellite (§9.1).
    via: 'ทิปเล็กน้อยผ่าน Buy Me a Coffee',
  },
}
export default results
