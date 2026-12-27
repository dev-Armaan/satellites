/**
 * Thai blurbs for the satellites (see docs/i18n/th.md §1.3, §2.2, §4.1, §5.2, §5.3, §5.4, §6.1, §6.3): the one or two
 * plain sentences under a satellite's name in the pass view, saying what its camera or radar is.
 *
 * Why these forms:
 *  - The name is the header above, so a blurb drops its subject (§1.3: never «มัน») and either says what the satellite
 *    is («ดาวเทียมอุตุนิยมวิทยา…», «ดาวเทียมเรดาร์…») or names its part: «กล้อง VIIRS ของดาวเทียม», «เครื่องมือ OLCI
 *    ของดาวเทียม». A bare «กล้อง VIIRS» would read as a camera called VIIRS with no owner, and "its" has no other Thai
 *    here. After «ของดาวเทียม» the verb is never «ถ่ายภาพ»: «ดาวเทียมถ่ายภาพ» is the glossary's "imaging satellite"
 *    and the two would be read as one word, so that instrument «บันทึก», «กวาดภาพ», «ครอบคลุม» or «เฝ้ามอง».
 *  - No full stop and no semicolon (§6.1): where English has a full stop, a semicolon or a comma between clauses, Thai
 *    has one space, and each clause opens on its subject or its verb so the space reads as the stop. The colon after a
 *    service's or an instrument's name is kept («GOES-East: …»), closed up with a space after.
 *  - The words are the glossary's (§4.1): «แนวกวาดภาพ» swath, «พิกเซล», «ความละเอียด», «ค้างฟ้า» geostationary,
 *    «ภาพโลกเต็มดวง» full disk, «ดาวเทียมอุตุนิยมวิทยา», «ดาวเทียมเรดาร์», «แนวโคจรบนพื้นโลก» ground track,
 *    «กล้องที่หันได้» for an agile imager (with «คล่อง»), «เชิงพาณิชย์», «ไม่เปิดเผย» for specifications kept back.
 *    "Has watched" (Terra, Aqua) is the product verb «เฝ้ามอง». "Images" as a verb is «ถ่ายภาพ»; "tasked" is
 *    «รับคำสั่งให้…», with «จุดที่กำหนด» and no strike word for "targets". "Not counted" is ours to say: «เราไม่นับ…».
 *    "Not counted here" is the same «เราไม่นับ…» with no «ที่นี่»: on these screens «ที่นี่» is the searched place.
 *  - Words the guide has no entry for, chosen plain: a spectral band is «ช่วงคลื่น» and a radar band «ย่านความถี่ C / X /
 *    L» (the Latin letter kept), so neither can be read as the swath; panchromatic is «ขาวดำ», which is what the
 *    English comment says it means; "operational" is «ประจำการ» and a spare «ดวงสำรอง»; a constellation is
 *    «กลุ่มดาวเทียม»; the spotlight mode keeps its name («โหมด spotlight»). Korea is «เกาหลีใต้», as Thai names it.
 *  - Counts are noun, number, classifier with the number tied by a no-break space (§5.3, §6.3): «13 ช่วงคลื่น»,
 *    «วันละ 2 ครั้ง», «ทุก 10 นาที». Units are the international symbols; numbers take Thai's comma groups and decimal
 *    point («3,040 km», «1.1 km»). A year in prose follows «ปี» (§5.4), never พ.ศ. or ค.ศ.
 *  - Satellite, instrument, service, agency and company names stay in Latin letters, with a plain space on each side
 *    and a Thai word after them. Facts are exactly the English's: nothing is added.
 */
import type en from '../en/sats'

