/**
 * Thai copy for the landing (see docs/i18n/th.md §3.1, §3.2, §3.7, §5.3, §6.4, §7): the hero, the place search,
 * "Use my location", the example chips and the maker's credit.
 *
 * Why it is written this way:
 *  - The hero is the guide's three lines, «มีบางสิ่ง / เฝ้ามองคุณ / สัปดาห์นี้» (§3.1): «มี» introduces the unnamed
 *    watcher as Thai introduces any indefinite subject, the accent is «คุณ» alone, closed up against its verb, and
 *    there is no full stop, because Thai writes none (the English comment's "keep the full stop" is for languages
 *    that have one). The sub is the guide's sentence word for word (§3.2), the number tied to «วัน» by a no-break
 *    space. A one-day window says «24 ชั่วโมง», as the results headline does (§3.3).
 *  - The kicker's range is Intl's own formatRange at UTC in the Gregorian calendar, which already writes a shared
 *    month and year once («1–8 พ.ย. 2026»); only its en dash, spaced or not, is replaced by the house arrow with a
 *    space on each side (§6.4): «1 → 8 พ.ย. 2026 UTC». The months' full stops are Intl's, the only ones on the page.
 *  - The reader is «คุณ», and «ฉัน» where the reader speaks (§1): «ใช้ตำแหน่งของฉัน», «ตำแหน่งฉัน», «ใกล้ฉัน»,
 *    «สุ่มให้ฉัน». Buttons are a bare verb or verb and object; what runs is «กำลัง…». A fault says what happened, a
 *    space, then the one action, with no «กรุณา» and no «ขออภัย» (§1.1, §2.4): the first two are the guide's own.
 *  - A count is «พบ 3 รายการ» (the number tied to its classifier) and zero is its own word, «ไม่พบ» (§5.3). Seconds
 *    are the word «วินาที»: a lone "S" is not a Thai unit, and time is counted in words (§0).
 *  - The phone's search line shares one row with the input (§7): «ตำแหน่งฉัน», «ใกล้ฉัน», «ยกเลิก» are the guide's
 *    short forms, and «กำลังหา…» is about as wide as «ใกล้ฉัน», so the chip row does not shift while locating.
 *  - What the visitor typed stands in “…” with a space on each side, like any inserted name. The example coordinates
 *    keep their decimal points, comma and real minus exactly as the English writes them: the field parses that form,
 *    and the hint names the order the same way («ละติจูด, ลองจิจูด»).
 *  - The shorter ask drops its object («ช่วยให้ฟรีต่อไป»): Thai leaves out what the page already is, and a «นี้»
 *    with no noun would not stand.
 */
import type en from '../en/landing'
import { dateFormat } from '../../../api/_lib/i18n/dates'
import { fmt } from '../../../api/_lib/i18n/format'
import { accent, type Rich } from '../../../api/_lib/i18n/parts'

const f = fmt('th')

const UTC_DAY: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }

const SUB_HEAD = 'เลือกสถานที่ใดก็ได้บนโลก แล้วดูดาวเทียมทุกดวงที่โคจรผ่านเหนือที่นั่นใน '
const SUB_TAIL = 'ที่ผ่านมา พร้อมภาพจริงที่ดาวเทียมถ่ายไว้'

/** What to try instead when nothing matched. */
const TRY = 'ลองพิมพ์ชื่อเมือง สถานที่สำคัญ หรือพิกัด'

/** The one action after a locate error (§1.1). */
const INSTEAD = 'ลองค้นหาสถานที่แทน'

