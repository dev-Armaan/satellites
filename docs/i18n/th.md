# Watched: Thai (th) localisation style guide

Status: final for the first Thai release. Every Thai string the product shows follows this guide: the landing, the
results panel, the pass view, the gallery and photo viewer, the time-lapse, the HUD and globe, the share sheet, share
cards, share posts, the share page, fault notices, the boot screen and the About page. Where this guide says nothing,
follow `docs/DESIGN.md` §7 first and the English catalog (`src/i18n/en/*.ts`, `api/_lib/i18n/card/en.ts`) and its
comments second. Where this guide and DESIGN disagree on anything that is not language, DESIGN wins. The decisions
below are rules, not suggestions.

Thai took Persian's place among the 20 languages on 2026-12-01 (owner).

**What review this copy had.** The guide was written first; each namespace was then written from it, and read against
the English and the guide by a reviewer who had not written it. No Thai speaker has read it on a screen. The choices
such a reader should confirm first are listed at the end ("Open questions for a Thai reader").

**The voice in one line:** *นิ่ง ชัด สั้น พูดกับคุณคนเดียว* Calm, exact, short, and spoken to one person.

**The four Thai rules that shape everything else:**

1. **A count is noun, number, classifier, and the number never leaves its classifier.** *ดาวเทียม 256 ดวง*, *ภาพ 12
   ภาพ*, *ผ่าน 31 ครั้ง*, *7 วัน*. The space between the number and the classifier (or unit) is a no-break space,
   written in the catalog as the escape `\u00a0`, never as the literal character (§6.6). A bare number before a noun
   (*256 ดาวเทียม*) is a calque and is never written.
2. **Thai writes no full stop.** A sentence ends at a space; a clause ends at a space. No *.* closes a Thai sentence
   anywhere (headlines, cards, posts, About), and no comma joins clauses. So every sentence must be short enough, and
   start clearly enough, that the space alone reads as the stop (§6.1).
3. **Nothing is inflected, so every frame is free, but *เหนือ* and *ใต้* are traps.** Thai does not inflect: a place
   or satellite name is inserted as it comes, with a plain space on each side. But *เหนือ* is both "over" and "north",
   and *ใต้* both "under" and "south". "Over a place" is *เหนือ* + the place; a compass direction always carries
   *ทิศ* (*ทางทิศเหนือ*, *ไปทางทิศใต้*). Never a bare *เหนือ* or *ใต้* that could be read either way (§4.2).
4. **Emphasis cannot come from capitals.** Thai has no case: `text-transform: uppercase` changes nothing, so a mono
   label is told from prose by its face and place, not its letters. A label must be a label by its wording (a noun
   phrase, no sentence-final particle), and the Latin inside it (*UTC*, *Sentinel-2C*) is still uppercased by CSS.

**Notation.** `[PLACE]` a gazetteer place name (the serif accent in headlines), `[SAT]` a satellite name, `[NUM]` a
number set in mono, `[TIME]` a 24-hour clock with its zone as code writes it (`16:14:21 UTC`, `10:52 EST`), `[DATE]` a
date written by the `time` namespace or `formatDate`, `[YEAR]` a year passed as a number, `[DIR]` an 8-point compass
id. `*…*` marks the serif accent, `**…**` the bold (strong) run.

---

## 0. Decisions at a glance, and what they cost

| Question | Decision |
|:--|:--|
| Locale | `th`, own name *ไทย*, script `thai` (`html[data-script="thai"]`), Intl tag `th-u-ca-gregory` |
| Address | ***คุณ*** on every surface. Never *ท่าน*, *เธอ*, *นาย*, *ผู้ใช้*. "We" is *เรา*. No polite particles (*ครับ, ค่ะ, นะคะ, นะ, จ้า*) anywhere. |
| Product verb | ***เฝ้ามอง***. Transitive, the place or *คุณ* its object: *เฝ้ามองคุณ*, *เฝ้ามอง [PLACE]*. Never *จับตามอง* (suspicion), *สอดแนม / สอดส่อง* (spying), *สังเกตการณ์* (officialese), *ถ่ายภาพ* for what "watched" says. |
| Hero | `มีบางสิ่ง` / `เฝ้ามอง*คุณ*` / `สัปดาห์นี้` |
| Results headline | `ใน [N] วันที่ผ่านมา **ดาวเทียม [N] ดวงเฝ้ามอง** *[PLACE]*` |
| Images line | `มีภาพเผยแพร่สู่สาธารณะ **อย่างน้อย** [K] ภาพ` |
| Verdict titles | *เฝ้ามอง / น่าจะเฝ้ามอง / อาจหันมามอง / ผ่านบนฟ้า* |
| Lane labels | *ภาพ / น่าจะมอง / อาจมอง / บนฟ้า* |
| Verdict verbs (row labels) | *เฝ้ามอง / กวาดภาพผ่าน / ผ่านในระยะมองเห็น / ผ่านบนฟ้า* |
| Pass | *การโคจรผ่าน* (the noun, headings); counted with *ครั้ง*: *โคจรผ่าน 31 ครั้ง*, readout unit *31 ครั้ง* |
| Image / photo | *ภาพ* by default (counts, gallery, viewer, cards, radar, mosaics), classifier *ภาพ*. *ภาพถ่าย* only for Sentinel-2 / Landsat optical pictures. Never *รูป* (snapshots), never the classifiers *ใบ* or *รูป*. |
| Satellite | *ดาวเทียม*, classifier *ดวง*. A station is *สถานีอวกาศ* (classifier *แห่ง*). |
| Time-lapse | *ไทม์แลปส์* (the feature's name); under it *สถานที่นี้ในแต่ละปี* |
| A clock inside a sentence | `เวลา [TIME]` opening the sentence. "About": `ราว [TIME]`. |
| Numbers | Western digits always (never ๑๒๓). Decimal point, comma groups (Intl's `th`): *1,715 · 12,345 · 7.46 km/s · 25% · 5.3°* |
| Years | Gregorian always (*2026*, never *พ.ศ. 2569*, never a *ค.ศ.* prefix). In prose a year takes *ปี*: *ตั้งแต่ปี 2016* (§5.4). |
| Units | International symbols, lowercase, after a no-break space: *786 km · 10 m · 7.46 km/s*. Never *กม., ม.* (their full stop reads as a sentence end in a language that has none). Words for time: *7 วัน, 10 นาที*. |
| Coordinates | International, as code writes them: *13.7563°N 100.5018°E*. Never retyped, never *น. / อ.* |
| Compass | Prose: full Thai words with *ทิศ* (*มุ่งหน้าไปทางทิศใต้*). Readouts: international letters (*N, SSW*), as the coordinates beside them. |
| Dates | Intl's `th-u-ca-gregory` forms, with explicit fields (never `dateStyle: 'long'`, which adds *ค.ศ.*): *อาทิตย์ 1 พ.ย. · 1 พ.ย. 2026 · วันอาทิตย์ที่ 1 พฤศจิกายน*; ranges with the house arrow |
| Plurals | CLDR `other` only: one string per count. Zero is its own sentence (*ไม่มี…*), never *0 ดวง*. |
| Lists of names | A hand-made joiner, not `fmt('th').list`: *A และ B*, *A, B และ C* (§5.5) |
| Sentence gap | A space (`sentenceGap`), no full stop |
| Buttons | A bare verb, or verb + object: *แชร์, ดาวน์โหลด, คัดลอกลิงก์, ปิด, ยกเลิก*. Never *กรุณา…*, never *กด…*, never a nominalised *การ…* on a button. |
| Seasons (war zones, glaciers) | *ทุกปีในฤดูหนาว / ฤดูใบไม้ผลิ / ฤดูร้อน / ฤดูใบไม้ร่วง* |

### What these decisions cost: nothing at runtime

The owner's constraint: it must not cost more money and must stay very fast for the visitor.

- **No Thai grammar at runtime.** No inflection, no article, no agreement: a slot is inserted as it comes. The one
  thing code-like in the catalog is the list joiner (three lines, §5.5).
- **No word segmentation shipped.** Browsers break Thai lines with their own dictionary. The catalog adds only
  no-break spaces where a line must not break (§6.6); it never adds zero-width spaces (U+200B) and no segmenter runs.
- **No new requests.** Numbers and dates come from the browser's `Intl` through `api/_lib/i18n` (`fmt('th')`,
  `formatDate('th', …)`, `relativeFormat('th', …)`). The catalog is one static chunk that only Thai visitors load.
- **Always through the helpers, never a bare `'th'`.** `new Intl.DateTimeFormat('th')` prints Buddhist years
  (*2569*). `LOCALE_INFO.th.intl` is `th-u-ca-gregory`; `fmt('th')` and `dates.ts` use it. A catalog never names a
  BCP 47 tag itself.
- **Fonts** are the typography session's (Noto Sans Thai; Noto Serif Thai for the accent, upright, never a faked
  italic; mono labels in the Thai sans, untracked). Copy relies on none of capitals, italics or tracking.

---

## 1. Register and address

### 1.1 The decision: คุณ, neutral written Thai, no particles

