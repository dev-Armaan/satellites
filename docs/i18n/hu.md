# Watched: Hungarian (hu) localisation style guide

Status: final. Every Hungarian string the product shows follows this guide: the landing, the results panel, the pass
view, the gallery and photo viewer, the time-lapse, the HUD and globe, the share sheet, share cards, share posts, the
share page, fault notices, the boot screen and the About page. Where this guide says nothing, follow `docs/DESIGN.md` §7
first and the English catalog (`src/i18n/en/*.ts`, `api/_lib/i18n/card/en.ts`) and its comments second. Where this guide
and DESIGN disagree on anything that is not language, DESIGN wins. The decisions below are rules, not suggestions.

Hungarian took Hindi's place among the 20 languages on 2026-11-29 (owner).

**The voice in one line:** *Nyugodt, pontos, rövid. Neked szól.* Calm, exact, short, and spoken to one person.

**The three Hungarian rules that shape everything else:**

1. **No suffix is ever attached to a runtime name.** Place and satellite names arrive from code, and Hungarian case
   endings follow vowel harmony, the name's pronunciation and its spelling (*Párizst, Waterloot, Bordeaux-t, Tokiót;
   Budapesten, Párizsban, Pécsett*). Code cannot know how a name is read, so every frame keeps the name bare. Hungarian
   has the tool for this built in: **postpositions**, which stand after a bare noun and never harmonise (*fölött, fölé,
   közelében, környékén, között, körül, óta, felé, szerint, miatt*). Section 5 lists the frames.
2. **A suffix is allowed only where the word it lands on is ours.** A unit is a fixed word however the number before it
   reads, so *km-re, km-rel, m-es, °-kal, %-os, percenként* are safe; so are the two endings that never harmonise:
   *-kor* after a clock (*16:14-kor, UTC-kor, EST-kor*) and *-ig* after a day's numeral (*nov. 1-ig*). A bare number, a date or a year never takes one (*5-ös, 1-jén, 2016-ban* depend on
   how the number is read): the frame puts a fixed noun after it (*7 napban, 31 áthaladás*) or a postposition (*2016
   óta, okt. 29. és nov. 5. között*).
3. **The article before a satellite's name is computed, not guessed.** Hungarian says *a Sentinel-2C* but *az ISS*, and
   a sentence without the article reads as a telegram. The choice depends only on the first sound, so one small pure
   function makes it (`az()` in `api/_lib/i18n/card/huNames.ts`, §5.2). A place never takes an article from code (§5.1).

**Notation.** `[PLACE]` a gazetteer place name (serif in headlines), `[SAT]` a satellite name, `[NUM]` a number set in
mono, `[TIME]` a 24-hour clock with its zone as code writes it (`16:14:21 UTC`, `10:52 EST`), `[DATE]` a date written by
the `time` namespace or `formatDate`, `[YEAR]` a year passed as a number, `[DIR]` an 8-point compass id. `*…*` marks the
serif accent, `**…**` the bold (strong) run.

---

## 0. Decisions at a glance, and what they cost