const sats: typeof en = {
  blurb: {
    // ── Open photo archives (Sentinel-2, Landsat) ──
    sentinel2: 'กล้องถ่ายภาพหลายช่วงคลื่นของ Copernicus: 13\u00a0ช่วงคลื่น พิกเซล 10\u00a0m แนวกวาดภาพกว้าง 290\u00a0km',
    landsat8: 'Operational Land Imager: พิกเซลสี 30\u00a0m และพิกเซลขาวดำ 15\u00a0m ตลอดแนวกวาดภาพกว้าง 185\u00a0km',
    landsat9: 'Operational Land Imager 2: พิกเซลสี 30\u00a0m และพิกเซลขาวดำ 15\u00a0m ตลอดแนวกวาดภาพกว้าง 185\u00a0km',

    // ── Weather satellites in polar orbit ──
    noaaViirs: 'กล้อง VIIRS ของดาวเทียมกวาดภาพเป็นแนวกว้าง 3,040\u00a0km ครอบคลุมทั้งโลกวันละ 2\u00a0ครั้ง',
    aqua: 'กล้อง MODIS ของดาวเทียมเฝ้ามองทั้งโลกมาตั้งแต่ปี 2002 ครั้งละแนวกว้าง 2,330\u00a0km',
    metop: 'ดาวเทียมอุตุนิยมวิทยาวงโคจรขั้วโลกของยุโรป กล้อง AVHRR ของดาวเทียมครอบคลุมแนวกวาดภาพกว้าง 2,900\u00a0km ด้วยพิกเซล 1.1\u00a0km',
    sentinel3: 'เครื่องมือ OLCI ของดาวเทียมบันทึกสีของแผ่นดินและมหาสมุทรใน 21\u00a0ช่วงคลื่น ตลอดแนวกวาดภาพกว้าง 1,270\u00a0km',
    fengyun3: 'ดาวเทียมอุตุนิยมวิทยาวงโคจรขั้วโลกของจีน กล้อง MERSI ของดาวเทียมครอบคลุมแนวกวาดภาพกว้าง 2,900\u00a0km',
    fengyun3e: 'ดาวเทียมอุตุนิยมวิทยาของจีนในวงโคจรรุ่งอรุณ–พลบค่ำ มีกล้อง MERSI ที่ถ่ายภาพได้ในแสงน้อย',

    // ── Geostationary weather satellites (each sits over the equator and images the whole disc below it) ──
    goesEast: 'GOES-East: ถ่ายภาพโลกเต็มดวงด้านทวีปอเมริกาทุก 10\u00a0นาที',
    goesWest: 'GOES-West: ถ่ายภาพโลกเต็มดวงด้านมหาสมุทรแปซิฟิกและทวีปอเมริกาทุก 10\u00a0นาที',
    goes16: 'อดีต GOES-East คงไว้ในวงโคจรเป็นดวงสำรองพร้อมใช้',
    goes17: 'อดีต GOES-West คงไว้ในวงโคจรเป็นดวงสำรองพร้อมใช้',
    himawari9: 'ดาวเทียมอุตุนิยมวิทยาของญี่ปุ่น: ถ่ายภาพโลกเต็มดวงด้านเอเชียและมหาสมุทรแปซิฟิกทุก 10\u00a0นาที',
    himawari8: 'ดวงสำรองของ Himawari-9',
    meteosat12: 'Meteosat รุ่นที่สามดวงแรก (MTG-I1): ถ่ายภาพยุโรปและแอฟริกาทุก 10\u00a0นาที',
    meteosat9: 'ครอบคลุมภูมิภาคมหาสมุทรอินเดีย ถ่ายภาพโลกเต็มดวงทุก 15\u00a0นาที',
    meteosatSecondGen: 'Meteosat รุ่นที่สอง เราไม่นับเป็นดวงที่ถ่ายภาพโลกเต็มดวงของสถานที่นี้',
    mtgI2: 'ดาวเทียมถ่ายภาพ Meteosat รุ่นที่สามดวงที่สอง ยังไม่ใช่ดวงประจำการ',
    geoKompsat2a: 'ดาวเทียมอุตุนิยมวิทยาของเกาหลีใต้: ถ่ายภาพโลกเต็มดวงทุก 10\u00a0นาที',
    fengyun4b: 'ดาวเทียมอุตุนิยมวิทยาค้างฟ้าดวงประจำการของจีน: ถ่ายภาพโลกเต็มดวงทุก 15\u00a0นาที',
    fengyun4a: 'ดาวเทียมถ่ายภาพค้างฟ้ารุ่นเก่ากว่าของจีน เราไม่นับเป็นดวงที่ให้บริการหลัก',
    fengyun4c: 'ดาวเทียมถ่ายภาพค้างฟ้าดวงใหม่ที่สุดของจีน ยังไม่ใช่ดวงประจำการ',
    insat: 'ดาวเทียมอุตุนิยมวิทยาของอินเดีย: ถ่ายภาพโลกเต็มดวงทุก 30\u00a0นาที',
    insat3d: 'ดาวเทียมอุตุนิยมวิทยารุ่นเก่ากว่าของอินเดีย เราไม่นับเป็นดวงประจำการ',
    elektroL: 'ดาวเทียมอุตุนิยมวิทยาค้างฟ้าของรัสเซีย: ถ่ายภาพโลกเต็มดวงทุก 30\u00a0นาที',
    elektroL2: 'ดาวเทียมอุตุนิยมวิทยาค้างฟ้ารุ่นเก่ากว่าของรัสเซีย เราไม่นับเป็นดวงประจำการ',
    elektroL5: 'ดาวเทียมอุตุนิยมวิทยาค้างฟ้าดวงใหม่ที่สุดของรัสเซีย เรายังไม่นับเป็นดวงประจำการ',

    // ── Commercial and government high-resolution cameras ──
    worldview1: 'กล้องถ่ายภาพขาวดำ พิกเซล 50\u00a0cm หันออกจากแนวโคจรบนพื้นโลกได้ไกล',
    worldview2: 'กล้องถ่ายภาพ 8\u00a0ช่วงคลื่น พิกเซลขาวดำ 46\u00a0cm',
    worldview3: 'กล้องถ่ายภาพที่มีพิกเซลขาวดำ 31\u00a0cm และ 16\u00a0ช่วงคลื่น',
    geoeye1: 'กล้องถ่ายภาพที่มีพิกเซลขาวดำ 41\u00a0cm อยู่ในวงโคจรมาตั้งแต่ปี 2008',
    worldviewLegion: 'ดาวเทียมถ่ายภาพดวงหนึ่งในชุด WorldView Legion ของ Maxar พิกเซลราว 30\u00a0cm',
    // "tasked to point at specific targets": «จุดที่กำหนด», never a strike word for "targets"
    skysat: 'กล้องที่หันได้คล่องของ Planet พิกเซลราว 50\u00a0cm รับคำสั่งให้หันไปยังจุดที่กำหนด',
    pelican: 'กล้องความละเอียดสูงที่หันได้คล่องรุ่นใหม่กว่าของ Planet',
    superDove: 'ดาวเทียม CubeSat รุ่น SuperDove ดวงหนึ่งของ Planet ทั้งกลุ่มถ่ายภาพแผ่นดินส่วนใหญ่ของโลกทุกวัน ที่ความละเอียดราว 3\u00a0m',
    blacksky: 'กล้องถ่ายภาพของ BlackSky ที่กลับมาถ่ายซ้ำได้ถี่ พิกเซลราว 1\u00a0m หรือละเอียดกว่า',
    pleiades: 'กล้องที่หันได้คล่อง ให้ภาพขาวดำความละเอียด 50\u00a0cm',
    pleiadesNeo: 'กล้องที่หันได้คล่อง พิกเซลต้นฉบับ 30\u00a0cm',
    spot6: 'กล้องถ่ายภาพพื้นที่กว้าง พิกเซลขาวดำ 1.5\u00a0m แนวกวาดภาพกว้าง 60\u00a0km',
    spot7: 'ดาวเทียมแฝดของ SPOT 6 อาเซอร์ไบจานเป็นผู้ดำเนินการในชื่อ Azersky',
    kompsat3: 'กล้องถ่ายภาพของเกาหลีใต้ พิกเซลขาวดำ 70\u00a0cm',
    kompsat3a: 'กล้องถ่ายภาพของเกาหลีใต้ พิกเซลขาวดำ 55\u00a0cm และมีช่วงคลื่นอินฟราเรด',
    kompsat7: 'กล้องถ่ายภาพของเกาหลีใต้ พิกเซลขาวดำ 30\u00a0cm',
    spaceEyeT: 'กล้องถ่ายภาพของเกาหลีใต้ พิกเซลขาวดำ 25\u00a0cm',
    satellogic: 'กล้องถ่ายภาพ NewSat ของ Satellogic พิกเซลราว 1\u00a0m หรือละเอียดกว่า',
    grus: 'กล้องถ่ายภาพเชิงพาณิชย์ของญี่ปุ่น พิกเซลราว 2.5\u00a0m หรือละเอียดกว่า',
    cartosat: 'กล้องถ่ายภาพของรัฐบาลอินเดีย พิกเซลขาวดำละเอียดกว่า 1\u00a0m',
    iride: 'ดาวเทียมถ่ายภาพขนาดเล็กในโครงการสังเกตการณ์โลก IRIDE ของอิตาลี',
    // "sub-metre imagers" is their pixel, not their size
    jilin1: 'ดาวเทียมในกลุ่มดาวเทียมเชิงพาณิชย์ Jilin-1 ของจีน มีกล้องถ่ายภาพที่พิกเซลละเอียดกว่า 1\u00a0m',
    superview: 'กล้องถ่ายภาพเชิงพาณิชย์ของจีน พิกเซลราว 50\u00a0cm หรือละเอียดกว่า',
    gaofenWideField: 'ดาวเทียมถ่ายภาพของรัฐบาลจีน มีกล้องขาวดำ 2\u00a0m และกล้องมุมกว้าง 16\u00a0m',
    gaofen2: 'กล้องถ่ายภาพของรัฐบาลจีน พิกเซลขาวดำ 80\u00a0cm',
    gaofen7: 'กล้องถ่ายภาพสเตอริโอเพื่อทำแผนที่ของรัฐบาลจีน พิกเซลละเอียดกว่า 1\u00a0m',
    gaofenOptical: 'ดาวเทียมถ่ายภาพเชิงแสงความละเอียดสูงของรัฐบาลจีน ข้อมูลจำเพาะไม่เปิดเผย',

    // ── Radar satellites (they see through cloud and at night) ──
    sentinel1: 'เรดาร์ย่านความถี่ C ของ Copernicus ที่เผยแพร่ทุกภาพ: แนวกวาดภาพกว้าง 250\u00a0km ไปด้านหนึ่ง พิกเซล 20\u00a0m ทะลุเมฆได้ ทั้งกลางวันและกลางคืน',
    iceye: 'ดาวเทียมเรดาร์ขนาดเล็กย่านความถี่ X รับคำสั่งให้ถ่ายภาพทะลุเมฆได้ ทั้งกลางวันและกลางคืน',
    capella: 'ดาวเทียมเรดาร์ย่านความถี่ X ให้ภาพโหมด spotlight ความละเอียดราว 50\u00a0cm ทั้งกลางวันและกลางคืน',
    umbra: 'ดาวเทียมเรดาร์ย่านความถี่ X ให้ภาพโหมด spotlight ละเอียดได้ถึงราว 25\u00a0cm',
    japaneseSmallRadar: 'ดาวเทียมเรดาร์ขนาดเล็กย่านความถี่ X ของญี่ปุ่น',
    kompsat5: 'ดาวเทียมเรดาร์ย่านความถี่ X ของเกาหลีใต้ ให้ภาพโหมด spotlight ความละเอียด 1\u00a0m',
    terrasarX: 'ดาวเทียมเรดาร์ย่านความถี่ X ของเยอรมนี ถ่ายภาพมาตั้งแต่ปี 2007',
    tandemX: 'บินเป็นรูปขบวนชิดกับ TerraSAR-X เพื่อทำแผนที่ภูมิประเทศของโลกด้วยเรดาร์',
    cosmoSkymed: 'ดาวเทียมเรดาร์ย่านความถี่ X ของอิตาลี ในระบบ COSMO-SkyMed',
    paz: 'ดาวเทียมเรดาร์ย่านความถี่ X ของสเปน',
    radarsat2: 'ดาวเทียมเรดาร์ย่านความถี่ C ของแคนาดา ถ่ายภาพมาตั้งแต่ปี 2007',
    rcm: 'หนึ่งในดาวเทียม 3\u00a0ดวงของ RADARSAT Constellation Mission ของแคนาดา',
    saocom: 'ดาวเทียมเรดาร์ย่านความถี่ L ของอาร์เจนตินา วัดความชื้นในดินด้วย',
    alos2: 'ดาวเทียมเรดาร์ย่านความถี่ L ของญี่ปุ่น ถ่ายภาพมาตั้งแต่ปี 2014',
    alos4: 'ดาวเทียมเรดาร์ย่านความถี่ L ของญี่ปุ่น รุ่นสืบต่อจาก ALOS-2',
    nisar: 'เรดาร์สองย่านความถี่ ทำแผนที่เป็นแนวกวาดภาพกว้าง 242\u00a0km เพื่อวัดการเคลื่อนตัวของพื้นดิน',
    superviewNeo2: 'ดาวเทียมเรดาร์เชิงพาณิชย์ย่านความถี่ X ของจีน',
    gaofen3: 'ดาวเทียมเรดาร์ย่านความถี่ C ของรัฐบาลจีน',
    gaofen12: 'ดาวเทียมเรดาร์ของรัฐบาลจีน ข้อมูลจำเพาะไม่เปิดเผย',

    // ── Crewed space stations ──
    iss: 'สถานีอวกาศนานาชาติ มีลูกเรืออยู่ประจำต่อเนื่องมาตั้งแต่เดือนพฤศจิกายนปี 2000',
    tiangong: 'สถานีอวกาศของจีน สร้างขึ้นรอบโมดูลหลัก Tianhe ที่ส่งขึ้นสู่อวกาศในปี 2021',
  },
}
export default sats
