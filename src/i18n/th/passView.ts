/**
 * Thai copy for the passes: the list grouped by verdict and the view of one pass (see src/i18n/en/passView.ts for
 * where each message shows; docs/i18n/th.md §1.1, §3.6, §4.1, §5.3, §6, §7).
 *
 * Why it reads this way:
 *  - Every verdict counts passes with the one classifier «ครั้ง» (§3.6) and Thai has one plural form, so the verdict
 *    slot is not needed for the unit. A count is noun, number, classifier, the number tied to its classifier by the
 *    escape for a no-break space (§5.3, §6.6); in the group header, where the rows under it are the satellites, the
 *    count stands alone («12 ดวง»), as the guide allows for a narrow label (§7).
 *  - Rows that mix photographs and satellites are «รายการ», the word the search uses for its matches.
 *  - No full stop and no comma between clauses (§6.1): the notes are short sentences split by one space, and each
 *    opens on its subject so the space reads as the stop. The two spoken row labels keep the comma of the English
 *    list: they are lists of facts for a screen reader, not clauses, and a satellite's name may end in a number.
 *  - Buttons are a bare verb with its object («แสดง…», «ดาวน์โหลดภาพ», «ขยายภาพ»), never «กรุณา» or «กด» (§1.1).
 *  - Readout labels are noun phrases stored as shown: Thai has no capitals (§6.5). The glossary's words: «ความสูง»,
 *    «มุมเงย» (degrees above the horizon, so the two heights never share a word), «มุมเอียง» (off-nadir, never
 *    «นาเดียร์»), «พิกเซล», «เมฆที่จุด», «แนวกวาดภาพ», «ระยะหันกล้อง», «ในระยะมองเห็น», «เต็มดวง», «เล่นซ้ำ».
 *  - Where the guide is silent, the plainest standard word: the drawing is «แผนผัง», a geostationary image's band
 *    «ช่วงคลื่น», twilight «สนธยา», an ascending or descending orbit «ขาขึ้น» / «ขาลง» (the remote-sensing terms),
 *    the scan's line «เส้นกวาด» beside the swath's «แนวกวาดภาพ».
 *  - The geometry grid is two columns: its longer labels take the shorter word where one says the same («เส้นกวาด»,
 *    «ท้องถิ่น» beside a clock that its neighbour labels UTC).
 *  - Every direction carries «ทิศ» («ทิศเหนือ → ทิศใต้»), and «เหนือ» alone is only "over" + its noun («เหนือจุดของ
 *    คุณ», «เหนือเส้นศูนย์สูตร»): the two senses meet on this screen (§4.2). Compass letters arrive from the 'pass'
 *    namespace as international notation.
 *  - "Private" archives are «ไม่เปิดเผย», never «ส่วนตัว» (§4.1); "published" is «เผยแพร่» everywhere.
 *  - Numbers come from fmt('th') (Western digits); units are the international symbols; % and ° attach (§6.3).
 */
import type en from '../en/passView'
import type { Verdict } from '@/ui/results/lib/meta'
import { fmt } from '../../../api/_lib/i18n/format'
import { num, type NumPart } from '../../../api/_lib/i18n/parts'

const f = fmt('th')

/** The unit of every verdict's count, the classifier of a pass: «1 ครั้ง», «31 ครั้ง» */
const PASS = 'ครั้ง'
const passCount = (n: number) => `${f.int(n)}\u00a0${f.plural(n, { other: PASS })}`
/** The footnotes' closing sentence: the drawing above them is the pass's plan */
const PLAN = 'ด้านบนคือแผนผังการโคจรผ่าน'