| Surface | Register | Sentence shape | Example (en → th) |
|:--|:--|:--|:--|
| Display headlines | *คุณ* where the reader is addressed; otherwise third person | Declarative. No full stop. | Something watched you this week. → *มีบางสิ่งเฝ้ามองคุณสัปดาห์นี้* |
| Sentences and prose | *…ของคุณ* where English says "your"; *เรา* for "we" | Completed fact for what happened, plain present for what is. Short. | Cloud over your spot. → *มีเมฆเหนือจุดของคุณ* |
| Command buttons | No address | A bare verb, or verb + object | Share → *แชร์* · Copy link → *คัดลอกลิงก์* · Cancel → *ยกเลิก* · Close → *ปิด* |
| Invitations | *คุณ* or *ฉัน* as English has it | Verb first | Surprise me → *สุ่มให้ฉัน* · Check your place → *ดูสถานที่ของคุณ* |
| Readout labels | No address, no verb | A noun phrase of one to three words | ALTITUDE → *ความสูง* · CLOUD AT SPOT → *เมฆที่จุด* |
| Status lines | *กำลัง…* while it runs (with … where English has it); *…แล้ว* when done. The computing readout's rows are log lines instead: a bare verb while running, *…แล้ว* when done (§3.7) | | Creating link… → *กำลังสร้างลิงก์…* · Copied → *คัดลอกแล้ว* |
| Placeholders and hints | A verb phrase or noun phrase | | Search a place → *ค้นหาสถานที่* |
| Error and fault notices | *คุณ* | What happened, a space, then the one action. No apology. | Your position isn’t available right now. Search for a place instead. → *ตอนนี้ระบุตำแหน่งของคุณไม่ได้ ลองค้นหาสถานที่แทน* |
| About page | *คุณ*, a little more conversational | FAQ questions end with *?*; "No" answers the question's own verb (*ไม่* after a verb question, *ไม่ใช่* after *…คือ…ไหม / …ใช่ไหม*) | Can it see me? / No. → *มันมองเห็นฉันไหม? / ไม่* |
| Share post | Third person, except the hook | | *สัปดาห์นี้มีบางสิ่งเฝ้ามองคุณเช่นกัน* |
| Accessibility text | Same as the visible surface | | Share this pass → *แชร์การโคจรผ่านครั้งนี้* |

### 1.2 Why คุณ, and why no particles

- *คุณ* is the neutral second person of Thai software, maps and phones. *ท่าน* is a bank or a ministry; *เธอ* is a
  song; dropping the pronoun everywhere would lose the hero, whose whole event is *คุณ*.
- Polite particles (*ครับ / ค่ะ*) give the voice a gender and a service desk. The product states facts; it does not
  serve. Thai without particles is not rude in written UI: it is how headlines, labels and reference text are written.
- *กรุณา* ("please") and *ขออภัย* ("we apologise") are the service voice English does not have here. Write the fact
  and the action.
- *ฉัน* is the reader speaking (buttons that say "my", FAQ questions): *ใช้ตำแหน่งของฉัน*, *มันมองเห็นฉันไหม?*

### 1.3 "You", "your", "we", "it"

| English | Thai | Never |
|:--|:--|:--|
| you (hero, hooks, CTA) | *คุณ* | *ท่าน, เธอ, ผู้ใช้* |
| your spot | *จุดของคุณ* | *ตำแหน่งที่คุณอยู่* (the searched place need not be where the reader stands) |
| the place (English "it", "here") | *สถานที่นี้, ที่นี่, จุดนี้* | a pronoun that could be the satellite |
| your sky / your horizon / your clouds, not your streets | *ท้องฟ้าของคุณ, ขอบฟ้าของคุณ, เห็นเมฆของคุณ ไม่ใช่ถนนของคุณ* | |
| we | *เรา* (*เรานับไม่ได้, เราไม่อาจรู้ได้*) | *ทางเรา, ทีมงาน* |
| it (the satellite) | Drop the subject, or name the part: *กล้อง, เรดาร์, ผู้ดำเนินการ, ดาวเทียมดวงนี้* | *มัน* in statements (it reads as contempt for a thing, or as a creature). The one place *มัน* stays is About's question *มันมองเห็นฉันไหม?*, where a reader really would say it. |
| the satellites we track | *ดาวเทียมที่เราติดตาม* (*ติดตาม*, never *เฝ้ามอง*: that verb is reserved for satellites watching places) | |

---

## 2. Voice

### 2.1 What "declarative, specific, quietly uncanny, second person" sounds like in Thai

- **Declarative.** Subject, verb, object, with no softeners: no *นะ*, *เลย*, *จัง*, *ค่อนข้าง*, *นั่นเอง*. Hedge only
  where English hedges, with one word: *อาจ* (could), *น่าจะ* (likely), *แทบจะแน่นอน* (almost certainly). Never two.
- **Specific.** A number with its classifier beats any adjective: *ดาวเทียม 256 ดวง*, not *ดาวเทียมมากมาย*.
- **Quietly uncanny.** The watcher stays unnamed: *บางสิ่ง*, never *ใครบางคน* (a person, a stalker). No exclamation
  marks, no *!!*, no *555*, no rhetorical questions outside the hooks and the share page. The chill comes from a
  plain statement of an odd fact: *เห็นเมฆของคุณ ไม่ใช่ถนนของคุณ*
- **Second person, quietly.** The hero's *คุณ* is the event. Body copy says *…ของคุณ* where English says "your" and
  drops it where Thai would (*ตำแหน่งของคุณ* once, then *ตำแหน่ง*).
- **Aspect is said only when it matters.** Thai verbs carry no tense: the time phrase does (*ใน 7 วันที่ผ่านมา*,
  *เวลา 16:14 UTC*). Add *แล้ว* for "done" (*คัดลอกแล้ว*), *ยัง…ไม่* for "not yet", *กำลัง* for "in progress", and
  nothing else: no *ได้ทำการ…*, no *ได้* + verb as a fake past in a statement. *ได้* stays inside *ว่า…หรือไม่*
  ("whether it did": *ไม่เปิดเผยว่าได้หันมามองหรือไม่*), where it marks that the act took place.

### 2.2 Rhythm

- One idea per sentence, 6–18 words. Where English chains with a comma, Thai takes a space and a new clause.
- A sentence opens on its time or its subject, so the space before it reads as a stop: *เวลา 16:14:21 UTC
  Sentinel-2C โคจรผ่าน…*, *กล้องมองตรงลงมา*, *เมฆปกคลุมทั้งภาพ: 25%*.
- Verbs over noun chains: *เผยแพร่* not *ทำการเผยแพร่*; *โคจรผ่าน* not *มีการโคจรผ่าน*. *การ…* / *ความ…* only where
  the thing really is a noun (a heading, a readout label: *การโคจรผ่าน, ความสูง, ความเร็ว*).
- Avoid the *ถูก* passive (it carries a sense of something done to a victim): *มีภาพเผยแพร่…*, *ยังไม่มีภาพเผยแพร่*,
  or the active with its agent. It stays where the thing really did suffer it: *ถูกเมฆบัง*, *การเข้าถึงตำแหน่งถูก
  ปิดกั้นอยู่*.

### 2.3 Avoid

| Avoid | Why | Instead |
|:--|:--|:--|
| *กรุณา, โปรด, ขออภัย, ขอบคุณที่…* | Service voice. | The fact and the action. |
| *ครับ, ค่ะ, นะคะ, นะ, เลย, จ้า* | Particles (§1.2). | Nothing. |
| *ทำการ* + verb, *มีการ* + verb, *ดำเนินการ…* | Officialese. | The verb. |
| *ซึ่ง* chains, *อันเนื่องมาจาก, ทั้งนี้, ดังกล่าว* | Paperwork. | Two sentences; *เพราะ, จึง, แต่*. |
| *มัน* for the satellite in a statement | §1.3. | Drop it or name the part. |
| *ค้นพบ!, สุดยอด, เหลือเชื่อ, มาลองกัน* | Marketing. | Nothing. |
| *เกิดข้อผิดพลาดบางอย่าง* | It echoes the hero's *บางสิ่ง*, and says nothing. | *เกิดข้อผิดพลาด* |
| *จับตามอง, สอดแนม, สอดส่อง, สปาย, ดาวเทียมสอดแนม* | Claims of intent we cannot make. | *เฝ้ามอง*; *ดาวเทียมทหาร*, *ไม่เปิดเผย* |
| *ใครบางคน* for the watcher | A person. | *บางสิ่ง* |
| Transliterated English where Thai has a plain word (*โลเคชัน, อิมเมจ, เสิร์ช*) | Chat language. | *ตำแหน่ง, ภาพ, ค้นหา* |
| *ๆ* in display copy, *ฯลฯ* anywhere | Casual / lazy. | The word once; a full list. |
| Thai digits (๑๒๓), *พ.ศ.*, *น.* after a clock (*16:14 น.*) | One screen must not count two ways; the clock already carries its zone. | Western digits, Gregorian years, `[TIME]` as code writes it |

The settled loanwords are kept, because the Thai coinages are stiffer than what every Thai phone already says:
*แชร์, ลิงก์, ดาวน์โหลด, โหลด, คลิก, เรดาร์, อินฟราเรด, พิกเซล, ไทม์ไลน์, ไทม์แลปส์, วิดีโอ, เบราว์เซอร์, โมเสก, เฟรม*.
Spell them as the Royal Society does (*ลิงก์* not *ลิงค์*, *วิดีโอ* not *วีดีโอ*, *เบราว์เซอร์* not *บราวเซอร์*,
*อินเทอร์เน็ต* not *อินเตอร์เน็ต*, *ไทม์แลปส์*).

### 2.4 Before and after

