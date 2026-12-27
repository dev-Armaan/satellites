/**
 * Thai copy for the photo gallery and the photo frames it shows (see docs/i18n/th.md §0, §3.5, §3.6, §4.1, §5, §6.6,
 * §7): the bar, each slide's buttons and chips, what a picture shows at the place, and a frame's waiting and error
 * states.
 *
 * Why these words:
 *  - The gallery holds photos, daily mosaics, radar images and full-disc frames alike, so every item is a «ภาพ», its
 *    own classifier (§0); «ภาพถ่าย» would be true of Sentinel-2 and Landsat only, and «รูป» is a snapshot. A cover's
 *    reason is the glossary's phrase, the same words the share card says: «ภาพใกล้ที่สุด», «ภาพไร้เมฆล่าสุด»,
 *    «เมฆปกคลุม». No cloud is «ไร้เมฆ», never «ชัด» (§9.1).
 *  - Cloud has two words, as the glossary splits them: «เมฆปกคลุม» for "clouded over" (the warn chip, the cover) and
 *    «เมฆมาก» for the short status beside a percentage. "Your spot" is «จุดของคุณ» where a chip speaks to the reader
 *    and «จุด» in the tight status («เมฆที่จุด»); "over" is «เหนือ» followed at once by its noun (§4.2).
 *  - Inserted names stand bare with a plain space on each side (§5). A satellite's name may end in a number
 *    (Landsat 9), so a Thai word always follows it: the day in words, and the clock after «เวลา» (§3.4); in a tooltip
 *    «ความละเอียด» stands between «Landsat» and the pixel size. A position is «ภาพที่ 3 จาก 27 ภาพ» (§5.3), each
 *    number tied to the word it counts by a no-break space.
 *  - The filter's four segments sit side by side with the counter, about 8 cells each: «ทั้งหมด · ละเอียด · อากาศ ·
 *    เรดาร์». The last clear look's counter must keep «ภาพ» («27 ภาพสัปดาห์นี้»): a bare number before «สัปดาห์»
 *    would count weeks.
 *  - Replay is «เล่นซ้ำ» on phones and laptops and «เล่นซ้ำครั้งนี้» on portrait tablets: a pass is counted with
 *    «ครั้ง», so «ครั้งนี้» is "this pass" in the room the label has, and both read as labels. «ดูภาพ» stands in the
 *    same slot on the last clear look, the same width.
 *  - The week's note says what the pictures are («ส่วนใหญ่เป็นเมฆ», the card's words): a pass is an event and does
 *    not see, and «เห็น» is kept for what a picture really shows (§3.6).
 *  - North stays «N»: readouts keep the international compass letters, like the coordinates beside them (§4.2). A
 *    scan line is a «แถว» of pixels. Every "can" and "may" stays «อาจ». Units are the international symbols after a
 *    no-break space, and a percent sign follows its number with no space (§6.3).
 */
import type en from '../en/gallery'
import type { CoverLead } from '../en/gallery'
import { fmt } from '../../../api/_lib/i18n/format'
import { strong, type Rich } from '../../../api/_lib/i18n/parts'

const f = fmt('th')
const pct = (n: number) => `${f.int(n)}%`

const LEAD: Record<CoverLead, string> = {
  closest: 'ภาพใกล้ที่สุด',
  lastClear: 'ภาพไร้เมฆล่าสุด',
  clouded: 'เมฆปกคลุม',
}

/** «Sentinel-2C วันอาทิตย์ที่ 1 พฤศจิกายน เวลา 16:14»: a Thai word after the name, and the clock after «เวลา» */
const who = (sat: string, day: string, time: string) => `${sat} ${day} เวลา ${time}`

