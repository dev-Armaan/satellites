/**
 * Thai copy for the time-lapse: the player, its waiting screen, its share and video buttons, and the words drawn into
 * the MP4 (see docs/i18n/th.md §0, §1.1, §3.7, §4.1, §5.1, §5.3, §5.4, §6.4, §7, §8.2).
 *
 * Why it is built this way:
 *  - The feature is «ไทม์แลปส์», the settled loanword (§2.3); under it the place «ในแต่ละปี» (§3.7), which needs
 *    nothing from the name: the place opens the share title bare, a plain space after it (§5.1).
 *  - Dates come from Intl at UTC (the frames' days arrive as UTC midnights), with explicit fields so the year is
 *    Gregorian and bare («22 ต.ค. 2015», never «ค.ศ.», §6.4); the full month for what a screen reader hears.
 *  - A year in prose takes «ปี» («ตั้งแต่ปี 2016», §5.4) and is never grouped; it is tied to «ปี» so a wrapped line
 *    never opens on a bare number.
 *  - A frame is «เฟรม», its own classifier; a clear look is «ภาพไร้เมฆ» (§4.1: «ไร้เมฆ» for no cloud, never «ชัด»),
 *    counted noun, number, classifier («ภาพไร้เมฆ 11 ภาพ», §5.3). Zero is its own sentence («ไม่มีภาพไร้เมฆ»).
 *  - The single-season loop (war zones, glaciers) names only its season, in the guide's whole phrase («ทุกปีในฤดู
 *    ใบไม้ร่วง», §0), and its note says only what the pictures show («ทุกปีอยู่ในฤดูเดียวกัน»): never why (§8.2).
 *  - The waiting steps are status lines («กำลัง…», §1.1). The frames are «สร้าง» (made), not a darkroom word: Thai's
 *    «ล้างฟิล์ม» is about film and would not read as a picture being drawn. The archive is «คลังภาพ», and its failure
 *    is the results' own line («คลังภาพไม่ตอบกลับ», §3.3).
 *  - "via" in the credit is «ผ่านทาง», never a bare «ผ่าน»: beside a satellite's name that word is a pass (§9.1).
 *  - No «ถูก» passive for a year left out («ปีนั้นจะไม่แสดง», §2.2), no full stop, one space between sentences.
 *  - The video button keeps one 132 px width through its labels: «วิดีโอ», «กำลังสร้าง 42%», «สร้างไม่สำเร็จ»,
 *    «บันทึกวิดีโอ». The file name's stand-in stays ASCII (§3.5: file names stay ASCII; a romanised Thai word would
 *    be read by no one).
 */
import type en from '../en/timelapse'
import { fmt } from '../../../api/_lib/i18n/format'
import { formatDate } from '../../../api/_lib/i18n/dates'
import type { SeasonName } from '@/imagery/seasonRegions'

const f = fmt('th')
const pad2 = (n: number) => String(n).padStart(2, '0')

/** «22 ต.ค.» */
const dayMonth = (ms: number) => formatDate('th', ms, 'UTC', { day: 'numeric', month: 'short' })
/** «22 ต.ค. 2015» */
const day = (ms: number) => formatDate('th', ms, 'UTC', { day: 'numeric', month: 'short', year: 'numeric' })
/** «30 กรกฎาคม 2019» (spoken) */
const daySpoken = (ms: number) => formatDate('th', ms, 'UTC', { day: 'numeric', month: 'long', year: 'numeric' })
/** «ภาพไร้เมฆ 1 ภาพ», «ภาพไร้เมฆ 11 ภาพ»: noun, number, classifier */
const looks = (n: number) => f.plural(n, { other: `ภาพไร้เมฆ ${f.int(n)}\u00a0ภาพ` })
/** The season of a single-season loop, as a whole phrase (a southern glacier's February is still «ฤดูร้อน») */
const EACH: Record<SeasonName, string> = {
  winter: 'ทุกปีในฤดูหนาว',
  spring: 'ทุกปีในฤดูใบไม้ผลิ',
  summer: 'ทุกปีในฤดูร้อน',
  autumn: 'ทุกปีในฤดูใบไม้ร่วง',
}
/** What every frame is: the same square, by Sentinel-2, toned as the app's photos are */
const square = (km: number) =>
  `ทุกเฟรมคือพื้นที่สี่เหลี่ยมเดียวกัน กว้างด้านละ ${f.int(km)}\u00a0km ถ่ายโดย Sentinel-2 และปรับโทนสีแบบเดียวกับภาพถ่ายทุกภาพที่นี่`

