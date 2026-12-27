/**
 * Thai copy for the About page («เว็บไซต์นี้ทำงานอย่างไร», src/ui/pages/AboutPage.tsx; see docs/i18n/th.md §1, §2,
 * §3.6, §3.7, §4, §5.3, §6, §8.1): every heading, paragraph, fact, credit and key.
 *
 * Why it reads this way:
 *  - The title is «เว็บไซต์นี้ / ทำงานอย่างไร»: Thai writes a "how it works" heading as this noun clause, with no
 *    question mark (it is a heading, not a question put to the reader) and no full stop (rule 2: the English comment's
 *    full stop does not apply). The accent is the verb «ทำงาน» alone; the brand takes its class noun «เว็บไซต์» here
 *    because the sentence needs a subject (§4.3).
 *  - About is the owner's plain voice: «คุณ», a little more conversational than the results, «เรา» for we, no
 *    particles (§1.1). The three short questions are the ones a reader would ask, with «?» closed up, and the reader
 *    speaks as «ฉัน»; «มันมองเห็นฉันไหม?» is the guide's own line and the one place «มัน» stays (§1.3). Every other
 *    sentence about a satellite drops the subject or names the part («เรดาร์», «กล้อง», «ดาวเทียมเหล่านั้น»).
 *  - No full stop, no comma between clauses: each sentence is short and opens on its subject or its time, so the space
 *    reads as the stop (§6.1). That is why `orbits` ends bare and `loaded` (joined to it by the page's sentence gap)
 *    opens on «หน้านี้», and why the credit rows are reordered so two Latin names never meet across a sentence break
 *    («…จาก CelesTrak คำนวณ SGP4 ด้วย satellite.js», «…(ส่วนหนึ่งของ EOSDIS) ภาพ GOES จาก…»).
 *  - Glossary words throughout (§4.1): «การโคจรผ่าน» counted with «ครั้ง», «คลังภาพ», «เผยแพร่สู่สาธารณะ», «พิกเซล»,
 *    «แนวกวาดภาพ» (the English "strip"), «แนวโคจรบนพื้นโลก», «กล้องที่หันได้», «อยู่ในระยะ», «เชิงพาณิชย์», «เฟรม»,
 *    «ดาวเทียมอุตุนิยมวิทยา», «โลกทั้งซีก». «ภาพถ่าย» only where the English says photo of Sentinel-2, Landsat or
 *    daylight cameras; anything that can be radar, a mosaic or a full-disc frame is «ภาพ» (§0), so the lede, the
 *    archives paragraph, the privacy row and the footer say «ภาพ». Tracking is «ติดตาม», never the product verb; the
 *    weather satellites, which the English says "watch" half the planet, do take «เฝ้ามอง».
 *  - "Spy satellites" is «ดาวเทียมข่าวกรอง» (intelligence satellites): §2.3 keeps «ดาวเทียมสอดแนม» out of the product.
 *  - The tilting row quotes the could verdict's title in “…” («อาจหันมามอง», §3.6). verdictMore is the next sentence
 *    after each definition from the 'verdicts' namespace: the could one follows that definition's «ได้หันมามองหรือไม่»
 *    with the shorter «ได้มองจริงหรือไม่» (the guide's own `could.camera` words), not the same clause twice, and
 *    stays «เราไม่อาจรู้ได้» (§8.1). The likely one says the picture «ไม่ได้เก็บไว้», with no «ถูก» passive (§2.2).
 *    The yes/no answers are «ไม่» after a verb question and «ไม่ใช่» after «นี่คือ…ไหม?». A built-in list is one
 *    «ที่ฝังมากับเว็บไซต์»: «รายชื่อที่อยู่…» would be read as a list of addresses. Nothing says a person was seen: «มองเห็น»
 *    appears only in the reader's question, in what radar does to cloud, and in what a model says was in view.
 *  - The privacy rows say exactly what the English says, no reassurance added (§8.1): "never" is «ไม่…เลย» on what we
 *    do, and "may set" stays «อาจ».
 *  - Counts are noun, number, classifier, the number tied by a no-break space (§5.3, §6.6): «วัตถุ 16,893 ชิ้น» (objects
 *    in orbit are counted «ชิ้น»), «ทุก 6 ชั่วโมง», «7 วัน». Zero is its own sentence. Units are international
 *    symbols; degrees close up («30° ถึง 45°»). The north arrow is «N», as the photo viewer labels it.
 *  - Licence lines, product, agency, typeface and person names, the stamp and the key caps stay as they are (Thai
 *    keyboards print Enter, Space and Esc in Latin letters); OpenStreetMap's credit is left in its own form.
 */