const landing: typeof en = {
  // ── Hero ──────────────────────────────────────────────────────────────────────────────────
  lastDays: (days: number) => (days === 1 ? '24\u00a0ชั่วโมงล่าสุด' : `${f.int(days)}\u00a0วันล่าสุด`),
  /** «1 → 8 พ.ย. 2026 UTC», «29 ต.ค. → 5 พ.ย. 2026 UTC», «29 ธ.ค. 2026 → 5 ม.ค. 2027 UTC» */
  windowRange: (startMs: number, endMs: number) =>
    `${dateFormat('th', 'UTC', UTC_DAY).formatRange(startMs, endMs).replace(/\s*[–—-]\s*/, ' → ')} UTC`,
  hero: [['มีบางสิ่ง'], ['เฝ้ามอง', accent('คุณ')], ['สัปดาห์นี้']] as Rich[],
  sub: (days: number): Rich =>
    days === 1 ? [SUB_HEAD, '24', `\u00a0ชั่วโมง${SUB_TAIL}`] : [SUB_HEAD, f.int(days), `\u00a0วัน${SUB_TAIL}`],
  builtBy: (handle: string) => `สร้างโดย ${handle}`,
  support: 'ช่วยให้ Watched ฟรีต่อไป :)',
  supportShort: 'ช่วยให้ฟรีต่อไป :)',
  welcome: 'ยินดีต้อนรับกลับมา',

  // ── The place search ──────────────────────────────────────────────────────────────────────
  searchPlaceholder: 'ค้นหาสถานที่',
  placeLabel: 'สถานที่',
  searching: 'กำลังค้นหา',
  searchUnavailable: 'การค้นหาใช้ไม่ได้',
  matches: (n: number) => (n === 0 ? 'ไม่พบ' : f.plural(n, { other: `พบ ${f.int(n)}\u00a0รายการ` })),
  noMatch: 'ไม่พบ',
  searchHint: 'ชื่อ ที่อยู่ หรือละติจูด, ลองจิจูด',
  clearSearch: 'ล้างคำค้นหา',
  go: 'ดูว่ามีอะไรโคจรผ่านเหนือสถานที่นี้',
  searchDown: 'ระบบค้นหาสถานที่ไม่ตอบกลับ ยังใช้พิกัดได้ เช่น 43.47, −80.54',
  nothingMatches: (query: string) => (query.trim() ? `ไม่พบสิ่งที่ตรงกับ “${query}” ${TRY}` : `ไม่พบ ${TRY}`),
  suggestions: 'สถานที่',

  // ── Use my location ──────────────────────────────────────────────────────────────────────
  useMyLocation: 'ใช้ตำแหน่งของฉัน',
  locateMe: 'ตำแหน่งฉัน',
  nearMe: 'ใกล้ฉัน',
  locating: 'กำลังหา…',
  cancelSearch: 'ยกเลิก',
  cancelLocate: 'ยกเลิก',
  cancelLocating: 'ยกเลิกการระบุตำแหน่ง',
  requestingPosition: 'กำลังขอตำแหน่ง',
  namingPlace: 'กำลังหาชื่อสถานที่',
  elapsed: (seconds: number) => `${String(Math.round(seconds)).padStart(2, '0')}\u00a0วินาที`,
  locatingNote:
    'เราส่งตำแหน่งของคุณไปยังบริการ Photon เพื่อหาชื่อสถานที่ และเก็บไว้เพียงช่องตารางกว้างราว 10\u00a0km',
  locationLabel: 'ตำแหน่ง',
  dismiss: 'ปิด',
  locateErrors: {
    denied: 'การเข้าถึงตำแหน่งถูกปิดกั้นอยู่ อนุญาตได้ในการตั้งค่าเบราว์เซอร์ หรือค้นหาสถานที่แทน',
    unavailable: `ตอนนี้ระบุตำแหน่งของคุณไม่ได้ ${INSTEAD}`,
    timeout: 'การระบุตำแหน่งของคุณใช้เวลานานเกินไป ลองใหม่ หรือค้นหาสถานที่แทน',
    unsupported: `เบราว์เซอร์นี้แชร์ตำแหน่งไม่ได้ ${INSTEAD}`,
    insecure: `การระบุตำแหน่งต้องใช้การเชื่อมต่อที่ปลอดภัย (https) ${INSTEAD}`,
    other: `ตอนนี้ระบุตำแหน่งของคุณไม่ได้ ${INSTEAD}`,
  },

  // ── Examples ──────────────────────────────────────────────────────────────────────────────
  orTry: 'หรือลอง',
  pinHint: 'หรือคลิกลูกโลกเพื่อปักหมุด',
  examplesLabel: 'สถานที่ตัวอย่าง',
  dropPin: 'ปักหมุด',
  // Two labels that are data (a curated name, its where line): a comma keeps them apart for a screen reader.
  chipName: (label: string, sublabel: string) => (sublabel ? `${label}, ${sublabel}` : label),
  surprise: 'สุ่มให้ฉัน',
  surpriseName: 'สุ่มให้ฉัน: สถานที่มีชื่อเสียงที่สุ่มเลือกมา',
}
export default landing