| English | Literal (wrong) | House Thai | What changed |
|:--|:--|:--|:--|
| In the last 7 days, 256 satellites watched Waterloo. | ในช่วง 7 วันล่าสุด, 256 ดาวเทียมได้ทำการจับตามอง Waterloo. | ใน 7 วันที่ผ่านมา **ดาวเทียม 256 ดวงเฝ้ามอง** *Waterloo* | Noun, number, classifier; the product verb; no comma, no full stop, no *ได้ทำการ*. |
| It was looking straight down. | มันกำลังมองตรงลงไปข้างล่าง. | กล้องมองตรงลงมา | No *มัน*; the part is named; *ลงมา* (down towards the reader's place). |
| Its operator doesn’t say whether it looked. | ผู้ดำเนินการของมันไม่ได้พูดว่ามันได้มองหรือไม่. | ผู้ดำเนินการไม่เปิดเผยว่าได้หันมามองหรือไม่ | *ไม่เปิดเผย* is what one does with something kept back. |
| 27 images were made public. | 27 ภาพถูกทำให้เป็นสาธารณะ. | มีภาพเผยแพร่สู่สาธารณะ 27 ภาพ | *มี…* instead of a *ถูก* passive; the count closes the sentence, where Thai puts the new fact. |
| Location access is blocked. Allow it in your browser settings, or search for a place. | การเข้าถึงตำแหน่งถูกบล็อก กรุณาอนุญาตในการตั้งค่าเบราว์เซอร์ของท่าน… | การเข้าถึงตำแหน่งถูกปิดกั้นอยู่ อนุญาตได้ในการตั้งค่าเบราว์เซอร์ หรือค้นหาสถานที่แทน | No *กรุณา*, no *ท่าน*. |

---

## 3. The key lines

### 3.1 Hero (poster: three lines, one accent)

```
มีบางสิ่ง
เฝ้ามอง*คุณ*
สัปดาห์นี้
```

- Catalog: `hero: [['มีบางสิ่ง'], ['เฝ้ามอง', accent('คุณ')], ['สัปดาห์นี้']]`; the card's `hero` is the same.
- Accent: ***คุณ*** only (the Thai serif, upright, signal orange), written against *เฝ้ามอง* with no space, as Thai
  writes a verb and its object.
- No full stop (rule 2). The English comment's "keep the full stop" does not apply to Thai.
- *มีบางสิ่ง…*: Thai introduces an indefinite subject with *มี* ("there is something that…"); a bare *บางสิ่ง
  เฝ้ามองคุณ* reads as translated. *บางสิ่ง*, not *บางอย่าง*: both are "something", *บางสิ่ง* is the quieter, slightly
  literary one; *บางอย่าง* is what one says of a noise in the kitchen.
- *สัปดาห์นี้*, not *อาทิตย์นี้*: *อาทิตย์* is also Sunday and the sun, and sits beside both on this product's screens.
- Tab title (`documentTitle`, `bootText.title`): *Watched · มีบางสิ่งเฝ้ามองคุณสัปดาห์นี้*. Share page title:
  *มีบางสิ่งเฝ้ามองคุณสัปดาห์นี้*.
- Loading screen: `loading` *กำลังโหลด Watched*, `slow` *การเชื่อมต่อช้า ยังโหลดอยู่*.

| Alternate (rejected) | Why it lost |
|:--|:--|
| มีบางสิ่ง / จับตามอง*คุณ* / สัปดาห์นี้ | *จับตามอง* is to keep someone under watch because they are suspected: an accusation. |
| มีใครบางคน / เฝ้ามอง*คุณ* … | A person. |
| *คุณ*ถูกเฝ้ามอง / สัปดาห์นี้ | The *ถูก* passive makes the reader a victim and loses the unnamed watcher. |
| มีบางสิ่ง / เฝ้าดู*คุณ* … | *เฝ้าดู* leans to "monitor, look after" (a nurse, a guard). *เฝ้ามอง* is the gaze alone. |

### 3.2 Sub line

**Final:** *เลือกสถานที่ใดก็ได้บนโลก แล้วดูดาวเทียมทุกดวงที่โคจรผ่านเหนือที่นั่นใน 7 วันที่ผ่านมา พร้อมภาพจริงที่
ดาวเทียมถ่ายไว้*

- The number tied to its unit: `…ใน 7\u00a0วันที่ผ่านมา…`. The same sentence is `card.page.description`.
- *เลือก* covers every way in (typing, chips, a pin, the location button). *ภาพจริง*: "actual". *ถ่ายไว้* is allowed
  here: the sentence is about taking the pictures, not the product verb.

### 3.3 Results headline and second line

**Headline, at least one satellite** (`results.headline.watched`):

| Case | Frame |
|:--|:--|
| Current window | `ใน [DAYS] วันที่ผ่านมา **ดาวเทียม [NUM] ดวงเฝ้ามอง** *[PLACE]*` |
| A one-day window | `ใน 24 ชั่วโมงที่ผ่านมา **…** *[PLACE]*` |
| Old window (`from`, `to` from `time.dayMonth`) | `ระหว่าง [FROM] ถึง [TO] **ดาวเทียม [NUM] ดวงเฝ้ามอง** *[PLACE]*` |

Parts: `['ใน ', '7', '\u00a0วันที่ผ่านมา ', strong('ดาวเทียม\u00a0', num('256'), '\u00a0ดวงเฝ้ามอง'), ' ', accent(place)]`.

- **Accent:** the place only. **Strong:** the noun, the count, the classifier and the verb. Nothing after the place.
- The place closes the sentence: Thai is subject, verb, object, and the last word of a Thai sentence is where the
  weight falls. Write the place with a plain space before it and plain spaces inside it.
- In a display headline the noun is tied to its number too (*ดาวเทียม\u00a0256\u00a0ดวงเฝ้ามอง*): a line must not
  open on a bare number.

**Headline, none** (`results.headline.none`), no strong part, the place still the accent:

- current: `สัปดาห์นี้ไม่มีดาวเทียมที่เราติดตามดวงใดเฝ้ามอง *[PLACE]*`
- past: `สัปดาห์นั้นไม่มีดาวเทียมที่เราติดตามดวงใดเฝ้ามอง *[PLACE]*`

**Second line** (`results.imagesPublic`, `noImages`, `archiveDown`):

| Case | Text |
|:--|:--|
| k ≥ 1 | `['มีภาพเผยแพร่สู่สาธารณะ', strong(' อย่างน้อย'), ' ', num('31'), '\u00a0ภาพ']`: the strong part carries its own leading space, so no double space is left when it goes (*อย่างน้อย* shows while the count can grow; the sentence reads with and without it) |
| none, this week / that week | *สัปดาห์นี้ไม่มีภาพเผยแพร่สู่สาธารณะ* / *สัปดาห์นั้นไม่มีภาพเผยแพร่สู่สาธารณะ* |
| none, on a card or post | *ไม่มีภาพเผยแพร่สู่สาธารณะ* |
| archives down (long) | *คลังภาพไม่ตอบกลับ ตอนนี้เราจึงนับภาพสาธารณะไม่ได้* |
| archives down (card, one line) | *คลังภาพไม่ตอบกลับ* |

*เผยแพร่* is the one verb for "made public" and "published" on every screen; *สู่สาธารณะ* is added where English says
"public" and the line has room.

**Why no image (`results.why`)**: whole sentences; the place is *สถานที่นี้* / *ที่นี่*:

| Key | Thai |
|:--|:--|
| sunNeverRose | *ดวงอาทิตย์ไม่ขึ้นเลยทั้งสัปดาห์ กล้องกลางวันจึงมองไม่เห็นสถานที่นี้* |
| sunBarelyRose | *ดวงอาทิตย์แทบไม่ขึ้น กล้องกลางวันจึงมองไม่เห็นสถานที่นี้* |
| infrared | `['ดาวเทียมอุตุนิยมวิทยายังกวาดภาพผ่านด้วยอินฟราเรด ', num('42'), '\u00a0ครั้ง']` |
| radar | *เรดาร์ไม่ต้องใช้แสง* then the hand-joined list, then *เข้ามาในระยะรวม [NUM] ครั้ง* |
| unpublished | *Sentinel-2 หรือ Landsat โคจรผ่านตอนกลางวัน 3 ครั้ง แต่ยังไม่มีภาพเผยแพร่* |
| none | *ไม่มีดาวเทียมถ่ายภาพแบบเปิดดวงใดโคจรผ่านตอนกลางวัน* |

### 3.4 Pass sentences

> EN: Sentinel-2C crossed 786 km overhead at 16:14:21 UTC, moving south at 7.46 km/s. It was looking straight down.
> Cloud cover across the scene: 25%.
>
> TH: เวลา 16:14:21 UTC Sentinel-2C โคจรผ่านเหนือจุดของคุณพอดี ที่ความสูง 786 km มุ่งหน้าไปทางทิศใต้ด้วยความเร็ว
> 7.46 km/s กล้องมองตรงลงมา เมฆปกคลุมทั้งภาพ: 25%

**Why the clock first and the verb right after the name.** Satellite names end in numbers (*Landsat 9, GOES-19*): a
clock or a height straight after one reads as one run of digits. *เวลา [TIME]* opens the sentence (and makes the
space before it a stop), and the verb follows the name.

| Message | Frame |
|:--|:--|
| `pass.crossed`, overhead | `เวลา [TIME] [SAT] โคจรผ่านเหนือจุดของคุณพอดี ที่ความสูง [ALT] km มุ่งหน้าไปทาง[DIR]ด้วยความเร็ว [V] km/s` |
| `pass.crossed`, offset | `เวลา [TIME] [SAT] โคจรผ่านที่ความสูง [ALT] km ห่างจากจุดของคุณ [KM] km ไปทาง[DIR] มุ่งหน้าไปทาง[DIR]ด้วยความเร็ว [V] km/s` |
| `pass.lookingDown` | *กล้องมองตรงลงมา* |
| `pass.lookingOff` | `['กล้องมองเอียงจากแนวดิ่ง ', num('5.3', '°')]` |
| `pass.cloudCover` | `['เมฆปกคลุมทั้งภาพ: ', num('25', '%')]` |
| `likely.dark` | *ที่นี่มืดอยู่ กล้องอุตุนิยมวิทยายังกวาดภาพตอนกลางคืนด้วยอินฟราเรด จึงเห็นเมฆของคุณ ไม่ใช่ถนนของคุณ* |
| `could.camera` | *อาจเฝ้ามองสถานที่นี้ได้โดยเอียงจากแนวดิ่ง [DEG]° เราไม่อาจรู้ได้ว่าได้มองหรือไม่* |
| `could.insideSwath` | `[PLACE] อยู่ในแนวกวาดภาพกว้าง [W] km ผู้ดำเนินการไม่เปิดเผยว่าถ่ายภาพที่ใด เราจึงไม่อาจรู้ได้` |
| `pass.overhead` | `เวลา [TIME] [SAT] โคจรผ่านที่ความสูง [ALT] km ทาง[DIR]ของคุณ สูงจากขอบฟ้า [EL]°` |
| `pass.darkStation` | *ที่ที่คุณอยู่มืดแล้ว หากสถานียังรับแสงอาทิตย์ สถานีจะเป็นจุดสว่างนิ่งที่เคลื่อนข้ามท้องฟ้าของคุณ* (no *มัน*) |
| `pass.geo.sits` | `[SAT] ไม่ได้โคจรผ่าน แต่ลอยนิ่งเหนือเส้นศูนย์สูตรที่ความสูง [ALT] km ตรงลองจิจูด [SEAT] และกวาดภาพโลกทั้งซีกที่อยู่ใต้ดาวเทียมทุก [N] นาที` |

- `[DIR]` is a whole phrase from a table that already has *ทิศ*: *ทิศเหนือ, ทิศตะวันออกเฉียงเหนือ, ทิศตะวันออก,
  ทิศตะวันออกเฉียงใต้, ทิศใต้, ทิศตะวันตกเฉียงใต้, ทิศตะวันตก, ทิศตะวันตกเฉียงเหนือ* (rule 3).
- A unit sits inside the number part, so it is set with it: `num('786', 'km')`, `num('5.3', '°')`.
- After a sentence whose subject is the satellite, the next ones drop the subject or name a part (*กล้อง, เรดาร์,
  ผู้ดำเนินการ*). After a sentence about the place, name the satellite's part again.

### 3.5 Share headlines, cards, posts and the share page

**The card headline is set by phrase**, like Japanese and Korean (`api/_lib/i18n/card/ja.ts`, docs/I18N.md "The share
card"): the card's renderers cannot break Thai inside a run, so each text part of the headline is one display line,
never broken inside. Write every part as a line-sized phrase: a verb phrase of at most about 10 spacing characters
(count consonants and the vowels that take a cell, not the marks above and below), a count or a satellite's name as
a part of its own (*ดาวเทียม 12,345 ดวง* is 17 cells: the size steps down to fit it), at most four lead parts, then
the place.
The place is the last block, the accent, with no full stop after it.

| Message | Parts | Reads |
|:--|:--|:--|
| `headline` | `['ดาวเทียม\u00a0[N]\u00a0ดวง', 'เฝ้ามอง', accent(place)]` | ดาวเทียม 7 ดวง / เฝ้ามอง / *Waterloo* |
| `headline`, n = 0 | `['ไม่มีดาวเทียม', 'ที่เราติดตาม', 'เฝ้ามอง', accent(place)]` | |
| `headlineBy.imaged` | `['[SAT]', 'เฝ้ามอง', accent(place)]` | Sentinel-2C / เฝ้ามอง / *Waterloo* |
| `headlineBy.likely` | `['[SAT]', 'กวาดภาพผ่าน', accent(place)]` | |
| `headlineBy.could` | `['[SAT]', 'อาจหันมามอง', accent(place)]` | |
| `headlineBy.overhead` | `['[SAT]', 'โคจรผ่านเหนือ', accent(place)]` | ISS / โคจรผ่านเหนือ / *Waterloo* |
| `headlineWeek` | `['สัปดาห์นี้', 'ดาวเทียม\u00a0[N]\u00a0ดวง', 'เฝ้ามอง', accent(place)]`; n = 0: `['สัปดาห์นี้', 'ไม่มีดาวเทียม', 'ที่เราติดตาม', 'เฝ้ามอง', accent(place)]` | |

- A nameless satellite is *ดาวเทียมดวงหนึ่ง* in a sentence or headline, *ดาวเทียมไม่ทราบชื่อ* as a label on its own.
  In a sentence it is our own Thai phrase, not a slot: it closes up to the words around it (*ดาวเทียมดวงหนึ่งโคจรผ่าน
  เหนือ…*, *ภาพแรกมาจากดาวเทียมดวงหนึ่ง*), where a real name keeps its spaces.
- Every other line of the card (the line under the headline, notes, chips) is written so that it fits its line, or
  has a space at each point where it may wrap: outside the headline a Thai run still breaks only at its spaces there.
- Mono labels on the card are stored as they are shown: Thai has no capitals.

**Cloud channels** (`card.cloud`):

| Case | sub | chip | post |
|:--|:--|:--|:--|
| only (≥ 90 %) | *เมฆปกคลุม เห็นแต่เมฆ* | *เมฆปกคลุม · 92%* | *เห็นแต่เมฆ* |
| mostly | *ส่วนใหญ่เป็นเมฆ: 81% ของภาพ* | *เมฆมาก · 81%* | *เห็นเมฆเป็นส่วนใหญ่ (81%)* |
| spot | *มีเมฆเหนือจุดนี้พอดี* | *เมฆบังจุด* | *จุดนี้ถูกเมฆบัง* |

**Share page and post:** a dateline first (`[DATE] [CLOCK] [ZONE]`), a space, then the sentence: *[SAT] โคจรผ่านเหนือ
[PLACE] ที่ความสูง [ALT] km มุ่งหน้าไปทางทิศใต้*. Missing parts drop cleanly. `page.title`: the hero in one line.
`question`: *สัปดาห์นี้มีอะไรเฝ้ามองคุณบ้าง?* `invite`: *ดูว่าอะไรเฝ้ามองคุณ*. `hookWatched`: *สัปดาห์นี้มีบางสิ่ง
เฝ้ามองคุณเช่นกัน*. `hookPassed`: *สัปดาห์นี้มีอะไรผ่านเหนือศีรษะคุณบ้าง?* File names stay ASCII.

### 3.6 The four verdicts (one vocabulary everywhere)

Source of truth: `src/i18n/th/verdicts.ts`; the card mirrors it.

| verdict | title | short (lane) | unit | definition | verb (row label) |
|:--|:--|:--|:--|:--|:--|
| imaged | เฝ้ามอง | ภาพ | ครั้ง | *มีภาพจริงของสถานที่นี้อยู่ในคลังภาพสาธารณะ* | เฝ้ามอง |
| likely | น่าจะเฝ้ามอง | น่าจะมอง | ครั้ง | *แนวกวาดภาพของกล้องแบบตายตัวครอบคลุมสถานที่นี้ ยังไม่มีภาพเผยแพร่* | กวาดภาพผ่าน |
| could | อาจหันมามอง | อาจมอง | ครั้ง | *กล้องที่หันได้หรือกล้องที่ไม่เปิดเผยอยู่ในระยะ ผู้ดำเนินการไม่เปิดเผยว่าได้หันมามองหรือไม่* | ผ่านในระยะมองเห็น |
| overhead | ผ่านบนฟ้า | บนฟ้า | ครั้ง | *เคลื่อนข้ามท้องฟ้าของคุณ ทั้งสถานีอวกาศและอย่างอื่นทั้งหมด* | ผ่านบนฟ้า |

- Titles are bare verb phrases with the satellite as the implied subject: one voice for all four. *มอง* (to look) is
  used for what a camera may have done; *เห็น* (to see) only for what a picture really shows (*เห็นแต่เมฆ*).
- Unit: *ครั้ง* for every verdict (*1 ครั้ง, 31 ครั้ง*); a heading without a number is *การโคจรผ่าน*.
- A readout's accessible name: *เฝ้ามอง: 12 ครั้ง* (the title, a colon, the count).
- When a footnote or About quotes a verdict, it quotes the title in “…”.

### 3.7 Everything else, in brief

- **Landing.** *7 วันล่าสุด* (kicker). Search: *ค้นหาสถานที่* (placeholder), *สถานที่* (label), *กำลังค้นหา*,
  *ไม่พบ*, *พบ 3 รายการ*. Locate: *ใช้ตำแหน่งของฉัน*, short *ตำแหน่งฉัน*, chip *ใกล้ฉัน*. *หรือลอง* (Or try),
  *สุ่มให้ฉัน* (Surprise me), *ปักหมุด* (Drop a pin). *สร้างโดย @armaangupt0*. The ask: *ช่วยให้ Watched ฟรีต่อไป :)*
- **Results.** *สรุป · การโคจรผ่าน · เฝ้ามองตลอดเวลา* (sections). *ไทม์ไลน์*, *เล่นซ้ำ*, *ค้นหาใหม่*, *ยกเลิก*,
  *ปิด*, *เปลี่ยน*, *ล่าสุด*. Computing rows are log lines: *แค็ตตาล็อกวงโคจร → โหลดแค็ตตาล็อกแล้ว*,
  *คำนวณวงโคจร · 7 วัน → คำนวณวงโคจรแล้ว*. *ตอนนี้* (Now).
- **Products.** *โมเสกรายวัน · 250 m*, *เต็มดวง · 2 km*, *อินฟราเรด · 2 km*, *เรดาร์ Sentinel-1 · 20 m*.
- **Time-lapse.** *ไทม์แลปส์* / *สถานที่นี้ในแต่ละปี*. A year is a label, or takes *ปี*: *ตั้งแต่ปี 2016*.
  *วิดีโอ* for the MP4 button.
- **HUD and app.** *เกี่ยวกับ* (About), *ภาษา* (Language), *เกิดข้อผิดพลาด*, *โหลดใหม่* (Reload).
- **About.** Conversational *คุณ*; FAQ questions as a reader would ask them. No sentence promises more than English.

---

## 4. Glossary

### 4.1 Terms

| English | Thai | Notes |
|:--|:--|:--|
| satellite | ดาวเทียม (ดวง) | |
| weather satellite | ดาวเทียมอุตุนิยมวิทยา | the standard term; never *ดาวเทียมสภาพอากาศ* |
| radar satellite | ดาวเทียมเรดาร์ | |
| imaging satellite | ดาวเทียมถ่ายภาพ | *open imaging satellite*: *ดาวเทียมถ่ายภาพแบบเปิด* |
| (space) station | สถานีอวกาศ; second mention *สถานี* | |
| to watch | เฝ้ามอง | §0 |
| watched continuously | เฝ้ามองตลอดเวลา | |
| pass | การโคจรผ่าน; counted *ครั้ง* | never *รอบ* (a whole orbit), *เที่ยว* (a trip) |
| to cross / pass over | โคจรผ่าน; *โคจรผ่านเหนือ [PLACE]* | |
| overhead | *เหนือจุดของคุณ*; *เหนือศีรษะคุณ* only where the reader is the place; the verdict: *ผ่านบนฟ้า* | |
| image | ภาพ (ภาพ) | |
| photo | ภาพถ่าย (ภาพ) | Sentinel-2 / Landsat optical pictures only |
| scene (an archive's unit) | ภาพ; *across the scene*: *ทั้งภาพ* | |
| frame (geostationary, time-lapse) | เฟรม | |
| mosaic / daily mosaic | ภาพโมเสก / โมเสกรายวัน | *true-colour*: *สีจริง* |
| radar image | ภาพเรดาร์ | |
| infrared | อินฟราเรด | chip *IR* |
| full disc | เต็มดวง (*ภาพโลกเต็มดวง*) | |
| swath | แนวกวาดภาพ; short labels *แนวกวาด* | |
| to sweep / scan | กวาดภาพ, กวาดภาพผ่าน | |
| ground track | แนวโคจรบนพื้นโลก | |
| field of regard | ระยะหันกล้อง | label *หันได้ ±30°* |
| off-nadir | *เอียงจากแนวดิ่ง …°*; label *มุมเอียง* | never *นาเดียร์* |
| straight down | ตรงลงมา | |
| altitude | ความสูง; *ที่ความสูง 786 km* | |
| elevation (above the horizon) | sentence: *สูงจากขอบฟ้า …°*; label *มุมเงย* | |
| speed | ความเร็ว | |
| pixel / per pixel | พิกเซล / ต่อพิกเซล (*10 m ต่อพิกเซล*) | |
| resolution | ความละเอียด | |
| closest (approach) | ใกล้ที่สุด | |
| closest look | ภาพใกล้ที่สุด | |
| clear (no cloud) | ไร้เมฆ | *clearest look*: *ภาพที่ชัดที่สุด*; *last clear look*: *ภาพไร้เมฆล่าสุด* |
| clouded over / cloudy | เมฆปกคลุม (every photo, or 90 % and more) / เมฆมาก (a tag at 70 % of the scene and more) / เมฆบังจุด (cloud on the place, under 70 %) | a tag says only what is known |
| cloud / cloud cover | เมฆ / เมฆปกคลุม; caption beside a percentage *เมฆ 25%* | |
| thin cirrus | เมฆซีร์รัสบาง; readout value *ซีร์รัส* | |
| archive | คลังภาพ | *image archives*: *คลังภาพ* (no plural) |
| public / made public / published | สาธารณะ / เผยแพร่สู่สาธารณะ / เผยแพร่ | |
| commercial | เชิงพาณิชย์ | |
| operator | ผู้ดำเนินการ | never *โอเปอเรเตอร์* (a telephone operator) |
| steerable camera / fixed camera | กล้องที่หันได้ / กล้องแบบตายตัว | |
| private (not public) | ไม่เปิดเผย | never *ส่วนตัว* (personal) |
| in range / within view | อยู่ในระยะ / ในระยะมองเห็น | |
| orbit / orbital elements | วงโคจร / องค์ประกอบวงโคจร | *orbital catalog*: *แค็ตตาล็อกวงโคจร* |
| geostationary | ค้างฟ้า (*ดาวเทียมค้างฟ้า*) | Thai's own word; never *จีโอสเตชันนารี* |
| timeline | ไทม์ไลน์ | |
| replay | เล่นซ้ำ | |
| share / link | แชร์ / ลิงก์ | |
| search / place / spot | ค้นหา / สถานที่ / จุด | |
| pin | หมุด; *drop a pin*: *ปักหมุด* | |
| location (the reader's) | ตำแหน่ง (*ตำแหน่งของคุณ*); the permission: *การเข้าถึงตำแหน่ง* | |
| time zone / local time | เขตเวลา / เวลาท้องถิ่น | |
| daylight / dark | กลางวัน / มืด | |
| the Sun / the Earth / the Equator | ดวงอาทิตย์ / โลก / เส้นศูนย์สูตร | |
| horizon / sky | ขอบฟ้า / ท้องฟ้า | |
| glacier / melt season | ธารน้ำแข็ง / ฤดูน้ำแข็งละลาย | |
| About | เกี่ยวกับ | |
| loading | กำลังโหลด | |
| settings / browser / connection | การตั้งค่า / เบราว์เซอร์ / การเชื่อมต่อ | |
| plan view (the drawing of a pass) | แผนผังการโคจรผ่าน; short *แผนผัง* | never *มุมมองจากด้านบน* |
| scan line (geostationary) | เส้นกวาดภาพ; short labels *เส้นกวาด* | *this scan*: *การกวาดภาพครั้งนี้* |
| spectral band / radar band | ช่วงคลื่น / ย่านความถี่ (*ย่านความถี่ X*) | never *แบนด์* |
| panchromatic | ขาวดำ | |
| imager, instrument | กล้อง + its name (*กล้อง VIIRS*); alone *กล้องถ่ายภาพ*, *เครื่องมือ* | |
| imaged / acquired (a globe label, any sensor) | บันทึกภาพ | holds for radar and weather scans, where *ถ่ายภาพ* would not |
| constellation | กลุ่มดาวเทียม | |
| operational / spare | ประจำการ / ดวงสำรอง | |
| object (in the catalog) | วัตถุ (ชิ้น) | |
| ascending / descending | ขาขึ้น / ขาลง | |
| twilight | สนธยา | |
| globe | ลูกโลก | |
| zoom in / out | ซูมเข้า / ซูมออก | *ขยาย* is the gallery's expand |
| try again / retry | ลองอีกครั้ง / ลองใหม่ | as English tells them apart |
| just now | เมื่อสักครู่ | |
| card / post / app | การ์ด / โพสต์ / แอป | |

### 4.2 Compass, and the two traps

| id | prose (after *ไปทาง*, *ทาง*) |
|:--|:--|
| N · NE · E · SE | ทิศเหนือ · ทิศตะวันออกเฉียงเหนือ · ทิศตะวันออก · ทิศตะวันออกเฉียงใต้ |
| S · SW · W · NW | ทิศใต้ · ทิศตะวันตกเฉียงใต้ · ทิศตะวันตก · ทิศตะวันตกเฉียงเหนือ |

*เหนือ* = over, north. *ใต้* = under, south. In this product both senses stand in one sentence (*โคจรผ่านเหนือจุดของ
คุณ มุ่งหน้าไปทางทิศใต้*), so: a direction is never written without *ทิศ*; "over" is *เหนือ* followed at once by its
noun; "north up" on the plan is *ทิศเหนืออยู่บน* (never a clipped *เหนือขึ้นบน*). Readouts that show a compass
point as a value keep the international letters (*N, NNE, SW*), like the coordinates.

### 4.3 Never translated

The brand (*Watched*, *Watched.*, www.watched.earth), satellite, sensor, agency and programme names (*Sentinel-2C,
Landsat 9, VIIRS, NASA, ESA, EUMETSAT, Planetary Computer, Copernicus*), NORAD ids, *UTC*, zone abbreviations, the
licence credits (*Contains modified Copernicus Sentinel data*), *Buy Me a Coffee*, *Esc*. The brand keeps its Latin
letters and takes no Thai classifier noun unless a sentence needs one (*เว็บไซต์ Watched*).

### 4.4 Curated places (`places` namespace)

The established Thai name, as the Royal Society's gazetteer and Thai news write it (*หอไอเฟล, พีระมิดแห่งกีซา,
แกรนด์แคนยอน, น้ำตกไนแอการา, คลองปานามา, คลองสุเอซ, ภูเขาไฟฟูจิ, ยอดเขาเอเวอเรสต์, นครวัด, เวนิส, ปารีส, อิสตันบูล,
โตเกียว, สิงคโปร์, ฮ่องกง, เซี่ยงไฮ้, เชอร์โนบิล, ซานโตรีนี*). A place Thai has no settled name for keeps its own
name in Latin letters (*Palm Jumeirah, Hardy Reef, Sossusvlei, Teide*) rather than an invented transliteration. A common noun
that says what the thing is comes first, as Thai builds names (*เขื่อนฮูเวอร์, ทะเลสาบมีด, ภูเขาไฟเอตนา*). Sublabels
run from the most specific place outward, separated by a space where every part is Thai and by a comma and a space
where a part is Latin; the United States is *สหรัฐอเมริกา* (chips and tight lines: *สหรัฐฯ*). Chips stay under about
12 spacing characters. A region in a sublabel carries its class noun where Thai would say it (*รัฐเนวาดา, แคว้นเวเนโต,
จังหวัดชิซูโอกะ, เมืองเพจ*). Usage stats and shares keep the English label.

---

## 5. Grammar strategies for runtime slots

### 5.1 [PLACE]: inserted as it comes, a plain space on each side

A place arrives in English, in Thai from the place-name table (*กรุงเทพมหานคร, ปารีส, ฉนวนกาซา*), or in any script
(*Waterloo, 東京, Area 51*). Thai needs no case, article or particle on it.

- Always a plain space before and after the slot, even when the name is Thai (*เฝ้ามอง กรุงเทพมหานคร*): the name is
  data, and a Thai name closed up against a Thai word can be mis-segmented by the browser's dictionary.
- Never a no-break space inside or around a place (docs/I18N.md, "Write a place with its plain spaces").
- Never a class noun added by code (*เมือง Waterloo, ประเทศ…*): the label may be a mountain, a park or an ocean.
- Positions: as the object after the verb (*เฝ้ามอง [PLACE]*), after *เหนือ* (*โคจรผ่านเหนือ [PLACE]*), opening a
  sentence as its subject (*[PLACE] อยู่ในแนวกวาดภาพ…*), or after a colon as a label's value (*หมุด: [PLACE]*).

### 5.2 [SAT]: bare, never a class noun from code

- As a subject the name stands bare: *Sentinel-2C โคจรผ่าน…*, *ISS โคจรผ่านเหนือ…*. Do not prefix *ดาวเทียม*: the
  ISS and Tiangong are stations, and the prefix would be wrong for them.
- A plain space on each side. After the name comes a Thai word, never a number (§3.4).
- A nameless satellite (`sat` undefined): each sentence writes *ดาวเทียมดวงหนึ่ง* itself.
- Possession needs no particle on the name: *เรดาร์ของ Sentinel-1A*, *ภาพจาก Landsat 9*.

### 5.3 [NUM]: one plural category, and the classifiers

`fmt('th').plural(n, { other: … })` has the one key. Order: **noun, number, classifier**. Where the noun is its own
classifier (*ภาพ, ครั้ง, วัน, นาที, ชั่วโมง, ปี, แห่ง*) and it was just said, the count stands alone (*31 ภาพ*).

| Noun | Count |
|:--|:--|
| satellite | ดาวเทียม 1 ดวง · ดาวเทียม 256 ดวง |
| station | สถานีอวกาศ 2 แห่ง |
| image, photo, radar image | ภาพ 31 ภาพ · ภาพถ่าย 12 ภาพ · or after *มีภาพ…*: 31 ภาพ |
| frame | 12 เฟรม |
| pass | โคจรผ่าน 31 ครั้ง · 31 ครั้ง |
| time(s) | 1 ครั้ง · 3 ครั้ง (English "once" is still *1 ครั้ง*) |
| day / hour / minute / year | 7 วัน · 24 ชั่วโมง · 10 นาที · 9 ปี |
| match (search result) | พบ 3 รายการ |
| place | 3 แห่ง |
| camera | กล้อง 2 ตัว |

- "Every / all / each / which": the classifier carries it: *ดาวเทียมทุกดวง*, *ดาวเทียมดวงนี้*, *ดวงใด*, *แต่ละครั้ง*.
- "Other": *ดาวเทียมเรดาร์อีก 7 ดวง*. Ordinals: *ภาพที่ 3 จาก 27 ภาพ*; a visual counter goes through
  `system.counter` (*3 / 12*: Thai short dates are written with month names, so a slash is not a date).
- Zero is its own sentence: *ไม่มีดาวเทียม…ดวงใด…*, *ไม่มีภาพ…*. Never *0 ดวง*.
- The number is tied to its classifier or unit by `\u00a0`; the noun before the number takes a plain space in
  running text and `\u00a0` in display headlines and card parts.

### 5.4 Dates, times and years inside sentences

- A clock: `เวลา [TIME]` at the head of the sentence; "about": `ราว [TIME]`. Never *น.* after it, never *โมง / ทุ่ม*.
- A date is a dateline or a label; in a sentence it takes *วันที่* only when written in full by Intl's long form
  (*วันอาทิตย์ที่ 1 พฤศจิกายน*). Ranges in a sentence: *ระหว่าง 29 ต.ค. ถึง 5 พ.ย.*; ranges as a label: the house arrow
  (*29 ต.ค. → 5 พ.ย.*).
- A year in prose takes *ปี* before it: *ปี 2016*, *ตั้งแต่ปี 2016*, *ตั้งแต่ปี 2016 ถึง 2025*. As a label it stands
  alone (*2016 · 2025*). Never *พ.ศ.*, never *ค.ศ.* (a Thai reader meets Gregorian years on every phone and ticket;
  the prefix would suggest the product might also use the other).
- Relative times from `relativeFormat('th', …)` with `relativeParts`: *12 นาทีที่แล้ว*, *30 ชม. ที่แล้ว*, *3 วัน
  ที่แล้ว* (short style in rows).

### 5.5 Lists of names

`Intl.ListFormat` in Thai prints *A B และC*: no separator but a space, and *และ* closed up against the last item.
That is right for Thai words and wrong for this product's lists, whose items are Latin names with spaces inside them
(*WorldView Legion 4 Capella-14 และUmbra-08*). So a list of names is joined by hand in the catalog that needs it:
one item as it is; two: *A และ B*; more: *A, B และ C* (a comma and a space between items, *และ* with a space on each
side). Never `fmt('th').list`.

### 5.6 Closed sets are written out in full

Compass phrases, seasons, verdicts and lanes are tables in the catalog, each entry the whole phrase its frame needs.

---

## 6. Typography and formatting

### 6.1 Punctuation and spaces

- **No full stop.** One plain space ends a sentence and separates clauses. Because the space is the only stop, do
  not scatter extra spaces inside a clause: Thai words are written closed up (*ดาวเทียมทุกดวงที่โคจรผ่าน*).
- **Spaces that are written:** between sentences and clauses; before a number, and after its classifier or unit
  where a new phrase starts (a verb or *ที่ผ่านมา* that belongs to the count closes up: *256 ดวงเฝ้ามอง*, *7 วัน
  ที่ผ่านมา*);
  before and after Latin-script words and inserted names; before and after a parenthesis; after *:*; around *·* and
  *→* as the English has them.
- **No comma** between Thai clauses or after an opening time phrase. A comma only between Latin items of a list
  (§5.5), inside numbers, and between the facts of a spoken list (an accessible name that reads a row: *Sentinel-2C,
  เฝ้ามอง, …*), where a name that ends in a digit needs the break.
- **Question mark** on FAQ questions and the hooks, closed up to the last word (*…ไหม?*). No exclamation marks.
- Quotation marks: **“…”**; inside them **‘…’**. Never ASCII quotes, never «» or 「」.
- Ellipsis: … (one character), closed up. Colon: closed up to the word before, a space after.
- *ๆ* (repeat mark): avoided in display copy; where prose needs it, closed up to its word with a space after.
- A middle dot *·* between label parts as the English writes it; the house arrow → for spans.

### 6.2 Numbers

Through `fmt('th')`: Western digits, decimal point, comma groups (*12,345.6*). Never Thai digits.

### 6.3 Percent, degree, units, coordinates

*25%*, *5.3°* (no space), *786 km*, *10 m*, *7.46 km/s* (a no-break space before a unit). Units are the international
symbols, lowercase. Coordinates as code writes them (*N S E W*).

### 6.4 Dates and times

From Intl's `th-u-ca-gregory` through `api/_lib/i18n/dates.ts`, never a hand-made month table, always with explicit
fields:

| Form | Example |
|:--|:--|
| day in a row (`weekday: 'short', day, month: 'short'`) | *อาทิตย์ 1 พ.ย.* |
| day and month | *1 พ.ย.* |
| long | *วันอาทิตย์ที่ 1 พฤศจิกายน* |
| with year | *1 พ.ย. 2026* · *อาทิตย์ 1 พ.ย. 2026* · *1 พฤศจิกายน 2026* |
| range | *29 ต.ค. → 5 พ.ย.*; the landing's kicker from `formatRange`, its en dash replaced by the house arrow: *1 → 8 พ.ย. 2026 UTC*, *29 ต.ค. → 5 พ.ย. 2026 UTC*, *29 ธ.ค. 2026 → 5 ม.ค. 2027 UTC* |
| clock | 24-hour, as code writes it: *16:14*, *16:14:21* |

Intl's short weekdays are the day names without *วัน* (*อาทิตย์ จันทร์ อังคาร พุธ พฤหัส ศุกร์ เสาร์*); its short
months are the standard abbreviations with their full stops (*ม.ค. … ธ.ค.*). Those full stops are the only ones on a
Thai screen, and they are Intl's. `dateStyle: 'long'` is never used (it prints *ค.ศ. 2026*).

### 6.5 No capitals

Thai has no case. Labels are stored exactly as shown; CSS `text-transform` still uppercases the Latin inside them
(*utc* must be stored *UTC* anyway; a unit stays lowercase through `[data-unit]` / `withUnits`). Where a renderer has
no CSS, `toLocaleUpperCase(LOCALE_INFO.th.intl)` is harmless on Thai. Never write a Thai label in "wide-spaced"
letters to imitate tracking.

### 6.6 Line breaking and the no-break space

Browsers break Thai between words by dictionary, so a line can end almost anywhere a word ends. What must stay
together is tied with a no-break space, written as the six-character escape `\u00a0` in the source (never the literal
character: editors and tools in this repository have replaced one with the other, and a literal one cannot be seen
in review):

- a number and its classifier or unit (*256\u00a0ดวง*, *786\u00a0km*, *7\u00a0วัน*);
- in display headlines and card parts, the noun and its number too (*ดาวเทียม\u00a0256\u00a0ดวง*);
- a clock and its zone where the catalog writes both.

Never tie a place's words, never tie whole clauses, never insert U+200B or U+2060. A word the dictionary may not know
(a rare transliteration) is avoided in narrow labels. The share card's headline is set by phrase (§3.5); elsewhere on
the card a line breaks only at spaces.

### 6.7 Abbreviations

Allowed: Intl's month and unit forms (*พ.ย., ชม.*), *สหรัฐฯ* in a tight sublabel, *IR*, *UTC*, unit symbols. Not
allowed: *กม., ม., น., ฯลฯ, จ.* / *อ.* for province and district in copy, invented clippings.

---

## 7. Length discipline

Thai is about as wide as English and taller: marks stack above and below the line (*ที่, ผู้, ปี้, กรุ๊*). Width is
counted in spacing characters (consonants and the vowels that take a cell); a 12-character English chip holds about
12 of them. Where a comment in the English file says "chip", "mono caps", "one line" or gives a length, the Thai must
fit: choose a shorter word, drop *ของคุณ* or *การ* where the label does not need it, never invent an abbreviation.

| Slot | Limit | Thai |
|:--|:--|:--|
| Lane words | about 8 cells | ภาพ · น่าจะมอง · อาจมอง · บนฟ้า |
| Verdict titles | four side by side on a phone | เฝ้ามอง · น่าจะเฝ้ามอง · อาจหันมามอง · ผ่านบนฟ้า |
| Header button | about the English | ยกเลิก · ค้นหาใหม่ · ปิด |
| Plan corners | 15 and 20 characters on one row | ทิศเหนืออยู่บน · หันได้ ±30° · แนวกวาด 290 km · แนวโคจรบนพื้นโลก |
| Phone search line | very short | ตำแหน่งฉัน · ใกล้ฉัน · ยกเลิก |
| Frame notes in a 64 px square | two short lines | กำลังค้นหา… · ไม่มีภาพสาธารณะ · คุณภาพต่ำ · ตอนนี้ไม่มี |
| Card readout labels | about 12 cells | ความสูง · มุมเงย · ความเร็ว · มุมเอียง · พิกเซล · พิกเซลโมเสก · ใกล้ที่สุด |
| Card headline parts | one line each, about 10 cells | §3.5 |
| Card footer invite | beside WWW.WATCHED.EARTH | ดูว่าอะไรเฝ้ามองคุณ |

---

## 8. Sensitive content

### 8.1 Surveillance and privacy

The product says what is known and no more. *เฝ้ามอง* is the brand's verb; do not escalate it (*จับตามอง, สอดแนม,
สอดส่อง, ติดตามตัว*) and do not soften it (*แวะผ่านมา, มองเห็นไกล ๆ*). "Could have" stays a possibility (*อาจ*), and
what we cannot know is said plainly: *เราไม่อาจรู้ได้* No sentence implies a person was seen: satellites at these
resolutions see places, clouds and streets, not people; About says so and the Thai must say exactly as much. *มอง*
(look) is never swapped for *เห็น* (see) where English only says the camera pointed.

### 8.2 War zones in the time-lapse (Gaza Strip, West Bank, Ukraine, Lebanon)

Neutral geographic names, as Thai news agencies write them: *ฉนวนกาซา, เวสต์แบงก์, ยูเครน, เลบานอน*. The copy says
what the pictures show (*ทุกปีในฤดูเดียวกัน*) and never characterises the war, a side or a cause: no *สงคราม…ของ*,
no *ผู้รุกราน*, no *ผู้ก่อการร้าย*, no *ดินแดนที่ถูกยึดครอง*.

### 8.3 Country names and disputed places

Countries come from the browser (`Intl.DisplayNames`) or the place-name table (§8.6): copy never types a
country after a disputed place. Where copy must name one: *ไครเมีย* with no country after it; Israel's "Judea and
Samaria Area" is *เวสต์แบงก์*, no country after it; *อ่าวเปอร์เซีย*, *ทะเลญี่ปุ่น*, *ทะเลจีนใต้* (the Thai names);
*ไต้หวัน*, *ฮ่องกง*, *มาเก๊า* by their own names; *เมียนมา* (the form Thai officially uses since 2022; *พม่า* is
search-only); *เยรูซาเลม* with no country typed by copy (a where line under it is the data's, as in every language).

### 8.4 Thailand's own sensitivities

- **Borders with neighbours.** *ปราสาทพระวิหาร* (Preah Vihear), the temples on the Cambodian border (*ปราสาทตาเมือนธม,
  ปราสาทตาควาย*) and any border ground are named by their Thai name with no sentence saying whose they are; the where
  line is whatever the data gives, never edited by copy. The same for the maritime zones in the Gulf of Thailand.
  (None of the three temples is in the offline list today, so the place-name table has no row for them: they show as
  a geocoder names them. A row added later takes the Thai name, and the country stays the data's.)
- **The monarchy and state institutions.** Royal places keep their official names in full (*พระบรมมหาราชวัง*); no
  joke, wordplay or "watched" pun is ever built on one, and no curated example or default place is a palace, a royal
  residence or a military site in Thailand.
- **The far south** (*ปัตตานี, ยะลา, นราธิวาส*) is named like any province; no copy singles it out.

### 8.5 Place labels are data

A label from a geocoder is shown as it comes and never corrected, translated or given a class noun by copy.

### 8.6 The place-name table (`src/i18n/th/exonyms.gen.ts`)

On a Thai page a place the data names in English is shown by its Thai name where the generated table has one, and a
search typed in Thai finds it (docs/I18N.md, Place names; the rules and hand fixes are `RULES.th`, `OVERRIDES.th` and
`ALIASES.th` in `scripts/exonyms.ts`). The table follows these rules, and a name is fixed there, never in copy:

1. **Which spelling.** A capital as the Royal Society of Thailand's list of countries, territories and capitals
   spells it; any other place as th.wikipedia titles its article. Where that title is a respelling Thai news does not
   use, the familiar spelling shows and the title only finds the place: *เคียฟ* (search: *กือยิว*), *คาร์คิฟ*,
   *โอเดสซา*, *ฮัมบูร์ก*, *ไลป์ซิก*, *อิสฟาฮาน*, *อัลมาตี*.
2. **A town has no class noun** (*นิวยอร์ก*, not *นครนิวยอร์ก*; *หาดใหญ่*, not *เทศบาลนครหาดใหญ่*), except where it
   is part of the name (*กรุงเทพมหานคร*, *นครโฮจิมินห์*, *นครวาติกัน*).
3. **A Thai province** is bare in a where line (*หาดใหญ่ · สงขลา, ไทย*) and *จังหวัด…* as a label of its own. Bangkok
   is *กรุงเทพมหานคร* as city and as region; *กรุงเทพฯ*, *กรุงเทพ* and *บางกอก* find it.
4. **A region abroad always has its class noun**, one pattern a country: *รัฐ* (the US, Malaysia, Myanmar's states),
   *จังหวัด* (Japan, Cambodia; *กรุงโตเกียว*), *มณฑล / เขตปกครองตนเอง / นคร* (China), *แขวง* (Laos), *ภาค*
   (Myanmar's regions); the United Kingdom's four nations bare.
5. **Japanese, Chinese and Korean names** in the Royal Society's transliteration (*โยโกฮามะ, โอซากะ, กว่างโจว,
   ปูซาน*); the popular spellings find them (*โอซาก้า, กวางเจา*).
6. **Never an old name as a label** (*ย่างกุ้ง, มุมไบ*); the old ones only find the place (*ร่างกุ้ง, บอมเบย์,
   ไซ่ง่อน, ไทรบุรี*).
7. **Neutral names**, as §8.2 and §8.3: *ฉนวนกาซา*, *เวสต์แบงก์*, *ไครเมีย* under each of the data's names for its
   region, *อ่าวเปอร์เซีย* under either of the data's names, *ทะเลญี่ปุ่น*, *ทะเลจีนใต้*, *เยรูซาเลม*. The country in
   a where line is always the data's, never the table's choice. The neighbours' towns and regions that Thai knows by
   Thai names take today's common ones (*เสียมราฐ, พระตะบอง, เกาะกง, จังหวัดพระวิหาร; ทวาย, มะริด, ท่าขี้เหล็ก,
   เมียวดี; รัฐเกอดะฮ์*), with today's country; a name that is only historic finds its place and is never shown
   (*ไทรบุรี* for Kedah, *เชียงแตง* for Stung Treng, *อาระกัน* for Rakhine).
8. **Typed as Thai types.** A search folds tone marks, *์* and *็*, drops zero-width characters, reads sara am typed
   as two signs, and finds a name without its leading class noun (*แคลิฟอร์เนีย* finds *รัฐแคลิฟอร์เนีย*, *สมุย*
   *เกาะสมุย*). Countries are also found by *อเมริกา, ยูเค, พม่า, เกาหลี* (South Korea), *เขมร, ฮอลแลนด์, ทูร์เคีย,
   ยูเออี*.

**What review the table had.** It was read whole, in seven parts, by reviewers checking each name against
th.wikipedia's article titles (through Wikidata) and the Royal Society's spellings, then once more as generated. No
Thai speaker has read it.

---

## 9. Pitfalls specific to Thai, and the reviewer's checklist

### 9.1 False friends and traps

| Trap | Why | Write |
|:--|:--|:--|
| *เหนือ / ใต้* | over / north; under / south (rule 3). | *เหนือ* + noun; *ทิศเหนือ, ทิศใต้* |
| Number before the noun (*256 ดาวเทียม*) | English order. | *ดาวเทียม 256 ดวง* |
| Wrong classifier (*ภาพ 3 ใบ, ดาวเทียม 3 ตัว, ดาวเทียม 3 อัน*) | *ใบ* is a printed photo, *ตัว* an animal or device, *อัน* a small object. | *ภาพ, ดวง* |
| *ดู* for "watched" | "to view" (television): the reader views; a satellite does not. *ดู* is right for the reader's own action (*ดูดาวเทียมทุกดวง*). | *เฝ้ามอง* |
| *เห็น* for "pointed / looked" | "saw" claims a result. | *มอง, หันมามอง* |
| *ผ่าน* | "pass" and "via / through" (*ผ่านลิงก์*). Beside a satellite always *โคจรผ่าน* or *ผ่านบนฟ้า*. | |
| *ดวง* | Classifier of satellites and also of the sun, moon, stars and lamps. *ดวงอาทิตย์* in the same sentence as *256 ดวง* needs care. | |
| *อาทิตย์* | Week, Sunday, sun. | *สัปดาห์* for week, *ดวงอาทิตย์* for the sun |
| *จุด* | "spot" and "dot / point (decimal)". *จุดของคุณ* is clear; avoid *จุด* next to a decimal number. | |
| *ชัด* vs *ไร้เมฆ* | *ชัด* is "sharp, clear to see"; for no cloud write *ไร้เมฆ*. | |
| *ส่วนตัว* for "private camera" | "personal". | *ไม่เปิดเผย* |
| *มัน* | §1.3. | |
| *ได้* + verb as past, *ทำการ*, *มีการ* | §2.3. | the verb |
| Full stop at the end, comma after a time phrase | Not Thai. | a space |
| A space inside a compound to "help" wrapping | It reads as a clause break. | closed up; `\u00a0` only where §6.6 says |
| *ปี ค.ศ. / พ.ศ.*, Thai digits, *น.* | §0. | |

### 9.2 Reviewer's checklist (run it on every string)

1. Every count is noun, number, classifier with the right classifier; the number tied by `\u00a0`; zero its own
   sentence.
2. No full stop, no comma between clauses, no exclamation mark; sentences split by one space.
3. *คุณ* / *เรา* / *ฉัน* as §1; no particles, no *กรุณา*, no *ขออภัย*, no *ท่าน*, no *มัน* in statements.
4. *เฝ้ามอง* for "watched" and nothing else; *มอง* vs *เห็น* as English distinguishes them; every "could" still *อาจ*.
5. *เหนือ* and *ใต้* unambiguous; every direction carries *ทิศ*.
6. A plain space on each side of every slot; no class noun before a slot; a Thai word (not a number) after a
   satellite's name.
7. The glossary's word for each term, the same on every screen (*ภาพ, ภาพถ่าย, การโคจรผ่าน, แนวกวาดภาพ, ผู้ดำเนินการ,
   คลังภาพ, เผยแพร่, ค้างฟ้า*).
8. Numbers through `fmt('th')`; dates through `dates.ts` with explicit fields; no bare `'th'` tag, no Thai digits,
   no *พ.ศ. / ค.ศ.*; a year in prose after *ปี*.
9. Units are international symbols; no *กม.*; no space before % and °.
10. Lists joined by hand (§5.5), not `fmt('th').list`.
11. Real characters (“ ” ‘ ’ … → ·); no literal U+00A0 in the source (only the escape); no U+200B.
12. Rich messages keep the English's kinds of parts: one accent where English has one, an optional strong part that
    reads with and without.
13. Card headline: each part a line-sized phrase, the place last; other card lines fit or break at a space.
14. Every length limit in a comment checked, in cells, against the longest plausible value.
15. Brand, satellite, sensor and agency names, UTC, credits and coordinates untouched; nothing left in English that
    should be Thai.
16. Nothing claims more than the English: no person is seen, no intent is implied.
17. Read it aloud. If it sounds like a bank, a ministry, a chat sticker or a translation, rewrite it.

### 9.3 Test values

Places: *Waterloo*, *กรุงเทพมหานคร*, *หอไอเฟล*, *ฉนวนกาซา*, *Pacific Ocean*, *Llanfairpwllgwyngyll*, *東京*, *Area
51*, *Washington, D.C.* Satellites: *Sentinel-2C*, *ISS*, *Aqua*, *NOAA-20*, *Landsat 9*, *MTG-I2*, *FY-3D*,
*WorldView Legion 4*, *ICEYE-X2*, *USA 245*, *NORAD 60989*, undefined. Counts: 0, 1, 2, 5, 21, 1,715, 12,345.

---

## Decisions log

- 2026-12-01. Thai replaces Persian (owner). *คุณ*, no particles; *เฝ้ามอง*; noun-number-classifier with an escaped
  no-break space; no full stop; Western digits and Gregorian years (`th-u-ca-gregory`); international unit symbols and
  compass letters in readouts, *ทิศ…* in prose; hand-joined lists; the card headline by phrase with the place last;
  *ภาพ* for image, *การโคจรผ่าน / ครั้ง* for pass, *ค้างฟ้า* for geostationary, *ไทม์แลปส์* for the time-lapse.
- 2026-12-01. The place-name table's rules (§8.6): Royal Society capitals, th.wikipedia titles otherwise, the familiar
  spelling over a respelling news does not use, class nouns for regions abroad and none for towns.

## Open questions for a Thai reader

No Thai speaker has read this copy on a screen. Confirm these first:

1. **The product verb *เฝ้ามอง*** against *จับตามอง* and *เฝ้าดู*: is it uncanny enough for the hero without reading
   as affection (*เฝ้ามองเธอ*)?
2. **The hero** *มีบางสิ่ง / เฝ้ามองคุณ / สัปดาห์นี้*: *บางสิ่ง* or *บางอย่าง*; with or without *ใน* before
   *สัปดาห์นี้*; whether the three-line break is natural.
3. **Verdict titles and lanes**, above all *ผ่านบนฟ้า* / *บนฟ้า* for "Passed overhead" and the clipped lane words
   *น่าจะมอง* / *อาจมอง*.
4. **Units as international symbols** (*786 km*, not *786 กม.*) and compass letters (*SSW*) in readouts.
5. ***ผู้ดำเนินการ*** for a satellite's operator (against *ผู้ให้บริการ*, *ผู้ควบคุมดาวเทียม*), and ***กล้องแบบตายตัว***
   / ***กล้องที่หันได้*** for fixed and steerable cameras.
6. ***แนวกวาดภาพ*** for swath, ***แนวโคจรบนพื้นโลก*** for ground track, ***ไร้เมฆ*** for a clear look.
7. **No particles and no *กรุณา*** in fault notices: plain, or curt?
8. **Spaces around every inserted name**, including Thai names after a Thai verb (*เฝ้ามอง กรุงเทพมหานคร*).
9. **Gregorian years without *ค.ศ.*** in the time-lapse and About prose (*ตั้งแต่ปี 2016*).
10. **Line breaks on real phones**: where the browser's dictionary breaks the longer sentences, and whether any tied
    run (*ดาวเทียม 12,345 ดวงเฝ้ามอง*) is too wide for a 360 px line.
11. **Curated place names** (§4.4): each against current Thai usage, and the ones left in Latin letters; above all
    *เสียมราฐ* for Siem Reap (the standard Thai form, and a historical name for a Cambodian province: §8.4),
    *หลุมอุกกาบาตแบร์ริงเจอร์*, *นอร์ทมาเลอะทอลล์*, *เขื่อนอิไตปู*, *ตุรกี* against *ทูร์เคีย*.
12. **§8.4**: whether anything in the copy or the examples touches a Thai sensitivity this guide did not foresee.
13. **The place-name table** (§8.6): the names its reviewers doubted (*ดาร์-เอส-ซาลาม* with hyphens, *กำปอด* against
    *กำปอต*, *ภาคมะเกว*, *มณฑลไหหลำ*, *กริชตูเรเดงโตร์* for Christ the Redeemer, *ทบิลิซี*), the neighbours' names in
    rule 7, and *เคียฟ* shown where th.wikipedia now titles the city *กือยิว*.