const gallery: typeof en = {
  // ── the bar over the photos ──────────────────────────────────────────────────────────────
  barLabel: 'ภาพ',
  filterLabel: 'เลือกภาพที่แสดง',
  filter: { all: 'ทั้งหมด', detailed: 'ละเอียด', weather: 'อากาศ', radar: 'เรดาร์' },
  filterTitle: {
    all: 'ทุกภาพ ภาพใกล้ที่สุดขึ้นก่อน แล้วเรียงจากใหม่ไปเก่า',
    detailed: 'Sentinel-2 และ Landsat ความละเอียด 10–30\u00a0m ต่อพิกเซล',
    weather: 'โมเสกรายวันจากดาวเทียมอุตุนิยมวิทยา ความละเอียด 250\u00a0m ต่อพิกเซลหรือหยาบกว่า',
    radar: 'ภาพเรดาร์ ความละเอียด 20\u00a0m ต่อพิกเซล ทะลุเมฆ ทั้งกลางวันและกลางคืน',
  },
  photosThisWeek: (n: number) => `${f.int(n)}\u00a0ภาพสัปดาห์นี้`,
  photosThatWeek: (n: number) => `${f.int(n)}\u00a0ภาพสัปดาห์นั้น`,
  prevPhoto: 'ภาพก่อนหน้า',
  prevTitle: 'ก่อนหน้า (←)',
  nextPhoto: 'ภาพถัดไป',
  nextTitle: 'ถัดไป (→)',
  carousel: 'แถบเลื่อนภาพ',
  trackLabel: 'ภาพของสถานที่นี้ ปัดเพื่อดูเพิ่ม',

  // ── a slide ──────────────────────────────────────────────────────────────────────────────
  slide: 'สไลด์',
  lead: LEAD,
  slideLabel: (lead: CoverLead | undefined, sat: string, day: string, time: string, photo?: { k: number; n: number }) =>
    `${lead ? `${LEAD[lead]}: ` : ''}${who(sat, day, time)}${photo ? ` ภาพที่\u00a0${f.int(photo.k)} จาก ${f.int(photo.n)}\u00a0ภาพ` : ''}`,
  replayLabel: (sat: string, day: string, time: string) => `เล่นซ้ำการโคจรผ่านครั้งนี้บนลูกโลก: ${who(sat, day, time)}`,
  // Phones and laptops read «เล่นซ้ำ», portrait tablets «เล่นซ้ำครั้งนี้»: both are labels.
  replay: ['เล่นซ้ำ', strong('ครั้งนี้')] as Rich,
  viewLabel: {
    lastClear: (sat: string, day: string, time: string) => `ดูภาพไร้เมฆล่าสุดขนาดใหญ่: ${who(sat, day, time)}`,
    photo: (sat: string, day: string, time: string) => `ดูภาพขนาดใหญ่: ${who(sat, day, time)}`,
  },
  view: 'ดูภาพ',
  sharePass: 'แชร์การโคจรผ่านครั้งนี้',
  radarTag: 'เรดาร์',
  // The cloud is in the pictures: a pass is an event, it does not see.
  noteMostlyCloud: 'ภาพสัปดาห์นี้ส่วนใหญ่เป็นเมฆ',
  noteLastClear: 'นี่คือภาพไร้เมฆล่าสุด',
  clouded: {
    pct: (p: number) => `เมฆปกคลุม · ${pct(p)}`,
    coverAtSpot: 'เมฆปกคลุม · มีเมฆเหนือจุดของคุณ',
    atSpot: 'มีเมฆเหนือจุดของคุณ',
  },
  status: {
    cloudedPct: (p: number) => `เมฆมาก · ${pct(p)}`,
    cloudAtSpot: 'เมฆที่จุด',
    clear: 'ไร้เมฆ',
    cirrus: 'เมฆซีร์รัสบาง',
    shadow: 'เงาเมฆ',
    cloudPct: (p: number) => `เมฆ ${pct(p)}`,
    mosaic: 'โมเสกรายวัน',
  },
  cropKm: (km: number) => `${km >= 100 ? f.int(km) : f.dec(km, 1)}\u00a0km`,

  // ── a photo frame ────────────────────────────────────────────────────────────────────────
  // The place between two of our own words, the satellite before a Thai word (§5.1, §5.2).
  photoAlt: (sat: string, place: string) => `ภาพของ ${place} จาก ${sat} สถานที่นี้อยู่กลางภาพ`,
  // A blinking caret follows, so no ellipsis.
  acquiring: 'กำลังรับภาพ',
  noImage: 'ไม่ได้รับภาพ',
  retry: 'ลองใหม่',
  scaleKm: (km: number) => `${km >= 1 ? f.int(km) : f.dec(km, 1)}\u00a0km`,
  north: 'N',
  expandLabel: 'ขยายภาพ',
  expandTitle: 'ขยาย (F)',

  // ── a photo developing (the pushbroom reveal) ────────────────────────────────────────────
  // Two clauses, each within a 30-cell line; it breaks at the space between them.
  stillRendering: 'ยังสร้างภาพอยู่ ภาพขนาดใหญ่อาจใช้เวลา 10\u00a0วินาทีขึ้นไป',
  cropMissing: 'คลังภาพไม่ได้ส่งภาพส่วนนี้มา อาจกำลังทำงานหนัก ตัวภาพยังมีอยู่',
  scanLine: (line: string, lines: string): Rich => ['แถว ', strong(line), ` → ${lines}`],
  // A countdown follows: «รอการโคจรผ่าน · T−00:00:41».
  awaiting: { pass: 'รอการโคจรผ่าน', scan: 'รอการกวาดภาพ' },
}
export default gallery
