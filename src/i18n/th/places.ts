/**
 * Thai names for the curated places (see docs/i18n/th.md §4.4, §8.3): the landing's three example chips and the
 * "สุ่มให้ฉัน" pool, every id with the same fields as English (src/i18n/en/plain/placeNames.ts).
 *
 * Why these names: each is the name Thai atlases, the Royal Society's transliteration and Thai news use («พีระมิดแห่ง
 * กีซา», «แกรนด์แคนยอน», «น้ำตกไนแอการา», «คลองสุเอซ», «นครวัด», «เซี่ยงไฮ้»). Thai builds a name with the common noun
 * first, so a label says what the thing is where Thai readers would («ภูเขาไฟฟูจิ», «เขื่อนฮูเวอร์», «ยอดเขา
 * เอเวอเรสต์», «ภูเขาไฟวิสุเวียส»); a class noun is allowed here because the place is known, and a runtime place slot
 * never gets one (th.md §5.1). A place Thai has no settled spelling for keeps its own name in Latin letters («Palm
 * Jumeirah», which Thai writes three ways, «Hardy Reef», «Sossusvlei», «Bingham Canyon», «Mount Whaleback», «Teide»)
 * rather than a transliteration nobody has seen.
 *
 * Three labels say what the point is rather than translate word for word: «ไร่วงกลมการ์เดนซิตี» (centre-pivot fields:
 * a literal "crop circles" would be the alien legend), «นาเกลือทะเลเดดซี» (the evaporation ponds) and «เรือนกระจก
 * อัลเมริอา». «เชอร์โนบิล» is the bare name, as English has it.
 *
 * Sublabels run from the most specific place outward, separated by spaces (Thai lists short Thai names with a space,
 * not a comma), with a comma only after a part in Latin letters. A region takes its class noun («รัฐ», «แคว้น»,
 * «จังหวัด», «มณฑล»), which is how Thai tells «รัฐวอชิงตัน» from the capital, and a town whose name reads as a common
 * word takes «เมือง» («เมืองเพจ»: bare, it is a web page); the United States is «สหรัฐอเมริกา», other countries as
 * Thai writes them («ตุรกี», the name Thai readers use; «เมียนมา»-style official renamings are followed only where
 * Thai usage has). Labels are
 * written with plain spaces and no no-break space: once picked, a label is a [PLACE] slot like any other. Chips stay
 * under about 12 cells. Usage stats and shares keep the English label, so nothing here splits a count.
 *
 * No Thai speaker has checked these against current usage: docs/i18n/th.md lists them among the first things to
 * confirm.
 */
import type en from '../en/places'