import type en from '../en/about'
import type { AboutPart, LinkPart } from '../en/about'
import { fmt } from '../../../api/_lib/i18n/format'
import { accent, num, type Part, type Rich } from '../../../api/_lib/i18n/parts'

const f = fmt('th')

const link = (...parts: Part[]): LinkPart => ({ link: parts })

const about: typeof en = {
  bar: 'เกี่ยวกับ',
  close: 'ปิด',
  sectionsLabel: 'หัวข้อ',
  title: [['เว็บไซต์นี้'], [accent('ทำงาน'), 'อย่างไร']] as Rich[],
  lede: 'เลือกจุดหนึ่งบนโลก เราคำนวณว่าดาวเทียมดวงใดโคจรผ่านเหนือจุดนั้นในสัปดาห์ที่ผ่านมา แล้วไปหาภาพที่ดาวเทียมถ่ายไว้ ทั้งหมดทำงานในเบราว์เซอร์ของคุณ ด้วยข้อมูลสาธารณะ',

  sections: {
    short: 'ฉบับย่อ',
    method: 'เราหาการโคจรผ่านอย่างไร',
    words: 'ความหมายของป้ายกำกับ',
    accuracy: 'สิ่งที่เรามองไม่เห็น',
    privacy: 'ความเป็นส่วนตัว',
    credits: 'เครดิต',
    keys: 'แป้นพิมพ์',
  },

  short: {
    live: {
      term: 'เป็นภาพสดไหม?',
      text: 'ไม่เชิง ภาพถ่ายเข้าคลังภาพหลังถ่ายไม่กี่ชั่วโมงจนถึงราว 2\u00a0วัน การโคจรผ่านครั้งล่าสุดจึงอาจยังไม่มีภาพถ่าย',
    },
    seeMe: {
      term: 'มันมองเห็นฉันไหม?',
      text: 'ไม่ พิกเซลที่ละเอียดที่สุดที่นี่กว้าง 10\u00a0m รถยนต์หนึ่งคันเท่ากับพิกเซลเดียว คุณไม่อยู่ในภาพ',
    },
    every: {
      term: 'นี่คือดาวเทียมทุกดวงไหม?',
      text: 'ไม่ใช่ ดาวเทียมทหารและดาวเทียมข่าวกรองส่วนใหญ่ไม่อยู่ในแค็ตตาล็อกสาธารณะ ส่วนบริษัทก็ไม่เปิดเผยว่าหันกล้องไปที่ใด',
    },
  },

  method: {
    orbits: [
      'วัตถุทุกชิ้นในวงโคจรมีชุดตัวเลขสาธารณะที่บอกเส้นทางของวัตถุนั้น ',
      link('CelesTrak'),
      ' เผยแพร่ตัวเลขเหล่านี้จากข้อมูลการติดตามของกองทัพอวกาศสหรัฐอเมริกา และเราดึงสำเนาใหม่ทุก 6\u00a0ชั่วโมง',
    ] as AboutPart[],
    // Follows `orbits` after the page's sentence gap; zero is its own sentence (§5.3). The stamp closes the line.
    loaded: (count: number, stamp: string): AboutPart[] =>
      count <= 0
        ? ['หน้านี้ไม่ได้โหลดวัตถุใด ดึงข้อมูลเมื่อ ', num(stamp)]
        : ['หน้านี้โหลดวัตถุ ', num(f.int(count)), '\u00a0ชิ้น ดึงข้อมูลเมื่อ ', num(stamp)],
    sgp4: 'เราคำนวณวงโคจรของดาวเทียมแต่ละดวงด้วยแบบจำลองวงโคจรมาตรฐาน SGP4 ย้อนหลัง 7\u00a0วัน แล้วจดทุกครั้งที่จุดของคุณอยู่ในบริเวณที่ดาวเทียมมองเห็นได้',
    facts: {
      straightDown: {
        term: 'มองตรงลงมา',
        text: 'Sentinel-2 และ Landsat มองตรงลงมายังพื้นดินเป็นแนวกวาดภาพ ของ Sentinel-2 กว้างราว 290\u00a0km ของ Landsat กว้าง 185\u00a0km คุณต้องอยู่ในแนวนั้น',
      },
      tilting: {
        term: 'กล้องที่หันได้',
        text: 'ดาวเทียมเชิงพาณิชย์จำนวนมากเอียงได้ 30° ถึง 45° ถ้าคุณอยู่ในระยะ เราเรียกว่า “อาจหันมามอง”',
      },
      daylight: {
        term: 'แสงกลางวัน',
        text: 'กล้องทั่วไปต้องใช้แสงอาทิตย์ การโคจรผ่านตอนมืดไม่นับเป็นภาพถ่ายเลย',
      },
      radar: {
        term: 'เรดาร์',
        text: 'Sentinel-1 และ NISAR ไม่ต้องใช้แสงอาทิตย์ เรดาร์ส่งคลื่นไมโครเวฟออกไปแล้วบันทึกคลื่นที่สะท้อนกลับ จึงมองทะลุเมฆและมองเห็นตอนกลางคืน โดยมองเฉียงไปด้านหนึ่งของแนวโคจรบนพื้นโลก ภาพเรดาร์เหล่านี้เผยแพร่สู่สาธารณะเช่นกัน เราจึงแสดงเป็นภาพสีเทา ส่วนสว่างคือพื้นขรุขระและอาคาร ส่วนมืดคือผิวน้ำนิ่ง',
      },
      weather: {
        term: 'ดาวเทียมอุตุนิยมวิทยา',
        text: 'มีไม่กี่ดวงที่ลอยนิ่งเหนือเส้นศูนย์สูตรและเฝ้ามองโลกทั้งซีกทุก 10\u00a0นาที ถ้าคุณอยู่บนซีกโลกด้านนั้น คุณอยู่ในทุกเฟรม',
      },
    },
    archives:
      'จากนั้นเราค้นคลังภาพ (Microsoft Planetary Computer, Element 84 และ NASA) แล้วจับคู่ภาพแต่ละภาพกับการโคจรผ่านครั้งที่ถ่ายภาพนั้น ทุกภาพที่คุณเห็นเป็นภาพจริง ตัดให้เหลือบริเวณรอบจุดของคุณ',
    photoFacts: {
      touchUps: {
        term: 'การปรับแต่งภาพ',
        text: 'เราปรับสมดุลสี ทำให้ภาพเรียบขึ้น และเพิ่มความคมเล็กน้อยให้ภาพถ่ายจาก Sentinel-2 และ Landsat เพื่อให้เหมาะกับหน้าจอของคุณ โดยทำเหมือนกันทั้งภาพ ไม่เพิ่มและไม่ลบสิ่งใด',
      },
      whichWayUp: {
        term: 'ด้านไหนคือด้านบน',
        text: 'ภาพถ่ายจาก Sentinel-2 และ Landsat ใช้ตารางพิกัดแผนที่ของคลังภาพสำหรับสถานที่ของคุณ ทิศเหนือจึงอาจเอียงจากแนวตั้งไม่กี่องศา เมื่อคุณเปิดภาพถ่าย ลูกศร N ชี้ว่าทิศเหนืออยู่ทางใดอย่างแม่นยำ',
      },
    },
  },

  verdictMore: {
    imaged: 'ถ้าเราแสดงภาพ ภาพนั้นคือภาพจริง',
    likely: 'ภาพยังไม่เผยแพร่สู่สาธารณะ หรือไม่ได้เก็บไว้เพราะเมฆ',
    could: 'เราไม่อาจรู้ได้ว่าได้มองจริงหรือไม่',
    overhead: '',
  },

  accuracy: {
    positions: {
      term: 'ตำแหน่งที่แม่นยำ',
      text: 'ข้อมูลวงโคจรสาธารณะแม่นยำในระดับราว 1\u00a0km และคลาดเคลื่อนเพิ่มขึ้นเล็กน้อยทุกวัน เวลาอาจคลาดเคลื่อนได้ไม่กี่วินาที',
    },
    secret: {
      term: 'ดาวเทียมลับ',
      text: 'กล้องที่ดีที่สุดในวงโคจรบางตัวเป็นของกองทัพ ดาวเทียมเหล่านั้นไม่ปรากฏที่นี่',
    },
    clouds: {
      term: 'เมฆ',
      text: 'ภาพถ่ายจำนวนมากมีแต่เมฆ เมื่อคลังภาพให้ข้อมูลมา เราตรวจพิกเซลที่อยู่เหนือจุดของคุณพอดีแล้วบอกคุณ',
    },
    delays: { term: 'ความล่าช้า', text: 'ภาพถ่ายอาจใช้เวลา 1 ถึง 2\u00a0วันกว่าจะปรากฏ' },
  },

  privacy: {
    where: { term: 'ทำงานที่ไหน', text: 'การคำนวณวงโคจรเกิดขึ้นในเบราว์เซอร์ของคุณ' },
    kept: {
      term: 'สิ่งที่เราเก็บ',
      text: 'เรานับการค้นหาตามเมืองและพื้นที่โดยประมาณขนาด 10\u00a0km ไม่นับตามจุดที่แน่นอนของคุณเลย และนับรวมว่าสิ่งใดมีคนเปิดและแชร์ ไม่เก็บที่อยู่ IP ไม่มีคุกกี้ของเราเอง ไม่มีสิ่งใดที่เชื่อมการเข้าชมครั้งหนึ่งกับครั้งถัดไป',
    },
    others: {
      term: 'ใครเห็นอีกบ้าง',
      text: 'ชื่อสถานที่ส่วนใหญ่มาจากรายชื่อที่ฝังมากับเว็บไซต์ การค้นหาที่เหลือส่งไปที่ Open-Meteo, Photon หรือ Nominatim ภาพโหลดตรงจากคลังภาพ ผู้ให้บริการโฮสต์ของเรานับจำนวนการเปิดหน้าและวัดความเร็วโดยไม่ใช้คุกกี้ และอาจตั้งคุกกี้ความปลอดภัย 1\u00a0รายการเพื่อแยกคนออกจากบอต เราไม่อ่านคุกกี้นั้นเลย',
    },
    links: {
      term: 'ลิงก์แชร์',
      text: 'สร้างขึ้นเมื่อคุณแชร์เท่านั้น ทุกคนที่มีลิงก์จะเห็นชื่อสถานที่ จุดที่ปัดเศษในระดับราว 1\u00a0km และการโคจรผ่านครั้งที่คุณเลือก',
    },
  },

  credits: {
    madeBy: { who: 'สร้างโดย', text: (handle: string): AboutPart[] => ['Armaan, ', link(handle), ' บน X'] },
    support: { who: 'สนับสนุน', text: [link('ช่วยให้ Watched ฟรีต่อไป :)')] as AboutPart[] },
    gibs: 'ภาพจาก GIBS ของ NASA (ส่วนหนึ่งของ EOSDIS) ภาพ GOES จาก NOAA และ CIRA ภาพ Himawari จาก JMA',
    archives: {
      who: 'คลังภาพ',
      text: 'Microsoft Planetary Computer และ Element 84 Earth Search ช่วงคลื่น 15\u00a0m ของ Landsat จาก Copernicus Data Space Ecosystem',
    },
    orbits: { who: 'วงโคจร', text: 'องค์ประกอบวงโคจรจาก CelesTrak คำนวณ SGP4 ด้วย satellite.js' },
    placeNames: { who: 'ชื่อสถานที่', text: 'Photon โดย komoot ข้อมูลแผนที่ © OpenStreetMap contributors (ODbL)' },
    textures: {
      who: 'พื้นผิวโลก',
      text: 'Solar System Scope (CC BY 4.0) จาก Blue Marble และ Black Marble ของ NASA',
    },
    type: {
      who: 'แบบอักษร',
      text: 'Instrument Sans และ Serif โดย Instrument และ Martian Mono โดย Evil Martians (SIL OFL)',
    },
  },

  keys: {
    search: 'ค้นหาสถานที่',
    suggestions: 'เลื่อนดูคำแนะนำ',
    choose: 'เลือก',
    passes: 'เลื่อนดูการโคจรผ่านทีละครั้ง',
    photos: 'ภาพก่อนหน้า / ถัดไป',
    expand: 'ขยายภาพ',
    zoom: 'ซูม (เมื่อขยายภาพ)',
    play: 'เล่นหรือหยุดการเล่นซ้ำชั่วคราว',
    back: 'ย้อนกลับ หรือปิด',
    help: 'หน้านี้',
  },
  keyNames: { enter: 'Enter', space: 'Space', esc: 'Esc' },

  builtBy: (handle: string): AboutPart[] => ['สร้างโดย ', link(handle)],
  footerNote: 'สร้างจากข้อมูลสาธารณะ เราไม่ได้ถ่ายภาพเหล่านี้เอง',
}
export default about