const passView: typeof en = {
  // ── the list ─────────────────────────────────────────────────────────────────────────────
  // Zero is its own sentence with «ดวงใด» (§5.3); "we track" is «ติดตาม», never the product verb (§1.3).
  empty:
    'ในช่วงเวลานี้ไม่มีดาวเทียมที่เราติดตามดวงใดโคจรผ่านเหนือสถานที่นี้ กรณีนี้พบได้ยาก หมายเหตุด้านบนจะบอกไว้หากแหล่งข้อมูลใดขัดข้อง',
  // After «เฝ้ามอง · » on one line that does not wrap: the order of the pictures, in the gallery's words («ภาพใกล้
  // ที่สุด», «ใหม่ไปเก่า»), about 23 cells (English: 25 letters).
  imagedOrder: 'ภาพใกล้ที่สุดก่อน แล้วใหม่ไปเก่า',
  count: (n: number, _verdict: Verdict) => passCount(n),
  countStack: (n: number, _verdict: Verdict): NumPart => num(f.int(n), f.plural(n, { other: PASS })),
  // The classifier alone: the header's rows are the satellites, and the line is narrow (§7).
  sats: (n: number) => `${f.int(n)}\u00a0ดวง`,
  showAllSats: (n: number) => `แสดงดาวเทียมทั้ง ${f.int(n)}\u00a0ดวง`,
  showAllRows: (n: number) => `แสดงทั้ง ${f.int(n)}\u00a0รายการ`,
  showMore: (n: number) => `แสดงอีก ${f.int(n)}\u00a0รายการ`,
  left: (n: number) => `เหลือ ${f.int(n)}\u00a0รายการ`,
  showFewer: 'แสดงน้อยลง',
  tag: {
    mosaic: 'โมเสก',
    radar: 'เรดาร์',
    // A row is tagged at 70 % of the scene or when cloud sits on the place: «เมฆมาก» is true only of the first, so
    // under 70 % the tag says what is known, cloud on the spot (the photo viewer's status does the same).
    cloudedPct: (pct: number) => `${pct >= 70 ? 'เมฆมาก' : 'เมฆบังจุด'} · ${f.int(pct)}%`,
    // The share card's chip for the same fact.
    cloudedAtSpot: 'เมฆบังจุด',
  },
  // «Sentinel-2C, เฝ้ามอง, วันศุกร์ที่ 6 พฤศจิกายน เวลา 16:14 EST, 41 ชั่วโมงที่แล้ว, เมฆ 25 เปอร์เซ็นต์, เมฆปกคลุม»:
  // a spoken list, so the commas stay; the clock takes «เวลา» (§5.4) and the percentage its word.
  rowLabel: (o: { sat: string; verb: string; day: string; time: string; zone: string; ago: string; cloudPct?: number; clouded: boolean }) =>
    [
      o.sat,
      o.verb,
      `${o.day} เวลา ${o.time} ${o.zone}`,
      o.ago,
      o.cloudPct !== undefined ? `เมฆ ${f.int(o.cloudPct)}\u00a0เปอร์เซ็นต์` : undefined,
      o.clouded ? 'เมฆปกคลุม' : undefined,
    ]
      .filter(Boolean)
      .join(', '),
  // The label before the value, like «เมฆ 25%» beside it.
  offNadir: (deg: number) => `มุมเอียง ${f.dec(deg, 1)}°`,
  offNadirShort: (deg: number) => `${f.dec(deg, 1)}°`,
  distanceKm: (km: number) => `${f.int(km)}\u00a0km`,
  cloudPct: (pct: number) => `เมฆ ${f.int(pct)}%`,
  // «ภาพ», not «ภาพถ่าย»: a row's thumbnail may be a radar image or a mosaic (§4.1).
  expandLabel: (sat: string, day: string, time: string) => `ขยายภาพ: ${sat}, ${day} เวลา ${time}`,
  expandTitle: 'ขยายภาพ',
  satLabel: (o: { sat: string; operator?: string; passes: number; verdict: Verdict; day: string; time: string }) =>
    `${o.sat}${o.operator ? `, ${o.operator}` : ''}, โคจรผ่าน ${passCount(o.passes)}, ล่าสุด ${o.day} เวลา ${o.time}`,
  // A date or an angle follows: Thai sets a space before a number and its label, so the trailing space stays.
  latest: 'ล่าสุด ',
  closest: 'ใกล้ที่สุด ',
  cloudChip: 'เมฆ',

  // ── one pass ─────────────────────────────────────────────────────────────────────────────
  photosSection: 'ภาพ',
  planSection: 'แผนผังการโคจรผ่าน',
  geometry: 'เรขาคณิต',
  replay: 'เล่นซ้ำ',
  // «ภาพโลกเต็มดวง» is the glossary's full disc. The frame may be infrared at night, so the satellite «บันทึก» it.
  // "Coarse, but real" is a whole clause, and the week opens the last sentence so its space reads as a stop.
  fullDiscNote: (pixel: string, cadenceMin?: number) =>
    `ภาพโลกเต็มดวง: ภาพเดียวของทุกสิ่งที่ดาวเทียมมองเห็น ที่นี่ละเอียด ${pixel} ต่อพิกเซล ภาพหยาบแต่เป็นภาพจริง และเป็นภาพล่าสุดที่เผยแพร่ ตลอดทั้งสัปดาห์ดาวเทียมบันทึกภาพแบบนี้${
      cadenceMin ? `ทุก ${f.int(cadenceMin)}\u00a0นาที` : 'ทุกไม่กี่นาที'
    }`,
  mosaicNote: (gsdM: number) =>
    `โมเสกรายวัน: NASA ต่อแนวกวาดภาพของแต่ละวันเป็นภาพเดียว ที่ความละเอียด ${f.int(gsdM)}\u00a0m ต่อพิกเซล ภาพหยาบแต่เป็นภาพจริง และมาจากวันเดียวกับการโคจรผ่านครั้งนี้`,
  // «ภาพถ่าย» is right here: it is the contrast with a photograph.
  radarNote: (satellite: string) =>
    `ภาพเรดาร์ ไม่ใช่ภาพถ่าย: ${satellite} ส่งคลื่นไมโครเวฟออกไปแล้วบันทึกคลื่นที่สะท้อนกลับ เมฆและความมืดจึงไม่เป็นอุปสรรค ความสว่างบอกว่าพื้นดินสะท้อนคลื่นกลับแรงเพียงใด: อาคารและพื้นผิวขรุขระสว่าง ผิวน้ำนิ่งมืด`,
  noImage: {
    // The name bare after «จาก», a Thai word after it (§5.2).
    openArchive: (sat: string) => `ไม่มีภาพจุดนี้จาก ${sat} ในการโคจรผ่านครั้งนี้ ${PLAN}`,
    radarPrivate: `ไม่มีภาพสาธารณะ: ผู้ดำเนินการเรดาร์รายนี้ไม่เปิดเผยคลังภาพ ${PLAN}`,
    commercialPrivate: `ไม่มีภาพสาธารณะ: คลังภาพเชิงพาณิชย์ไม่เปิดเผย ${PLAN}`,
    noneToShow: `ไม่มีภาพให้แสดงสำหรับการโคจรผ่านครั้งนี้ ${PLAN}`,
    archiveDown: `ตอนนี้ค้นคลังภาพไม่ได้ ${PLAN}`,
    noScene: `ไม่มีภาพจากการโคจรผ่านครั้งนี้ ${PLAN}`,
    notYet: 'ยังไม่มีภาพเผยแพร่ที่ตรงกับการโคจรผ่านครั้งนี้ ภาพจาก Sentinel-2 และ Landsat มักเผยแพร่ภายใน 1\u00a0วัน',
    // They are published, only not by place and time; the second mention is «สถานี» (§4.1).
    crewed: 'สถานีอวกาศที่มีนักบินอวกาศประจำอยู่นั้นมีกล้อง แต่ภาพถ่ายจากสถานีไม่ได้เผยแพร่ตามสถานที่และเวลา',
    unavailable: 'ภาพจากการโคจรผ่านครั้งนี้ไม่มีให้ดู',
  },
  links: {
    openToSave: 'เปิดภาพเพื่อบันทึก',
    downloading: 'กำลังดาวน์โหลด…',
    download: 'ดาวน์โหลดภาพ',
    viewSource: (archive: string) => `ดูแหล่งที่มา · ${archive}`,
  },
  spot: {
    checking: 'กำลังอ่านพิกเซลที่จุดของคุณ…',
    // «ไร้เมฆ», never «ชัด» (sharp) for no cloud (§9.1).
    clear: 'เหนือจุดของคุณไร้เมฆ',
    // The scene's own classification flags it: «ข้อมูลภาพระบุว่า…». "May" stays «อาจ».
    cirrus: 'ข้อมูลภาพระบุว่ามีเมฆซีร์รัสบางเหนือจุดของคุณ ภาพอาจพร่ามัวลง',
    cloud: 'มีเมฆเหนือจุดของคุณ',
    shadow: 'จุดของคุณอยู่ในเงาเมฆ',
  },

  // ── the readout strip ────────────────────────────────────────────────────────────────────
  strip: {
    altitude: 'ความสูง',
    elevation: 'มุมเงย',
    offNadir: 'มุมเอียง',
    pixel: 'พิกเซล',
    band: 'ช่วงคลื่น',
    sun: 'ดวงอาทิตย์',
    cloud: 'เมฆ',
    cloudAtSpot: 'เมฆที่จุด',
  },
  // Values under «ช่วงคลื่น», each within about 9 cells: «แสงที่ตามองเห็น» would not fit.
  band: { infrared: 'อินฟราเรด', visible: 'มองเห็นได้', colour: 'สี' },
  // Values under «เมฆที่จุด», each within about 7 cells; thin cirrus is the glossary's readout value «ซีร์รัส».
  spotValue: { clear: 'ไร้เมฆ', cirrus: 'ซีร์รัส', cloud: 'เมฆ', shadow: 'เงาเมฆ' },
  unit: {
    km: 'km',
    m: 'm',
    kmS: 'km/s',
    // «มุมเงย» already says the angle is measured up from the horizon: nothing follows the degrees.
    up: '',
    mosaic: 'โมเสก',
    // The whole scene's cloud cover, the pass sentence's «ทั้งภาพ».
    scene: 'ทั้งภาพ',
    sun: { day: 'กลางวัน', twilight: 'สนธยา', night: 'กลางคืน' },
  },

  // ── 01 / เรขาคณิต ────────────────────────────────────────────────────────────────────────
  geo: {
    closestUtc: 'ใกล้ที่สุด · UTC',
    closestLocal: 'ใกล้ที่สุด · ท้องถิ่น',
    groundDistance: 'ระยะบนพื้นโลก',
    elevationFromYou: 'มุมเงยจากคุณ',
    groundSpeed: 'ความเร็วบนพื้นโลก',
    // The pass sentence's verb («มุ่งหน้าไปทางทิศใต้») as a noun phrase.
    heading: 'ทิศที่มุ่งหน้า',
    sunElevation: 'มุมเงยดวงอาทิตย์',
    fieldOfRegard: 'ระยะหันกล้อง',
    swath: 'แนวกวาดภาพ',
    inSwath: 'ในแนวกวาดภาพ',
    inView: 'ในระยะมองเห็น',
    window: 'ช่วงเวลา',
    noradPass: 'NORAD · การโคจรผ่าน',
    scanUtc: 'เส้นกวาดถึงที่นี่ · UTC',
    scanLocal: 'เส้นกวาดถึงที่นี่ · ท้องถิ่น',
    // The longitude is the value under it; «เหนือ» + its noun is "over".
    aboveEquator: 'เหนือเส้นศูนย์สูตรที่',
    inYourSky: 'บนท้องฟ้าของคุณ',
    scanDirection: 'ทิศทางการกวาดภาพ',
    lineSpeed: 'ความเร็วเส้นกวาดที่นี่',
    coverage: 'พื้นที่ครอบคลุม',
    thisScan: 'การกวาดภาพครั้งนี้',
    noradScan: 'NORAD · การกวาดภาพ',
  },
  // A direction never stands without «ทิศ» (§4.2).
  northToSouth: 'ทิศเหนือ → ทิศใต้',
  southToNorth: 'ทิศใต้ → ทิศเหนือ',
  timeRange: (from: string, to: string) => `${from} → ${to}`,
  sunPhase: { day: 'กลางวัน', twilight: 'สนธยา', night: 'กลางคืน' },
  fullDisc: 'เต็มดวง',
  everyMin: (n: number) => `ทุก ${f.int(n)}\u00a0นาที`,
  // «32.5° จากขอบฟ้า · SSW»: the pass sentence's «สูงจากขอบฟ้า», then where it stands.
  upCompass: (compass: string) => `จากขอบฟ้า · ${compass}`,
  // «ขาขึ้น» / «ขาลง»: what Thai remote sensing calls an ascending and a descending orbit.
  heading: (compass: string, ascending: boolean) => `${compass} · ${ascending ? 'ขาขึ้น' : 'ขาลง'}`,
}

export default passView