const places: typeof en = {
  // The example chips
  area51: { chip: 'แอเรีย 51', label: 'แอเรีย 51', sublabel: 'กรูมเลก รัฐเนวาดา สหรัฐอเมริกา' },
  centralPark: { chip: 'เซ็นทรัลพาร์ก', label: 'เซ็นทรัลพาร์ก', sublabel: 'นิวยอร์ก สหรัฐอเมริกา' },
  giza: { chip: 'กีซา', label: 'พีระมิดแห่งกีซา', sublabel: 'กีซา อียิปต์' },
  // "สุ่มให้ฉัน"
  uluru: { label: 'อูลูรู', sublabel: 'นอร์เทิร์นเทร์ริทอรี ออสเตรเลีย' },
  palmJumeirah: { label: 'Palm Jumeirah', sublabel: 'ดูไบ สหรัฐอาหรับเอมิเรตส์' },
  worldIslands: { label: 'หมู่เกาะเดอะเวิลด์', sublabel: 'ดูไบ สหรัฐอาหรับเอมิเรตส์' },
  grandCanyon: { label: 'แกรนด์แคนยอน', sublabel: 'รัฐแอริโซนา สหรัฐอเมริกา' },
  meteorCrater: { label: 'หลุมอุกกาบาตแบร์ริงเจอร์', sublabel: 'รัฐแอริโซนา สหรัฐอเมริกา' },
  lowerManhattan: { label: 'โลเวอร์แมนแฮตตัน', sublabel: 'นิวยอร์ก สหรัฐอเมริกา' },
  lasVegasStrip: { label: 'ลาสเวกัสสตริป', sublabel: 'รัฐเนวาดา สหรัฐอเมริกา' },
  hooverDam: { label: 'เขื่อนฮูเวอร์และทะเลสาบมีด', sublabel: 'รัฐเนวาดาและรัฐแอริโซนา สหรัฐอเมริกา' },
  goldenGate: { label: 'โกลเดนเกต', sublabel: 'ซานฟรานซิสโก สหรัฐอเมริกา' },
  kennedySpaceCenter: { label: 'ศูนย์อวกาศเคนเนดี', sublabel: 'รัฐฟลอริดา สหรัฐอเมริกา' },
  washingtonDc: { label: 'วอชิงตัน ดี.ซี.', sublabel: 'เนชันแนลมอลล์ สหรัฐอเมริกา' },
  mountStHelens: { label: 'ภูเขาไฟเซนต์เฮเลนส์', sublabel: 'รัฐวอชิงตัน สหรัฐอเมริกา' },
  niagaraFalls: { label: 'น้ำตกไนแอการา', sublabel: 'รัฐออนแทรีโอ แคนาดา' },
  panamaCanal: { label: 'คลองปานามา', sublabel: 'ประตูน้ำกาตุน ปานามา' },
  rioDeJaneiro: { label: 'รีโอเดจาเนโร', sublabel: 'ภูเขาชูการ์โลฟและหาดโกปากาบานา บราซิล' },
  paris: { label: 'ปารีส', sublabel: 'แคว้นอีล-เดอ-ฟร็องส์ ฝรั่งเศส' },
  venice: { label: 'เวนิส', sublabel: 'แคว้นเวเนโต อิตาลี' },
  vesuvius: { label: 'ภูเขาไฟวิสุเวียส', sublabel: 'เนเปิลส์ อิตาลี' },
  istanbul: { label: 'อิสตันบูล', sublabel: 'ช่องแคบบอสพอรัส ตุรกี' },
  chernobyl: { label: 'เชอร์โนบิล', sublabel: 'แคว้นเคียฟ ยูเครน' },
  tableMountain: { label: 'ภูเขาเทเบิล', sublabel: 'เคปทาวน์ แอฟริกาใต้' },
  kilimanjaro: { label: 'ยอดเขาคิลิมันจาโร', sublabel: 'แคว้นคิลิมันจาโร แทนซาเนีย' },
  everest: { label: 'ยอดเขาเอเวอเรสต์', sublabel: 'เนปาลและจีน' },
  angkorWat: { label: 'นครวัด', sublabel: 'เสียมราฐ กัมพูชา' },
  singapore: { label: 'สิงคโปร์', sublabel: 'มารีนาเบย์ สิงคโปร์' },
  hongKong: { label: 'ฮ่องกง', sublabel: 'อ่าววิกตอเรีย ฮ่องกง' },
  tokyo: { label: 'โตเกียว', sublabel: 'โตเกียว ญี่ปุ่น' },
  fuji: { label: 'ภูเขาไฟฟูจิ', sublabel: 'จังหวัดชิซูโอกะ ญี่ปุ่น' },
  sydneyHarbour: { label: 'อ่าวซิดนีย์', sublabel: 'ซิดนีย์ ออสเตรเลีย' },
  richat: { label: 'โครงสร้างริชาต', sublabel: 'ทะเลทรายสะฮารา มอริเตเนีย' },
  greatBlueHole: { label: 'เกรตบลูโฮล', sublabel: 'Lighthouse Reef, เบลีซ' },
  boraBora: { label: 'โบราโบรา', sublabel: 'หมู่เกาะโซไซเอตี เฟรนช์โปลินีเซีย' },
  hardyReef: { label: 'Hardy Reef', sublabel: 'เกรตแบร์ริเออร์รีฟ ออสเตรเลีย' },
  male: { label: 'มาเล', sublabel: 'นอร์ทมาเลอะทอลล์ มัลดีฟส์' },
  deadSea: { label: 'นาเกลือทะเลเดดซี', sublabel: 'แอ่งตอนใต้ อิสราเอลและจอร์แดน' },
  binghamCanyon: { label: 'เหมือง Bingham Canyon', sublabel: 'รัฐยูทาห์ สหรัฐอเมริกา' },
  mountWhaleback: { label: 'เหมือง Mount Whaleback', sublabel: 'Pilbara, ออสเตรเลีย' },
  etna: { label: 'ภูเขาไฟเอตนา', sublabel: 'ซิซิลี อิตาลี' },
  santorini: { label: 'ซานโตรีนี', sublabel: 'หมู่เกาะซิคละดีส กรีซ' },
  teide: { label: 'ภูเขาไฟ Teide', sublabel: 'เตเนรีเฟ สเปน' },
  kilauea: { label: 'ภูเขาไฟคีเลาเวอา', sublabel: 'รัฐฮาวาย สหรัฐอเมริกา' },
  craterLake: { label: 'ทะเลสาบเครเตอร์', sublabel: 'รัฐออริกอน สหรัฐอเมริกา' },
  glenCanyonDam: { label: 'เขื่อนเกลนแคนยอน', sublabel: 'เมืองเพจ รัฐแอริโซนา สหรัฐอเมริกา' },
  gardenCity: { label: 'ไร่วงกลมการ์เดนซิตี', sublabel: 'รัฐแคนซัส สหรัฐอเมริกา' },
  almeria: { label: 'เรือนกระจกอัลเมริอา', sublabel: 'แคว้นอันดาลูซิอา สเปน' },
  gibraltar: { label: 'ยิบรอลตาร์', sublabel: 'ช่องแคบยิบรอลตาร์' },
  suezCanal: { label: 'คลองสุเอซ', sublabel: 'อิสมาอิลียา อียิปต์' },
  aswanDam: { label: 'เขื่อนอัสวาน', sublabel: 'ทะเลสาบนัสเซอร์ อียิปต์' },
  wadiRum: { label: 'วาดีรัม', sublabel: 'อะกาบา จอร์แดน' },
  sossusvlei: { label: 'Sossusvlei', sublabel: 'ทะเลทรายนามิบ นามิเบีย' },
  victoriaFalls: { label: 'น้ำตกวิกตอเรีย', sublabel: 'แซมเบียและซิมบับเว' },
  threeGorges: { label: 'เขื่อนสามผา', sublabel: 'มณฑลหูเป่ย์ จีน' },
  shanghai: { label: 'เซี่ยงไฮ้', sublabel: 'แม่น้ำหวงผู่ จีน' },
  itaipu: { label: 'เขื่อนอิไตปู', sublabel: 'บราซิลและปารากวัย' },
}
export default places