const timelapse: typeof en = {
  // ── The dialog and its bar ────────────────────────────────────────────────────────────────
  dialog: (place: string) => `ไทม์แลปส์ของ ${place}`,
  title: 'ไทม์แลปส์',
  close: 'ปิด',
  escKey: 'Esc',

  // ── The two versions ──
  versions: 'ช่วงปี',
  since: (year: number) => `ตั้งแต่ปี\u00a0${year}`,
  noLong: 'ภาพไร้เมฆก่อนปี\u00a02015 มีน้อยเกินไป',

  // ── Controls ──────────────────────────────────────────────────────────────────────────────
  play: 'เล่น',
  pause: 'หยุดชั่วคราว',
  slider: 'เฟรม',
  frameList: 'รายการเฟรม',

  // ── Dates and the readout ─────────────────────────────────────────────────────────────────
  date: day,
  dayMonth,
  readout: (ms: number, satellite: string) => `${day(ms)} · ${satellite}`,
  // «เฟรมที่ 3 จาก 11 เฟรม: 30 กรกฎาคม 2019» (§5.3: an ordinal is «…ที่ 3 จาก 27 …»)
  frameSpoken: (index: number, total: number, ms: number) =>
    `เฟรมที่ ${f.int(index)} จาก ${f.int(total)}\u00a0เฟรม: ${daySpoken(ms)}`,

  // ── The caption ───────────────────────────────────────────────────────────────────────────
  captionYearly: (count: number) => `${looks(count)} · ปีละ 1\u00a0ภาพ`,
  captionSeason: (count: number, season: SeasonName) => `${looks(count)} · ${EACH[season]}`,
  captionLong: (count: number, first: number, last: number) => `${looks(count)} · ${first}–${last}`,
  captionGatheringLong: 'ภาพไร้เมฆราวสามปีต่อ 1\u00a0ภาพ',
  captionGathering: (since: number) => `ภาพไร้เมฆปีละ 1\u00a0ภาพ · ตั้งแต่ปี\u00a0${since}`,
  captionShort: 'ไม่มีไทม์แลปส์สำหรับสถานที่นี้',
  captionError: 'คลังภาพไม่ตอบกลับ',

  // ── The note under the frames ─────────────────────────────────────────────────────────────
  // "aims for" stays an aim («พยายามใช้»): a year falls back to any clear date.
  note: (km: number) => `${square(km)} แต่ละปีพยายามใช้ฤดูที่ต่างกัน ปีใดไม่มีภาพไร้เมฆ ปีนั้นจะไม่แสดง`,
  noteOneSeason: (km: number) => `${square(km)} ทุกปีอยู่ในฤดูเดียวกัน ปีใดไม่มีภาพไร้เมฆในฤดูนั้น ปีนั้นจะไม่แสดง`,
  source: 'Copernicus Sentinel-2 ผ่านทาง Planetary Computer',
  noteLong: (km: number) =>
    `ทุกเฟรมคือพื้นที่สี่เหลี่ยมเดียวกัน กว้างด้านละ ${f.int(km)}\u00a0km ถ่ายโดย Landsat ในฤดูเดียวกัน ห่างกันราวสามปี ปรับสีให้เข้ากันทุกเฟรมเพราะกล้องเปลี่ยนไปตามยุค ช่วงใดไม่มีภาพไร้เมฆ ช่วงนั้นจะไม่แสดง`,
  sourceLong: 'Landsat (USGS และ NASA) ผ่านทาง Planetary Computer',

  // ── The waiting screen ────────────────────────────────────────────────────────────────────
  listing: 'กำลังค้นคลังภาพ',
  choosing: 'กำลังเลือกภาพไร้เมฆ',
  developing: 'กำลังสร้างเฟรม',
  choosingProgress: (done: number, total: number) => `กำลังเลือกภาพไร้เมฆ ตรวจแล้ว ${f.int(done)} จาก ${f.int(total)}\u00a0ภาพ`,
  developingProgress: (done: number, total: number) => `กำลังสร้างเฟรม เสร็จแล้ว ${f.int(done)} จาก ${f.int(total)}\u00a0เฟรม`,
  tooCloudy: 'ที่นี่เมฆมากเกินไปสำหรับไทม์แลปส์',
  // The year opens the line, so the count closes its clause: «ตั้งแต่ปี 2016 มีภาพไร้เมฆ 2 ภาพ · ต้องมี 3 ภาพ»
  tooFew: (count: number, since: number, needed: number) =>
    `ตั้งแต่ปี\u00a0${since} ${count === 0 ? 'ไม่มีภาพไร้เมฆ' : `มี${looks(count)}`} · ต้องมี ${f.int(needed)}\u00a0ภาพ`,
  noAnswer: 'คลังภาพไม่ตอบกลับ',
  unreachable: 'เชื่อมต่อ Planetary Computer ไม่ได้',
  retry: 'ลองอีกครั้ง',

  // ── Sharing and the video ─────────────────────────────────────────────────────────────────
  share: 'แชร์',
  linkCopied: 'คัดลอกลิงก์แล้ว',
  shareTitle: (place: string) => `${place} ในแต่ละปี`,
  video: 'วิดีโอ',
  // Padded so the 132 px button never changes width as it counts.
  rendering: (pct: number) => `กำลังสร้าง ${pad2(pct)}%`,
  videoFailed: 'สร้างไม่สำเร็จ',
  saveVideo: 'บันทึกวิดีโอ',
  noH264: 'เบราว์เซอร์นี้ไม่มีตัวเข้ารหัส H.264 ไฟล์นี้เล่นได้ใน Chrome และ Firefox',
  // Lowercase a–z only: the file name's stand-in for a place with no Latin name.
  fileNamePlace: 'place',
}
export default timelapse