| Question | Decision |
|:--|:--|
| Address | **te** (tegezés) on every surface, lowercase. Never *Ön*, never *maga*, never the plural *ti*. "We" only through the verb ending (*számoljuk, nem tudhatjuk, tárolunk*); the pronoun *mi* only for contrast. |
| Second person in body copy | Kept, as in English, through the possessive suffix, never the pronoun: *a pontod, a horizontod, az eged, a felhőidet, nem az utcáidat*. |
| Product verb | *figyel*. Intransitive with a postposition where the place is named (*[PLACE] fölött 256 műhold figyelt*), transitive with *téged* in the hero, definite (*figyelte*) where the object is understood. Never *megfigyel* as a verb for what a satellite did (the secret-police word), never *fényképez, kémkedik, lefotóz*. |
| Hero | `Valami` / `figyelt *téged*` / `a héten.` |
| Results headline | `*[PLACE]* fölött az elmúlt [N] napban **[N] műhold figyelt**.` |
| Images line | `**Legalább** [K] felvételt tettek közzé.` |
| Verdict titles | *Figyelte / Valószínűleg figyelte / Ide nézhetett / Elhaladt fölötte* |
| Lane labels | *FELVÉTEL / VALÓSZÍNŰ / NÉZHETETT / FÖLÖTTE* |
| Verdict verbs (row labels) | *figyelte / végigpásztázta / látótávolságon belül haladt el / elhaladt fölötte* |
| Pass | *áthaladás*; *31 áthaladás*; heading *ÁTHALADÁSOK* |
| Image / photo | *felvétel* by default (counts, gallery, viewer, cards, radar, mosaics). *fotó* only for Sentinel-2 / Landsat optical pictures. *kép* in compounds and where a label has no room (*képpont, képarchívum*). |
| "Closest look" / "clear look" / "clouded over" | *Legközelebbről* / *felhőtlen felvétel* (chips: *Utolsó felhőtlen kép*) / *Beborult* |
| Time-lapse | *Évről évre* (the feature's name); under it, *Ez a hely az évek során* |
| A clock inside a sentence | `[TIME]-kor`, the suffix inside the number part's unit: `num('16:14:21', 'UTC-kor')`. "About": `[TIME] körül`. |
| Numbers | Decimal comma; a no-break space groups thousands from five digits up, four digits stay closed (Intl's `hu`): *1715 · 12 345 · 7,46 km/s · 25% · 5,3°* |
| Coordinates | International, as code writes them: *47.4979°N 19.0402°E*. Never retyped, never *é. sz. / k. h.* |
| Compass | Prose: full Hungarian words (*dél felé, a pontodtól 61 km-re nyugatra*). Readouts: Hungarian abbreviations (*É … DDNy … ÉÉNy*), stored with *Ny*'s lowercase *y*. |
| Dates | Intl's `hu` forms: *nov. 1., V · november 1., vasárnap · 2026. nov. 1., V*; ranges with the house arrow: *okt. 29. → nov. 5.* |
| Plurals | CLDR `one`, `other`. A noun after a numeral is always singular and so is its verb (*1 műhold, 256 műhold figyelt*); the two forms are identical unless English says "one/once" as a word. |
| Buttons | Standard commands are action nouns, the Hungarian software convention (*Megosztás, Letöltés, Másolás, Bezárás, Mégse*). An invitation that speaks to the reader is a te imperative (*Lepj meg, Nézd meg, mi figyelt téged*). |
| Caps | CSS uppercases mono labels under `lang="hu"` (*á → Á, ő → Ő*); the catalog stores sentence case. Hungarian capitalises only the first word of a title and no month, weekday or language name. |
| Seasons (war zones, glaciers) | *minden évben télen / tavasszal / nyáron / ősszel* |

### What these decisions cost: nothing at runtime

The owner's constraint: it must not cost more money and must stay very fast for the visitor.

- **No Hungarian morphology at runtime.** The frames in §5 make a suffix engine unnecessary. Do not add a vowel-harmony
  library or a pronunciation table: they would add bundle weight and still be wrong for *Bordeaux* or *2017*. The one
  computed word is the article before a satellite's name, a few lines of pure string code with no data (§5.2).
- **No new requests.** Hungarian copy asks nothing of any archive or service. Numbers, plurals, lists and dates come
  from the browser's built-in `Intl` through `api/_lib/i18n` (`fmt('hu')`, `formatDate`, `relativeParts`). The catalog
  is one static chunk that only Hungarian visitors load.
- **Fonts: two latin-ext files preloaded for `hu`, no new bytes.** *á é í ó ö ú ü* are in the `latin` files everyone
  loads; *ő ű Ő Ű* (the double acute) are in the brand faces' `latin-ext` subsets, which Polish and Turkish pages
  already use. Almost every Hungarian screen has an *ő* or an *ű* (*műhold, idővonal, felhő, legközelebbről*), so the
  boot script preloads the sans and mono latin-ext files for `hu` as it does for `pl` and `tr` (`SCRIPT_FONTS` in
  `vite.config.ts`). The serif italic latin-ext stays lazy: *téged* needs none.
- **Share cards need no font fetch.** The card renderer's bundled TTFs include latin-ext.
- **No hyphenation dictionaries.** Lines break at spaces; `hyphens: auto` stays off (§6.7).

---

## 1. Register and address

### 1.1 The decision: te, everywhere the product addresses the reader

| Surface | Register | Sentence shape | Example (en → hu) |
|:--|:--|:--|:--|
| Display headlines (hero, results headline, card headline, About title, time-lapse heads) | **te** where the reader is addressed; otherwise third person | Declarative, full stop. Only the hero and its echoes address the reader. | Something watched you this week. → *Valami figyelt téged a héten.* |
| Sentences and prose (second line, pass paragraphs, "why" lines, footnotes, definitions, post text, tooltips) | **te** through possessives where English says "your"; "we" through the verb ending | Past tense for what happened, present for what is. Short. | Cloud over your spot. → *Felhő a pontod fölött.* |
| Standard command buttons | No address | An action noun in *-ás/-és*, or the fixed software word. No object unless the icon does not show it. | Share → *Megosztás* · Copy link → *Link másolása* · Cancel → *Mégse* · Close → *Bezárás* |
| Invitations (CTAs that speak to the reader) | **te** imperative | Verb first. | Surprise me → *Lepj meg* · Check your place → *Nézd meg a saját helyed* |
| Readout labels (a quantity's name over a value) | No address, no verb | A noun or noun phrase of one to three words. | ALTITUDE → *MAGASSÁG* · CLOUD AT SPOT → *FELHŐ A PONTON* |
| Status lines | A verbal noun with … while it runs; a participle or past form when done | | Creating link… → *Link készítése…* · Copied → *Másolva* |
| Placeholders and hints | A noun phrase or te imperative | No full stop. | Search a place → *Keress egy helyet* |
| Error and fault notices | **te** | What happened, then the one action. No apology, no *kérjük*, no *sajnos*. | Your position isn’t available right now. Search for a place instead. → *A helyzeted most nem érhető el. Keress inkább egy helyet.* |
| About page | **te**, a little more conversational | FAQ questions end with *?*; answers short and plain. | Can it see me? / No. → *Lát engem? / Nem.* |
| Share post (published under the sharer's name) | Third person, except the hook, which speaks to the sharer's followers | | *Valami téged is figyelt a héten.* |
| Accessibility text (aria-label, alt, title) | Same as the visible surface | The visible words, plus only what layout tells a sighted reader. | Share this pass → *Az áthaladás megosztása* |

### 1.2 Why te

- **The hero only works in te.** *Valami figyelt téged a héten.* is one person being told something unsettling.
  *Valami figyelte Önt a héten.* is a letter from the tax office.
- **It is what Hungarian products that speak like a person do** (maps, music, messaging, phones' own systems). *Ön* is
  banks, utilities and the state: the voice DESIGN rejects.
- **Shorter, and one voice.** A reader notices a te/Ön switch at once; the hero fixes the register for everything.
- **Lowercase.** *te, téged, neked* are never capitalised mid-sentence (the capital is letter-writing courtesy).

**Rejected:** *Ön* throughout (the hero loses its chill; every verb and possessive grows); the impersonal infinitive
(*Megosztani*: not Hungarian UI); te imperatives on every standard button (*Oszd meg, Töltsd le, Zárd be*: chatty where
the convention is a noun, and longer); the "general subject" *az ember*.

### 1.3 Buttons

- Standard commands: *Megosztás, Letöltés, Másolás, Bezárás, Mégse, Lejátszás, Szünet, Visszajátszás, Újra, Keresés*.
  With an object, the object takes the possessive and comes first: *Link másolása, Kép letöltése, Áthaladás
  megosztása*.
- "Cancel" is always *Mégse* (never *Megszakítás*, which is "interrupt", nor *Törlés*, which is "delete").
- "Try again" is *Újra* on a button, *Próbáld újra* in a sentence.
- A button whose English is an invitation or names the reader (*Surprise me, Use my location, Check your place, See
  the clearest look*) is a te imperative or a noun phrase with a possessive: *Lepj meg, Saját helyzetem, Nézd meg a
  saját helyed, Mutasd a legtisztábbat*.

### 1.4 "You", "your", "we"

| English | Hungarian | Never |
|:--|:--|:--|
| you (the hero, the hooks, the CTA) | *téged* (*Valami figyelt téged a héten*, *téged is*, *Téged mi figyelt a héten?*) | *Önt, magát, titeket, a felhasználót* |
| your spot | *a pontod* (*Felhő a pontod fölött*, *a pontodtól 61 km-re nyugatra*): the possessive suffix sits on our own noun | *a te pontod* (the pronoun is redundant), *a tartózkodási helyed* (the searched place need not be where the reader stands) |
| the place (English "it", "here", when the name is not repeated) | *ez a hely, ezt a helyet, itt, ide, fölötte* | a pronoun that could be the satellite |
| your horizon / your sky / your clouds, not your streets | *a horizontod fölött*, *az eged*, *a felhőidet látta, nem az utcáidat* | |
| where you are (the reader really is there: darkStation) | *nálad* (*Nálad sötét volt.*) | |
| your position, your browser, your connection | possessive suffix: *a helyzeted, a böngésződ, a kapcsolatod* | *az Ön böngészője* |
| your place (a share recipient's own search) | *a saját helyed* | |
| we | the verb ending: *számoljuk, tároljuk, nem tudhatjuk*; *mi* only to contrast (*Ezeket a felvételeket nem mi készítettük.*) | *csapatunk, cégünk* |
| the satellites we track | *az általunk követett műholdak* (*követ*, never *figyel*: *figyel* is reserved for satellites watching places) | |

Hungarian drops subject pronouns. A sentence that starts with *Te…*, *Ő…* or *Az…* (for "it") is almost always a calque.

---

## 2. Voice

### 2.1 What "declarative, specific, quietly uncanny, second person" sounds like in Hungarian

- **Declarative.** Plain past and present indicative. Hedge only where English hedges, with one device: the potential
  suffix *-hat/-het* (*nézhetett, figyelhette, lemaradhat*) or one adverb (*valószínűleg*), never both, never *talán …
  esetleg*.
- **Specific.** A number and its noun beat any adjective: *256 műhold*, not *rengeteg műhold*.
- **Quietly uncanny.** The watcher stays unnamed: *valami*, never *valaki* (a person, a spy). No exclamation marks, no
  rhetorical questions outside the hooks and the share page, no intensifiers. The chill comes from a plain statement
  of an odd fact: *a felhőidet látta, nem az utcáidat.* Hungarian readers will hear Orwell's *a Nagy Testvér figyel*
  behind *figyel*; the copy never says it and never winks at it.
- **Second person, quietly.** The hero's *téged* is the event. Body copy keeps English's "your" as a suffix.
- **Word order carries the emphasis.** The slot right before the verb is the focus: *256 műhold figyelt* (that many),
  *téged is figyelt* (you too). Put the fact there; do not bold it into place with *bizony, ám, is* fillers.

### 2.2 Rhythm

- Sentences of 6–16 words. One idea per sentence; split where English chains with commas. A semicolon only between
  two short clauses that share a subject.
- Verbs over noun chains: *végigpásztázta*, not *pásztázást végzett*; *közzétették*, not *közzétételre került*.
- The impersonal third person plural is Hungarian's passive: *27 felvételt tettek közzé, a felvételt
  még nem tették közzé*. Never *-va/-ve van/lett* passives (*közzé lett téve*), never *kerül* + noun (*közzétételre került*).
- Verbal prefixes say what aspect English leaves out: *elhaladt* (passed by), *áthaladt* (passed across), *végig-
  pásztázta* (swept all of it). Pick the prefix on purpose and keep it per term (§4).

### 2.3 Avoid

| Avoid | Why | Instead |
|:--|:--|:--|
| *kerül* + noun, *történik* + noun (*megosztásra kerül, letöltés történik*) | Officialese. | A verb. |
| *-va/-ve lett, lett …-va* | Calqued passive. | Third person plural, or an active verb with the satellite as subject. |
| *rendelkezik* for "has" | Calque of "possesses". | *a felbontása 10 m*, *képpontonként 10 m* |
| *egy* for every "a/an" | Calque; Hungarian leaves most indefinites bare. | *Radarnak nem kell fény.* |
| *amely* chains, *illetve, valamint, továbbá* | Paperwork. | Two sentences; *és, vagy*. |
| *Kérjük, Sajnáljuk, Sajnos, Hoppá* | Service voice. | The fact and the action. |
| *Fedezd fel!, Próbáld ki most, Elképesztő, Hihetetlen* | Marketing. | Nothing. |
| *Valami hiba történt* | It echoes the hero's *valami*. | *Hiba történt.* |
| *megfigyel, megfigyelés* for a satellite's act | Surveillance-state word; the product's verb is *figyel*. | *figyelt, figyelte* |
| *kémműhold, kémkedik* | A claim we cannot make. | *katonai műhold*, *nem nyilvános* |
| *valaki* for the watcher | A person. | *valami* |
| A suffix on the brand (*Watchedet, Watchedben*) | Unreadable, and a suffix on a foreign name. | *a Watched* as subject, or a classifier: *a Watched oldal, a Watched alkalmazás* |

### 2.4 Before and after

| English | Literal (wrong) | House Hungarian | What changed |
|:--|:--|:--|:--|
| In the last 7 days, 256 satellites watched Waterloo. | Az elmúlt 7 napban 256 műhold figyelte Waterloot. | *Waterloo* fölött az elmúlt 7 napban **256 műhold figyelt**. | The literal needs a computed accusative (*Waterloot, Párizst, Bordeaux-t*). The postposition leaves the name bare, and the place opens the sentence, where a bare name reads as a title. |
| It was looking straight down. | Az egyenesen lefelé nézett. | Egyenesen lefelé nézett. | No calqued subject pronoun. |
| Its operator doesn’t say whether it looked. | Az operátora nem mondja meg, hogy nézett-e vagy nem. | Az üzemeltetője nem árulja el, odanézett-e. | *üzemeltető*, not *operátor* (a person at a console); *-e* is "whether"; *elárul* is what one does with something kept back. |
| 27 images were made public. | 27 kép lett nyilvánossá téve. | 27 felvételt tettek közzé. | The impersonal plural, and the one verb for "make public". |
| Location access is blocked. Allow it in your browser settings, or search for a place. | A helyhozzáférés blokkolva lett. Kérjük, engedélyezze a böngésző beállításaiban, vagy keressen egy helyet. | A helyhozzáférés le van tiltva. Engedélyezd a böngésződ beállításaiban, vagy keress egy helyet. | No *kérjük*, no *Ön*, a state (*le van tiltva*) instead of a calqued event. |
| Photos land in the archives a few hours to a couple of days after they’re taken. | A fotók az archívumokban landolnak… | A fotók néhány óra vagy egy-két nap múlva kerülnek be az archívumokba. | *bekerül* is the plain verb here (a real motion, not the officialese *kerül* + noun). |

---

## 3. The key lines

### 3.1 Hero (poster: three lines, one accent)

```
Valami
figyelt *téged*
a héten.
```

- Catalog: `hero: [['Valami'], ['figyelt ', accent('téged')], ['a héten.']]`; the card's `hero` is the same.
- Accent: ***téged*** only, the serif italic, signal orange. Not *figyelt téged*, not the full stop.
- Sentence case: only *Valami* capitalised. One full stop. No comma.
- Tab title (`documentTitle`, `bootText.title`): *Watched · Valami figyelt téged a héten*. Share page title: *Valami
  figyelt téged a héten.*
- Loading screen: `loading` *A Watched betöltése*, `slow` *Lassú kapcsolat, a betöltés még tart* (no *ő*, no *ű*: the
  slow line shows before any web font is certain, and a latin-ext letter would come from a fallback face mid-line; so
  not *töltődik*).

**Why it wins.** English's own order, which is also neutral Hungarian: subject, verb, object, time. *Valami* opens, as
the unnamed thing should; *téged* sits where the accent falls in speech; *a héten* is how Hungarian says "this week"
(*ezen a héten* is the long form, for contrast with another week).

| Alternate (rejected) | Why it lost |
|:--|:--|
| A héten / valami / *téged* figyelt. | Focus before the verb turns it into "it was you, not someone else". The hook uses exactly that, with *is* (§3.5); the hero is a plain statement. |
| Valami / megfigyelt *téged* / a héten. | *megfigyel* is surveillance by an office, and the perfective says the watching is finished and filed. |
| Valaki / figyelt *téged* / a héten. | A person, a stalker. |
| Valami / szemmel tartott *téged* / a héten. | The Hungarian *1984* (*A Nagy Testvér szemmel tart*): a quotation, and a wink. |
| Valami / figyelte *Önt* / a héten. | §1.2. |

### 3.2 Sub line

**Final:** *Válassz egy helyet bárhol a Földön. Nézd meg az összes műholdat, amely az elmúlt 7 napban elhaladt
fölötte, és a róla készült valódi felvételeket.*

- One piece or three, with the number tied to its noun: `…az elmúlt 7\u00a0napban…`.
- The same sentence is `card.page.description`.
- *Válassz* covers every way in (typing, the chips, *Lepj meg*, a pin, the location button); *Írj be* would not.
  *felvételeket*, not *fotókat*: the pictures include mosaics and radar images. *valódi*: "actual".

### 3.3 Results headline and second line

**Headline, at least one satellite** (`results.headline.watched`):

| Case | Frame | Example |
|:--|:--|:--|
| Current window | `*[PLACE]* fölött az elmúlt [DAYS] napban **[NUM] műhold figyelt**.` | *Waterloo* fölött az elmúlt 7 napban **256 műhold figyelt**. |
| n = 1 | same | *Waterloo* fölött az elmúlt 7 napban **1 műhold figyelt**. |
| A one-day window | `*[PLACE]* fölött az elmúlt 24 órában **…**.` | |
| Old window (`from`, `to` from `time.dayMonth`) | `*[PLACE]* fölött [FROM] és [TO] között **[NUM] műhold figyelt**.` | *Waterloo* fölött okt. 29. és nov. 5. között **12 műhold figyelt**. |

Parts: `[accent(place), ' fölött az elmúlt ', '7', '\u00a0napban ', strong(num('256'), '\u00a0műhold figyelt'), '.']`.

- **Accent:** the place only (not *fölött*). **Strong:** the count and the verb, the full stop outside it.
- **Order:** the place leads. A bare name at the head of a sentence reads as a title, so a place that Hungarian would
  give an article in mid-sentence (*az Eiffel-torony, a Gázai övezet*) still reads right; after the verb it would not.
- *fölött*, not *felett*: both are standard; the product uses the *ö* forms throughout (*fölött, fölé, fölötte,
  fölötted*), the spoken and warmer set. Never mix.
- A date before *és* / *között* already ends in a full stop (*nov. 5.*): nothing is added or removed.
- No article logic: the label is used exactly as given.

**Headline, none** (`results.headline.none`), no strong part, the place still the accent:

- current: `*[PLACE]* fölött a héten egyetlen általunk követett műhold sem figyelt.`
- past: `*[PLACE]* fölött azon a héten egyetlen általunk követett műhold sem figyelt.`

*egyetlen … sem* is the natural negative; never *0 műhold*.

**Second line** (`results.imagesPublic`, `noImages`, `archiveDown`):

| Case | Text |
|:--|:--|
| k ≥ 1 | `[strong('Legalább '), num('31'), '\u00a0felvételt tettek közzé.']` (*Legalább* shows while the count can grow; the sentence reads with and without it) |
| none, this week / that week | *A héten egyetlen felvételt sem tettek közzé.* / *Azon a héten egyetlen felvételt sem tettek közzé.* |
| none, on a card or post | *Egyetlen felvételt sem tettek közzé.* |
| archives down (long) | *A képarchívumok nem válaszoltak, így most nem tudjuk megszámolni a nyilvános felvételeket.* |
| archives down (card, one line) | *A képarchívumok nem válaszoltak.* |

- *közzétesz* is "to make public" in one word (*köz*: the public), and the one verb for "made public" and
  "published" on every screen. It is also what fits: the card gives this sentence one 466 px line, and *Legalább 40
  felvételt hoztak nyilvánosságra.* is 484 px there. Rejected: *nyilvánosságra hoztak* (the heavier idiom, and too
  long for the card, which must say the same sentence as the panel), *nyilvánosságra került* (hints at a leak),
  *nyilvános lett* (flat).

**Why no image (`results.why`)**: whole sentences; the place is *ez a hely* / *itt* (it is in the headline):

| Key | Hungarian |
|:--|:--|
| sunNeverRose | *A nap egész héten nem kelt fel, így egyetlen nappali kamera sem láthatta ezt a helyet.* |
| sunBarelyRose | *A nap alig kelt fel, így egyetlen nappali kamera sem láthatta ezt a helyet.* |
| infrared | `['Az időjárási műholdak infravörösben így is végigpásztázták, ', num('42'), '\u00a0alkalommal.']` |
| radar | *A radarnak nem kell fény.* then the list from `fmt('hu').list` (*az Umbra-08, a Capella-14 és 7 további radarműhold*: each name with its article from `az()`), then `num` *alkalommal került hatótávolságon belülre.* Simpler and preferred: *…összesen [NUM] alkalommal haladt el hatótávolságon belül.* |
| unpublished | *A Sentinel-2 vagy a Landsat nappal egyszer áthaladt fölötte, de még egyetlen felvételt sem tettek közzé.* / *… 3 alkalommal haladt át fölötte, …* |
| none | *Egyetlen nyílt archívumú képalkotó műhold sem haladt át fölötte nappal.* |

### 3.4 Pass sentences

> EN: Sentinel-2C crossed 786 km overhead at 16:14:21 UTC, moving south at 7.46 km/s. It was looking straight down.
> Cloud cover across the scene: 25%.
>
> HU: 16:14:21 UTC-kor a Sentinel-2C haladt át közvetlenül a pontod fölött, 786 km magasan; dél felé tartott,
> 7,46 km/s sebességgel. Egyenesen lefelé nézett. Felhőzet a teljes felvételen: 25%.

**Why the clock first and the verb right after the name.** Satellite names end in numbers (*Landsat 9, GOES-19,
Meteosat-12*), and a clock or a height set straight after one reads as one run of digits (*a Landsat 9 16:14:21…*,
*a Landsat 9 786 km magasan*). Hungarian opens a sentence with its time anyway, and with the verb next the name is
always followed by a word: *[TIME]-kor [az SAT] haladt át …*. The same holds on the share page (§3.5).

| Message | Frame |
|:--|:--|
| `pass.crossed`, overhead | `[TIME]-kor [az SAT] haladt át közvetlenül a pontod fölött, [ALT] km magasan; [DIR] felé tartott, [V] km/s sebességgel.` |
| `pass.crossed`, offset | `[TIME]-kor [az SAT] haladt el [ALT] km magasan, a pontodtól [KM] km-re [DIR→-ra/-re]; [DIR] felé tartott, [V] km/s sebességgel.` → *…, a pontodtól 61 km-re nyugatra; …* |
| `pass.lookingDown` | *Egyenesen lefelé nézett.* |
| `pass.lookingOff` | `['A függőlegestől ', num('5,3', '°'), ' eltéréssel nézett.']` |
| `pass.cloudCover` | `['Felhőzet a teljes felvételen: ', num('25', '%'), '.']` |
| `pass.mosaic` | `A műhold [SENSOR] képalkotója végigpásztázta ezt a helyet, és a felvétel bekerült a NASA napi valós színű mozaikjába, képpontonként [M] m felbontással.` (*A műhold VIIRS képalkotója*: a bare *A VIIRS képalkotója* reads as the imager of something called VIIRS; the place is *ezt a helyet*: an accusative needs our noun) |
| `pass.radarImaged` | `A radarja [DEG]°-kal oldalra nézve készített felvételt erről a helyről, képpontonként [M] m felbontással.` / dark: `…, sötétben.` at the end |
| `pass.likely.crossed` | as `crossed` without the heading clause; with a swath: ` A pontod a [W] km széles pásztázási sávjába esett.` |
| `likely.archiveFailed` | *Nappal volt, így bizonyára rögzítette ezt a pontot. Az archívumban most nem lehetett keresni.* (*rögzítenie kellett* also reads "was obliged to") |
| `likely.noScene` | *Ehhez az áthaladáshoz nincs felvétel. A Sentinel-2 csak a szárazföldet és a part menti vizeket rögzíti, és lehet, hogy ezt a pontot nem ütemezte be.* |
| `likely.notYet` | *Nappal volt, így szinte biztosan rögzítette ezt a pontot. Ennek az áthaladásnak még egyetlen felvételét sem tették közzé; az archívumok egy napot vagy többet is késhetnek.* |
| `likely.dark` | *Itt sötét volt. Az időjárási képalkotók éjjel is pásztáznak, infravörösben, így a felhőidet látta, nem az utcáidat.* |
| `likely.mosaicUnconfirmed` | *A NASA ehhez az áthaladáshoz tartozó napi mozaikját a pontodon nem sikerült megerősíteni.* |
| `likely.notPublished` | *A felvételei időjárás-előrejelzésekhez készülnek; megmutatható képként nem teszik közzé őket.* |
| `could.withinView`, offset | `[TIME]-kor [az SAT] haladt el látótávolságon belül, a pontodtól [KM] km-re [DIR→-ra/-re].` |
| `could.withinView`, overhead | `[TIME]-kor [az SAT] haladt el látótávolságon belül, közvetlenül a pontod fölött.` |
| `could.camera` | `A függőlegestől [DEG]°-kal eltérve figyelhette ezt a helyet. Nem tudhatjuk, megtette-e.` / straight down: `Egyenesen lefelé nézve figyelhette ezt a helyet. Nem tudhatjuk, megtette-e.` |
| `could.radar` | `A radar átlát a felhőn és a sötétségen. [DEG]°-kal oldalra nézve feltérképezhette ezt a helyet.` (no angle: `Feltérképezhette ezt a helyet.`) + open archive: ` Ebből az áthaladásból nem találtunk róla közzétett felvételt.` / else: ` Nem tudhatjuk, megtette-e.` |
| `could.insideSwath` | `[PLACE] a [W] km széles pásztázási sávjába esett. Az üzemeltetője nem teszi közzé, hol készített felvételt, így nem tudhatjuk, készített-e.` (the place opens the sentence, bare) |
| `pass.overhead` | `[TIME]-kor [az SAT] haladt el [ALT] km magasan, tőled [DIR→-ra/-re], [EL]°-kal a horizontod fölött.` (*tőled délnyugatra*: where in the sky it stood; *délnyugat felé* after *haladt el* would read as its heading) Near the zenith: `…magasan, [EL]°-kal a horizontod fölött, szinte pontosan a fejed fölött.` |
| `pass.darkStation` | *Nálad sötét volt. Ha az állomást még érte a napfény, fényes, egyenletes pontként szelte át az eged.* |
| `pass.geo.sits` | `[Az SAT] nem halad át. [ALT] km-rel az Egyenlítő fölött áll, a [SEAT] hosszúságon, és [N] percenként végigpásztázza a Föld alatta lévő teljes oldalát.` (no seat: drop `, a [SEAT] hosszúságon`; no cadence: `…és folyamatosan pásztázza…` is NOT said: write `…, és végigpásztázza a Föld alatta lévő teljes oldalát.`) |
| `pass.geo.reached` | `Ennek a pásztázásnak a vonala [TIME] körül ért [PLACE] fölé, [DIR] felé haladva.` |
| `pass.geo.infrared` | *Itt sötét volt, ezért ez infravörös felvétel: a felhőtetők hőmérséklet szerint, a hidegebb a világosabb.* |

- `[SEAT]` arrives in international notation (*0.2°W*); the frame puts our noun *hosszúságon* after it and the article
  *a* before it (a seat always starts with a digit; *a 0.2°W, a 140.8°E*: the digit rule of `az()` is used here too).
- A suffix on a unit goes **inside** the number part's unit, so it is set with the unit: `num('16:14:21', 'UTC-kor')`,
  `num('61', 'km-re')`, `num('35 786', 'km-rel')`, `num('5,3', '°-kal')`, `num('10', 'percenként')`.
- After a sentence whose subject is the satellite, the next sentences drop the subject and stay on it. After a
  sentence whose subject is the place or *a pontod*, name the satellite's part again (*A radarja…, Az üzemeltetője…,
  A felvételei…*): the possessive suffix alone would attach to the nearest noun.

### 3.5 Share headlines, cards, posts and the share page

**Card headlines** (`card.headline`, `headlineBy`, `headlineWeek`): the accent block (the place and *fölött*) first,
then the text block. The place's block carries *fölött* because the postposition must not part from its noun.

| Message | Blocks | Example |
|:--|:--|:--|
| `headline` | `[accent(place, ' fölött'), '[N] műhold figyelt.']` | *Waterloo fölött* / 7 műhold figyelt. |
| `headlineBy.imaged` | `[accent(place, ' fölött'), '[az SAT] figyelt.']` | *Waterloo fölött* / a Sentinel-2C figyelt. |
| `headlineBy.likely` | `[accent(place, ' fölött'), '[az SAT] pásztázott.']` | |
| `headlineBy.could` | `[accent(place), '[az SAT] látóterébe került.']` | *Waterloo* / a WorldView Legion 4 látóterébe került. |
| `headlineBy.overhead` | `[accent(place, ' fölött'), '[az SAT] haladt el.']` | *Waterloo fölött* / az ISS haladt el. |
| `headlineWeek` | `[accent(place, ' fölött'), 'a héten [N] műhold figyelt.']`; n = 0: `'a héten egyetlen általunk követett műhold sem figyelt.'` | *Waterloo fölött* / a héten 31 műhold figyelt. |

- A cut place keeps *fölött* (*Llanfairpwll… fölött*): the full stop closes the text block, so no *….* can arise.
- A nameless satellite (`sat` undefined): the frame writes *egy műhold* itself (*egy műhold figyelt*, *egy műhold
  látóterébe került*). Never an article before *egy*.
- The text block starts lowercase when it continues the sentence the place opened (the page title joins the blocks
  with a space: *Waterloo fölött a Sentinel-2C figyelt.*).

**Cloud channels** (`card.cloud`):

| Case | sub (card line) | chip | post | desc |
|:--|:--|:--|:--|:--|
| only (≥ 90 %) | *Beborult. Csak felhőt látott.* | *Beborult · 92%* | *Csak felhőt látott.* | *Csak felhőt látott (92%).* |
| mostly | *Főleg felhő: a felvétel 81%-a.* | *Főleg felhő · 81%* | *Főleg felhőt látott (81%).* | same as post |
| spot | *Épp a pont fölött felhő.* | *Felhő a pont fölött* | *A pontot felhő takarta.* | same as post |

**The rest of the card** (mono labels stored in sentence case):

| Key | Hungarian |
|:--|:--|
| `stamp` | *2026. nov. 1., V · 11:21 EST* |
| `weekTo` | *7 nap, 2026. nov. 1-ig*: the day with its year and no weekday, built from `formatToParts`, the day's numeral followed by *-ig* (which, like *-kor*, never harmonises: *1-ig, 5-ig, 30-ig*) |
| `lastWeek` | *Elmúlt 7 nap* |
| `readout` | *Magasság · Eleváció · Sebesség · Nézési szög · Képpont · Mozaik-képpont · Legközelebb* (*Horizont fölött* is 141 px in the 133 px column) |
| `lane` | *Felvétel · Valószínű · Nézhetett · Fölötte* |
| `unit` | *km · m · km/s* |
| `geometry` | *Geometria · észak fönt* |
| `note` | *A felvétel az oldalon nyílik meg · A felvétel most nem érhető el · Kereskedelmi archívum, nem nyilvános · A sávban, még nincs nyilvános felvétel · Felszíni nyomvonal a legközelebbi ponton* |
| `acquiring` | *Betöltés…* |
| `noPublicPhoto` / `noPhoto` | *A héten nincs nyilvános fotó* / *Nincs megjeleníthető fotó* |
| `look` | *Legközelebbről · Utolsó felhőtlen · Beborult · Radar* (the card's chip also holds the day, the satellite and the pixel: with *felvétel* the satellite's name was dropped; the gallery's tag is *Utolsó felhőtlen kép*) |
| `lookDay` | *nov. 3.* |
| `aSatellite` | *Egy műhold* (chips and the plan callout only) |
| `invite` | *Nézd meg, mi figyelt téged* |
| `enterAnyPlace` | *Válassz egy helyet a Földön* |
| `defaultPlace` | *Palm Jumeirah* |

**Share page** (`card.page`, `crossed`, …):

| Key | Hungarian |
|:--|:--|
| `page.title` | *Valami figyelt téged a héten.* |
| `page.description` | the sub line (§3.2) |
| `page.placeTitle` | *[PLACE]: mi figyelt fölötte a héten* (no full stop: a heading; the place first, §5.1) |
| `page.placeDescription` | *[PLACE]: az összes műhold, amely az elmúlt 7 napban elhaladt fölötte, és a róla készült valódi felvételek. Téged mi figyelt a héten?* |
| `page.opening` | `['Megnyílik a ', accent('Watched')]` |
| `crossed` | `[DATE], [CLOCK] [ZONE]. [PLACE] fölött [az SAT] haladt át, [ALT] km magasan, [DIR] felé tartva.` A dateline first, so neither the date nor the clock takes a suffix; the place opens the sentence (§5.1), and the verb comes right after the satellite's name, so a name that ends in a number never runs into the height. Missing parts drop cleanly: no `when` → no dateline; no altitude → *[PLACE] fölött [az SAT] haladt át*; no heading → no last clause; no name → *…egy műhold haladt át*. `overhead` says *elhaladt*. |
| `withinView` | `[DATE], [CLOCK] [ZONE]. [PLACE] [az SAT] látóterébe került.` (with a heading, a second clause: *…látóterébe került; a műhold [DIR] felé tartott.*) |
| `couldHave` | *Ide is nézhetett. Az üzemeltetője nem árulja el, megtette-e.* |
| `straightDown` / `offNadir` | *Egyenesen lefelé nézett.* / *A függőlegestől 5,3°-kal eltérve nézett.* |
| `cloudCover` | *Felhőzet: 25%.* |
| `inSwath` | *[PLACE] a pásztázási sávjába esett.* |
| `bestFrom` | *A legközelebbi felvételt [az SAT] készítette.* · *Az utolsó felhőtlen felvételt [az SAT] készítette.* · *Az első felvételt [az SAT] készítette.* (no name: *egy műhold készítette*) |
| `question` | *Téged mi figyelt a héten?* |

**Share post** (`share.post`, hooks): a dateline first (`[DATE], helyi idő szerint [CLOCK].`), then the sentence in the
card headline's frame. `hookWatched`: *Valami téged is figyelt a héten.* (also `results.invite.text`). `hookPassed`:
*Mi haladt el a fejed fölött a héten?* `credit`: *via @armaangupt0*. File names keep ASCII: `watched-[sat]-[place]-
[day].png`, `watched-[place]-het-[day].png`.

### 3.6 The four verdicts (one vocabulary everywhere)

Source of truth: `src/i18n/hu/verdicts.ts`; the card mirrors it.

| verdict | title | short (lane) | unit | definition | verb (row label) |
|:--|:--|:--|:--|:--|:--|
| imaged | Figyelte | Felvétel | áthaladás | *Erről a helyről valódi felvétel van egy nyilvános archívumban.* | figyelte |
| likely | Valószínűleg figyelte | Valószínű | áthaladás | *Egy rögzített kamera pásztázási sávja lefedte ezt a helyet. Felvételt nem tettek közzé róla.* | végigpásztázta |
| could | Ide nézhetett | Nézhetett | áthaladás | *Egy irányítható vagy nem nyilvános kamera hatótávolságon belül volt. Az üzemeltetője nem árulja el, odanézett-e.* | látótávolságon belül haladt el |
| overhead | Elhaladt fölötte | Fölötte | áthaladás | *Átszelte az eged. Űrállomások és minden más.* | elhaladt fölötte |

- **Titles** are past forms with the satellite as the implied subject and the place as the implied object (the
  definite conjugation, *figyelte*, says "it watched it"): one voice for all four.
- **`verb` is said alone after the satellite's name** in a row's spoken summary: *Sentinel-2C, figyelte, november 6.,
  péntek, 16:14 EST*.
- **Unit:** *áthaladás* for every verdict and number (*1 áthaladás, 31 áthaladás*); a heading without a number:
  *Áthaladások*.
- Readout's accessible name: *12 áthaladás: Figyelte*. Timeline summary: *Idővonal, 7 nap. Figyelte: 12 áthaladás.
  Valószínűleg figyelte: 4 áthaladás. …* (the title, a colon, the count: a bare *12 figyelte* does not parse).
- When a footnote or About quotes a verdict, it quotes the title in Hungarian quotation marks: *ez az áthaladás
  „Figyelte” besorolást kap*.

### 3.7 Everything else, in brief

- **Landing.** *Elmúlt 7 nap* (kicker). Search: *Keress egy helyet* (placeholder), *Hely* (label), *Keresés…*, *Nincs
  találat*, *3 találat*, *Név, cím vagy szél., hossz.* (hint). Locate: *Saját helyzetem* (full), *Hol vagyok?*
  (phones), *A közelben* (chip), *Bemérés…* (that chip while locating: about as wide as *A közelben*; the status
  line says *Helyzet lekérése*). *Vagy próbáld ki* (Or try), *Lepj meg* (Surprise me), *Jelölő
  letűzése* (Drop a pin). *Készítette: @armaangupt0*. The ask: *Segíts, hogy a Watched ingyenes maradjon :)*, short:
  *Segíts, hogy ingyenes maradjon :)*. The example coordinates in `searchDown` stay exactly as English writes them.
- **Results.** *Összegzés · Áthaladások · Folyamatosan figyelik* (sections). *Idővonal*, *Visszajátszás*, *Új
  keresés*, *Mégse*, *Bezárás*, *Módosítás* (Change), *Legutóbbiak* (Recent), *Áthaladások* (the back crumb: *Összes
  áthaladás* has no room beside the counter on a phone; its tooltip keeps *Összes áthaladás (Esc)*). Computing rows are
  log lines in noun style: *Pályakatalógus → Katalógus betöltve*, *Pályaszámítás · 7 nap → Pályák kiszámítva*,
  *Sentinel-2 + Landsat archívumok → Archívumok átnézve*, *Felvételek párosítása az áthaladásokkal → Felvételek
  párosítva*. *Itt nappal van* is NOT the legend: *Nappal itt* (Daylight here). *Most* (Now).
- **Plan view corners** (hard limits, §7): *Észak fönt* (with *Felülnézet ·* before it the pair
  on that row collides under about 310 px), *Rálátás ±30°*, *Sáv 290 km*, *Felszíni nyomvonal*, *Legközelebb 61 km*.
- **Products.** *Napi mozaik · 250 m*, *Teljes korong · 2 km*, *Infravörös · 2 km*, *Sentinel-1 radar · 20 m*.
- **Time-lapse.** *Évről évre* / *Ez a hely az évek során* (the row shows the two side by side: the line under the
  name must not repeat it). A year is a label or takes *óta*: *2016 óta*, never
  *2016-ban*. *Videó* for the MP4 button.
- **HUD and app.** *Névjegy* (About), *Nyelv* (Language), *Hiba történt.*, *Újratöltés* (Reload).
- **About.** Conversational te; FAQ questions as a reader would ask them (*Lát engem?*, *Honnan vannak a
  felvételek?*). No sentence promises more than the English.
- **Curated places and satellite blurbs** (`places`, `sats`): §4.3 and the English comments. A blurb is one or two
  plain sentences; the satellite's name opens it bare or with its article from the table's own text (blurbs are
  written per satellite, so the translator writes *A* or *Az* by hand there). A sensor is named as the satellite's
  part, as in the pass paragraph: *A műhold VIIRS képalkotója*, *az AVHRR nevű képalkotója*, never a bare *A VIIRS
  képalkotója*.

---

## 4. Glossary

### 4.1 Terms

| English | Hungarian | Notes |
|:--|:--|:--|
| satellite | műhold | never *szatellit* |
| weather satellite | időjárási műhold | not *meteorológiai* (longer, bureaucratic) |
| radar satellite | radarműhold | one word |
| imaging satellite | képalkotó műhold | *open imaging satellite*: *nyílt archívumú képalkotó műhold* |
| imaging and crewed satellites | képalkotó műhold és űrállomás (*250 képalkotó műhold és űrállomás*) | |
| (space) station | űrállomás; second mention *az állomás* | |
| to watch | figyel | §0 |
| watched continuously | folyamatosan figyelik | section title *Folyamatosan figyelik* |
| pass | áthaladás | never *átrepülés* (aircraft), *átvonulás* (weather fronts, astronomy) |
| to cross / pass over | áthalad (across the place), elhalad (by, or overhead without a picture) | |
| overhead | fölötte; *közvetlenül a pontod fölött*; *a fejed fölött* only where the reader is the place | |
| image | felvétel | the default |
| photo | fotó | Sentinel-2 / Landsat optical pictures only |
| picture (generic, compounds) | kép | *képpont, képarchívum, képkocka* |
| scene (an archive's unit) | felvétel | *across the scene*: *a teljes felvételen* |
| frame (geostationary, time-lapse) | képkocka; in running text *felvétel* | |
| mosaic / daily mosaic | mozaik / napi mozaik | *true-colour*: *valós színű* |
| radar image | radarfelvétel | |
| infrared | infravörös | chip *IR* |
| full disc | teljes korong | |
| swath | pásztázási sáv; short labels *sáv* | |
| to sweep / scan | pásztáz, végigpásztáz | |
| ground track | felszíni nyomvonal | |
| field of regard | rálátás | label *Rálátás ±30°* |
| off-nadir / off straight down | *a függőlegestől … eltéréssel / eltérve*; label *Nézési szög* | never *nadír* in running text |
| straight down | egyenesen lefelé | |
| altitude | magasság; *786 km magasan* | |
| elevation (above the horizon) | in a sentence *…°-kal a horizontod fölött*; as a readout label *Eleváció* (the trackers' word; *Horizont fölött* does not fit a readout cell); the geometry grid, which has the room, says *Horizontod fölött* | |
| speed | sebesség | |
| pixel / per pixel | képpont / képpontonként | *pixel* only inside product names |
| resolution | felbontás | |
| closest (approach) | legközelebb | |
| closest look | legközelebbről (chip); *a legközelebbi felvétel* (sentence) | |
| clear (no cloud) | felhőtlen | *clearest look*: *a legtisztább felvétel* |
| clouded over / clouded | beborult (the cover's chip, the card, a spoken row: every photo of the week, or 90 % and more) / felhős (the tag with a percentage from 70 %: *Felhős · 81%*) | |
| cloud / cloud cover | felhő / felhőzet; in a caption beside a percentage *Felhő 25%* (*Felhőzet* cut the caption on a 360 px phone) | |
| thin cirrus | fátyolfelhő (*vékony fátyolfelhő*); the readout's value *Fátyol* | |
| archive | archívum | *image archives*: *képarchívumok* |
| public / made public / published | nyilvános / közzétesz / közzétesz (*közzétett felvétel*) | |
| commercial | kereskedelmi | |
| operator | üzemeltető | never *operátor* |
| steerable camera | irányítható kamera | *fixed camera*: *rögzített kamera* |
| in range / within view | hatótávolságon belül / látótávolságon belül in a sentence, *[PLACE] … látóterébe került* in a headline, *Látótérben* in the replay's legend | |
| orbit / orbital elements | pálya / pályaelemek | *orbital catalog*: *pályakatalógus* |
| geostationary | geostacionárius | |
| timeline | idővonal | |
| replay | visszajátszás; the short button beside a picture is *Lejátszás* (13 characters do not fit there), its accessible name *…visszajátszása* | |
| share / link | megosztás / link | *hivatkozás* is paperwork |
| search / place / spot | keresés / hely / pont | |
| pin | jelölő | *drop a pin*: *jelölő letűzése* |
| location (the reader's) | helyzet (*a helyzeted*); the permission: *helyhozzáférés* | |
| time zone / local time | időzóna / helyi idő | |
| daylight / dark | nappal / sötét | |
| glacier / melt season | gleccser / olvadási időszak | |
| About | Névjegy | |
| loading | betöltés | |

### 4.2 Never translated

The brand (*Watched*, *Watched.*, www.watched.earth), satellite, sensor, agency and programme names (*Sentinel-2C,
Landsat 9, VIIRS, NASA, ESA, EUMETSAT, Planetary Computer, Copernicus*), NORAD ids, *UTC*, zone abbreviations, the
licence credits (*Contains modified Copernicus Sentinel data*), *Buy Me a Coffee*, *Esc*. The Earth as a planet is
*a Föld* (capital), the Sun in running text *a nap* (lowercase, everyday sense), the Equator *az Egyenlítő*.

### 4.3 Curated places (`places` namespace)

Use the established Hungarian name where one exists, the place's own name where Hungarian has none. Hungarian
geographic names follow *A magyar helyesírás szabályai* (AkH. 12): a common noun joins a proper name with a hyphen
(*Eiffel-torony, Csendes-óceán, Holt-tenger, Szuezi-csatorna, Niagara-vízesés, Viktória-vízesés, Panama-csatorna,
Tábla-hegy, Hoover-gát, Grand Canyon, Central Park, 51-es körzet, Gízai piramisok, Vezúv, Etna, Kilimandzsáró, Mount
Everest, Fudzsi, Velence, Párizs, Isztambul, Tokió, Szingapúr, Hongkong, Sanghaj, Csernobili atomerőmű, Szantorini,
Sydney kikötője, Asszuáni-gát, Három-szurdok-gát, Itaipú-gát, Nagy Kék Lyuk*). Sublabels run from the most specific
place outward with commas and write countries as Hungarian does, short where Hungarian has a short everyday form
(*USA, Egyesült Arab Emírségek, Egyesült Királyság, Dél-afrikai Köztársaság*). Chips stay under about 14 characters.
A label is set in display headlines: tie a one-letter word and a number to the next word with a no-break space.
Usage stats and shares keep the English label.

---

## 5. Grammar strategies for runtime slots

### 5.1 [PLACE]: bare, never an article from code, never a suffix

Inserted names arrive in English or as the Hungarian place-name table names them (*Bécs, Párizs, Kolozsvár, Gázai
övezet*), and can be anything (*Waterloo, Pacific Ocean, 東京, Area 51*).

**Allowed positions:**
- Before a postposition: *[PLACE] fölött, [PLACE] fölé, [PLACE] közelében, [PLACE] környékén*.
- At the head of a sentence as its subject or topic: *[PLACE] a 290 km széles pásztázási sávjába esett.*, *[PLACE]
  egy műhold látóterébe került.*
- After a colon, as a label: *Jelölő: [PLACE]*, *A hét megosztása: [PLACE]*.
- At the head of a title: *[PLACE] évről évre*.

**The place comes first, or last after a colon.** In a sentence, a title or an accessible name the place opens it
(*[PLACE] fölött …*, *[PLACE]: …*), or opens the sentence after a dateline: there a bare name reads as a title. As a
label's value it may close it after a colon (*Jelölő: [PLACE]*, *Keress másik helyet (most: [PLACE])*). What is not
used is the place after a verb or a noun with nothing between (*haladt át Eiffel-torony fölött*, *Műholdak Eiffel-
torony fölött*): there the missing article is heard. So: *[PLACE] fölött elhaladó műholdak*, *[PLACE]: a hét
megosztása*. The one exception is a
frame the guide gives with the place after a postposition-taking verb of motion and no better order (*…ért [PLACE]
fölé*, §3.4).

**Forbidden:**
- Any case ending on the name: no *-t, -ban/-ben, -on/-en/-ön, -ra/-re, -nak/-nek, -ról/-ről, -val/-vel, -i*.
  Where a case is needed, use our noun (*ezt a helyet, erről a helyről, a pontodtól*).
- An article added by code. English prefixes *the* to oceans, seas and deserts; in Hungarian that prefix is empty.
- A possessive whose owner is the name (*Waterloo ege* would be fine, but *Waterloo felvételei* needs the name to stay
  first and bare: allowed; *a felvételek Waterlooról* is not).
- The name in mid-sentence after a verb where an article would be missed (*figyelt Eiffel-torony fölött*): put the
  place first.

### 5.2 [SAT]: the article from `az()`, never a suffix

- **As a subject or after the verb, with its article:** *A Sentinel-2C … haladt át*, *az ISS haladt el*, *a
  legközelebbi felvételt a Landsat 9 készítette*. The article is `az(name)` (lowercase) or `Az(name)` (sentence
  start) from `api/_lib/i18n/card/huNames.ts`, shared by the app's catalog and the card's. It decides from the first
  sound only: a vowel letter takes *az*; a digit takes *az* when its name starts with a vowel (*egy, öt* and their
  compounds: *az 1, az 5, az 50, az 1000*; *a 2, a 10, a 100*); capitals that are spelled out letter by letter take
  the letter's name (*az FY-3D, az MTG-I2, az NPP, az MSI*: ef, em, en, es…), which the function recognises by a
  first word in capitals with no vowel or an unpronounceable opening (*MS-, MT-, NR-, FC-*). Words read as words take
  the plain rule (*a NOAA-20, a NISAR, a SPOT 6, a GOES-19, az ALOS-2, az INSAT-3D*). The function has a short list of
  exceptions for names the rule gets wrong; add to it when a real name proves it wrong, never guess in a catalog.
- **In mono labels, chips, rows, captions and after a colon the name is bare:** *Sentinel-2C · MSI · 10 m*,
  *Megosztva veled · Sentinel-2C*.
- **Never a suffix on the name.** No *a Sentinel-2C-t, az ISS-ről*. Make the satellite the subject (*… a Sentinel-2C
  készítette*), or put our noun after it (*a Sentinel-2C felvétele, az ISS pályája*: the possessed noun carries the
  suffix and the name stays bare).
- **A nameless satellite** (`sat` undefined): each sentence writes *egy műhold* itself (*Egy műhold … haladt át*, *egy
  műhold készítette*). `aSatellite` (*Egy műhold*) is only the label on chips and the plan callout.
- **Lists of names** go through `fmt('hu').list` (*A, B és C*), each name with its own article where the sentence
  needs articles.
- After the first mention the subject is dropped; a possessive on its part names it again (*A radarja, Az
  üzemeltetője, A kamerája*).

### 5.3 [NUM] with plural categories

`fmt('hu').plural` with `one` and `other`. **A noun after a numeral is singular, and so is the verb:** *1 műhold, 256
műhold, 256 műhold figyelt* (never *műholdak*, never *figyeltek*). Both keys are always supplied and are identical
unless English uses a word for one (*once* → *egyszer*; *3 times* → *3 alkalommal*). Zero is its own sentence with
*egyetlen … sem* or *nincs*, never *0 műhold*. A number is tied to its noun or unit by a no-break space written in the
catalog (`\u00a0`). *-szor/-szer/-ször* and a spelled ordinal ending on a number are forbidden (they harmonise): *3
alkalommal*. An ordinal written with its full stop is only punctuation, and is the natural way to say a position:
*3. felvétel, összesen 27* (never *3/27-ik*, *27-ből a 3.*).

| Noun | any count |
|:--|:--|
| satellite | 1 műhold · 256 műhold |
| image | 1 felvétel · 31 felvétel (object: *31 felvételt*) |
| pass | 1 áthaladás · 31 áthaladás |
| day | 1 nap · 7 nap (*az elmúlt 7 napban*) |
| match | 1 találat · 3 találat |
| time(s) | egyszer · 3 alkalommal |
| minute | 1 perc · 10 perc (*10 percenként*) |

### 5.4 Dates, times and years inside sentences

- A clock in a sentence: `[TIME]-kor` (§0); "about": `[TIME] körül`.
- A date never takes *-án/-én*. Use it as a dateline (*2026. nov. 1., V, 11:21 EST.*), a label, or before a
  postposition (*okt. 29. és nov. 5. között*, *nov. 1. óta*).
- A year never takes *-ban/-ben*: *2016 óta*, *Év: 2016*, *2016 · 2025*.
- Relative times come from `Intl.RelativeTimeFormat('hu')` through `relativeParts` (*12 perccel ezelőtt*, short style
  *12 perce*): use the short style in rows.

### 5.5 Closed sets are written out in full

Compass words, seasons, verdicts and lanes are tables in the catalog, each entry a whole word or phrase in the form
its frame needs: `felé` after a bare direction (*észak felé, délnyugat felé*), and a second table with the lative for
"to the west of" (*északra, északkeletre, keletre, délkeletre, délre, délnyugatra, nyugatra, északnyugatra*).

---

## 6. Typography and formatting

### 6.1 Punctuation

- Quotation marks: **„…”** (U+201E, U+201D); inside them **»…«**. Never ASCII quotes.
- Apostrophe: ’ (U+2019), rare in Hungarian.
- Dashes: an en dash with spaces for an aside ( – ), without spaces between numbers (*10–30 m*, *250–375 m*), with
  spaces when either end has a space in it (*okt. 29. – nov. 5.*). Never an em dash. The house arrow → for spans the
  English writes with it.
- Ellipsis: … (one character), no space before it.
- No space before *: ; ? ! %*.
- A sentence that ends in an abbreviation's full stop takes no second one (*…nov. 5.*).

### 6.2 Numbers

Through `fmt('hu')`: decimal comma (*7,46*), thousands grouped with a no-break space from five digits (*12 345*), four
digits closed (*1715*), as Hungarian orthography and Intl agree. Never a full stop or a comma as a group mark.

### 6.3 Percent, degree, units, coordinates

*25%* (no space), *5,3°*, *786 km*, *10 m*, *7,46 km/s* (a no-break space before a unit; none before % and °).
Units stay lowercase in caps rows. Suffixes on units take a hyphen: *km-re, km-rel, m-es, %-a, °-kal*. Coordinates
are international notation, as code writes them.

### 6.4 Dates and times

From Intl's `hu` through `api/_lib/i18n/dates.ts`, never a hand-made month table:

| Form | Example |
|:--|:--|
| day in a row (`time.day`) | *nov. 1., V* |
| day and month | *nov. 1.* |
| long | *november 1., vasárnap* |
| with year | *2026. nov. 1., V* · *2026. november 1.* |
| range | *okt. 29. → nov. 5.*; the landing's kicker: *2026. nov. 1. → 8. UTC*, *2026. okt. 29. → nov. 5. UTC*, *2026. dec. 29. → 2027. jan. 5. UTC* |
| clock | 24-hour, as code writes it: *16:14*, *16:14:21* |

Hungarian writes year, month, day, in that order, each followed by a full stop; month and weekday names are
lowercase. Intl's short weekdays are *H, K, Sze, Cs, P, Szo, V*: they are the forms every Hungarian calendar prints.

### 6.5 Capitalisation

Sentence case everywhere: only the first word of a title, label or button and proper names are capitalised. No title
case, no capitals for months, weekdays, languages, nationalities or *te*.

### 6.6 Uppercase mono labels

Stored in sentence case, uppercased by CSS under `lang="hu"` or by `toLocaleUpperCase('hu')`. The digraphs need no
care (*NY, SZ, CS*), except the compass abbreviations, which are stored and shown with a lowercase *y* in *Ny*; in a
caps row they become *NY* like everything else, which Hungarian readers read the same.

### 6.7 Line breaking

Lines break at spaces only. Hungarian compounds are long (*legközelebbről, pályakatalógus, képpontonként*): check
every label at its narrowest width (§7). Tie with a no-break space: a number and its noun or unit; a clock and its
zone; the article *a* / *az* and the next word in display headlines and card blocks. Do not tie running text.

### 6.8 Abbreviations

Allowed: *kb.* (only in mono rows; prose says *körülbelül* or *körül*), *pl.*, units, *UTC*, month abbreviations from
Intl. Not allowed: *ill., stb.* in display copy, invented clippings.

---

## 7. Length discipline

Hungarian runs 15–30 % longer than English. Where a comment in the English file says "chip", "mono caps", "one line"
or gives a length, the Hungarian must fit: choose a shorter word, drop an article or a possessive that the label does
not need, never invent an abbreviation.

| Slot | Limit | Hungarian |
|:--|:--|:--|
| Lane words | about 8–9 characters | Felvétel · Valószínű · Nézhetett · Fölötte |
| Verdict titles | four side by side on a phone | Figyelte · Valószínűleg figyelte · Ide nézhetett · Elhaladt fölötte |
| Header button (Cancel / New search / Close share one box) | about the English | Mégse · Új keresés · Bezárás |
| Plan corners | 15 and 20 characters on one row | Észak fönt · Rálátás ±30° · Sáv 290 km · Felszíni nyomvonal |
| Phone search line | very short | Hol vagyok? · A közelben · Mégse |
| Frame notes in a 64 px square | two short words | Keresés… · Nincs nyilvános · Gyenge minőség · Most nincs · Nem érhető el |
| Card readout labels | about 12 characters in 133–155 px | Magasság · Eleváció · Sebesség · Nézési szög · Képpont · Mozaik-képpont · Legközelebb |
| Card footer invite | beside WWW.WATCHED.EARTH in 466 px | Nézd meg, mi figyelt téged |
| Computing rows | about 40 characters | Felvételek párosítása (if the long form wraps) |

---

## 8. Sensitive content

### 8.1 Surveillance and privacy

The product says what is known and no more. *figyel* is the brand's verb; do not escalate it (*megfigyel, kémkedik,
lehallgat*) and do not soften it (*rálátott, arra járt*). "Could have" stays a possibility (*-hat/-het*), and what we
cannot know is said plainly: *Nem tudhatjuk.* No sentence implies a person was seen: satellites at these resolutions
see places, clouds and streets, not people; the About page says so and the Hungarian must say exactly as much.

### 8.2 War zones in the time-lapse (Gaza Strip, West Bank, Ukraine, Lebanon)

Neutral geographic names, as Hungarian news agencies write them: *Gázai övezet, Ciszjordánia, Ukrajna, Libanon*. The
copy says what the pictures show (*minden évben ugyanaz az évszak*) and never characterises the war, a side or a cause.

### 8.3 Country names and disputed places

Countries come from the browser (`Intl.DisplayNames('hu')`); the United States is *USA* in a where line (the short
form Hungarian uses everywhere, as German does). *Krím* is written one way under each of the data's names for it,
never with a country that assigns it. Israel's "Judea and Samaria Area" is *Ciszjordánia*, with no country after it.
The Persian Gulf is *Perzsa-öböl*, the sea between Korea and Japan *Japán-tenger*, the South China Sea *Dél-kínai-
tenger* (the Hungarian names; Korean and Vietnamese pages keep their own).

### 8.4 Hungarian names beyond Hungary's borders

Hungarian has its own everyday names for towns in the neighbouring countries (*Pozsony, Kassa, Kolozsvár,
Marosvásárhely, Nagyvárad, Újvidék, Szabadka, Ungvár, Eszék, Bécs*). They are what a Hungarian reader types and
expects, exactly as a German page says *Mailand*: a matter of language, not a claim. The where line always names
today's country and region (*Kolozsvár · Kolozs megye, Románia*). A name that is only historic for a place Hungarian
now calls by its own name is search-only (`~`), never shown: *Fiume, Zára, Póla* (Rijeka, Zadar, Pula), *Boroszló*
(Wrocław), *Grác* (Graz), *Kisinyov* (Chișinău), *Konstantinápoly, Drinápoly, Rodostó*. Hungarian names are written
only where they are living ones: Slovakia, Transylvania, Vojvodina, Transcarpathia, Burgenland and inland Croatia
(towns from 5,000 people), not the whole of Romania, Serbia or Ukraine, where the data lists medieval names. Hungary's
own counties are *vármegye*, their official name since 2023 (*megye* typed in a search still finds them); Romania's
and Croatia's are *megye*, Slovakia's regions *kerület*. *Kijev* is the Hungarian name of Ukraine's capital in the
table (the form the Hungarian Geographical Names Committee keeps); *Kijiv* finds it too. Left for the owner to rule on
if a reader objects: *Kalkutta* for Kolkata, *Komárom* for Komárno (the town across the river from Hungary's Komárom;
*Révkomárom* finds it), the Hungarian forms of the Gaza Strip's towns.

### 8.5 Place labels are data

A label from a geocoder is shown as it comes and never corrected, translated or inflected by copy.

---

## 9. Pitfalls specific to Hungarian, and the reviewer's checklist

### 9.1 False friends and traps

| Trap | Why | Write |
|:--|:--|:--|
| *figyel* + *-ra/-re* (*figyel valamire*) | "pays attention to", and a suffix. | *figyel* alone with *fölött*, or *figyelte* |
| *átnéz* for "looked across" | It means "checked through". Fine for *Archívumok átnézve*. | |
| *felvétel* next to *felvesz* | *felvétel* is also "admission, recording"; context always has *műhold*, *kép* or a count nearby. | |
| *nap* | "day" and "sun". *A nap nem kelt fel* is clear; avoid *7 nap alatt a nap…*. | |
| *hely* vs *helyzet* vs *helyszín* | place / position / scene of an event. The searched place is *hely*, the reader's position *helyzet*; never *helyszín*. | |
| *tiszta* | "clean" as well as "clear". For no cloud write *felhőtlen*; *legtisztább* only in "clearest look". | |
| *pont* | "spot" and "exactly" (*pont a pontod fölött*). Use *közvetlenül, épp, pontosan* with care beside *pont*. | *közvetlenül a pontod fölött* |
| *követ* | "follows/tracks" and "stone" (accusative). *az általunk követett műholdak* is unambiguous. | |
| Definite vs indefinite conjugation | *figyelt* (indefinite: no object or *téged*) vs *figyelte* (definite: *ezt a helyet*, or an understood "it"). *figyelt téged* is correct: *téged* takes the indefinite. | |
| *-e* for "whether" | It attaches to the verb, with a hyphen: *megtette-e, odanézett-e*. Never *hogy vajon*. | |
| *a / az* before a slot | Only through `az()` for satellites and sensors; never typed before a place slot. | |
| *is* placement | It follows the word it adds: *téged is* (you too), not *is téged*. | |

### 9.2 Reviewer's checklist (run it on every string)

1. No suffix on a runtime name, number, date or year; suffixes only on our nouns, on units and *-kor* on a clock.
2. Every satellite or sensor slot in a sentence has its article from `az()` / `Az()`; no article typed before a slot;
   labels and chips are bare.
3. No article and no case on a place slot; the place is first, before a postposition, or after a colon.
4. te everywhere; no *Ön*, no *kérjük*, no exclamation mark, no *!* in errors.
5. Standard buttons are action nouns; *Mégse* for Cancel.
6. Singular noun and singular verb after every numeral; both plural keys present; zero is its own sentence.
7. The glossary's word for each term, the same on every screen (*felvétel, áthaladás, pásztázási sáv, üzemeltető,
   képpont, figyel*).
8. Numbers through `fmt('hu')`; a no-break space between a number and its noun or unit; no space before % and °.
9. Dates from Intl's `hu`; no *-án/-én*, no *-ban/-ben* on a year.
10. Real characters: „ ” » « – … ’ and ő ű with the double acute (never õ û).
11. Sentence case; no capitals on months, weekdays or *te*.
12. Rich messages keep the English's kinds of parts: one accent where English has one, the num() inside or outside
    the strong part as the comment says, an optional strong part that reads with and without.
13. Every length limit in a comment checked against the longest plausible value.
14. Nothing claims more than the English: no person is seen, no intent is implied, every "could" is still a "could".
15. Read it aloud. If it sounds like a form letter, a press release or a translation, rewrite it.

### 9.3 Test values

Places: *Waterloo*, *Bécs*, *Eiffel-torony*, *Gázai övezet*, *Pacific Ocean*, *Llanfairpwllgwyngyll*, *東京*, *Area
51*, *Washington, D.C.* Satellites: *Sentinel-2C*, *ISS*, *Aqua*, *NOAA-20*, *Landsat 9*, *MTG-I2*, *FY-3D*,
*WorldView Legion 4*, *ICEYE-X2*, *USA 245*, *NORAD 60989*, undefined. Counts: 0, 1, 2, 5, 21, 1715, 12 345.

---

## Decisions log

- 2026-11-29. Hungarian replaces Hindi (owner). te; *figyel* with *fölött*; the place opens the headline; articles
  before satellite names computed by `az()`; action-noun buttons; *felvétel* for image; *áthaladás* for pass; *Évről
  évre* for the time-lapse; Hungarian compass abbreviations in readouts, international coordinates; Intl's `hu` dates;
  the slow-connection line without *ő / ű*; latin-ext preloads for `hu`.
