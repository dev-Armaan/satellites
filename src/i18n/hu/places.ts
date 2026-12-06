/**
 * Hungarian names for the curated places (see docs/i18n/hu.md §4.3, §8.3): the landing's three example chips and the
 * "Lepj meg" pool, every id with the same fields as English (src/i18n/en/plain/placeNames.ts).
 *
 * Why these names: each is the guide's list where it gives one, otherwise the name Hungarian atlases, Wikipedia and
 * news use («Gízai piramisok», «Vezúv», «Kilimandzsáró», «Angkorvat», «Világ-szigetek», «Alsó-Manhattan», «Gibraltár»,
 * «Barringer-kráter»), and the place's own name where Hungarian has none or has no settled one («Central Park», «Palm
 * Jumeirah», «Las Vegas Strip», «Hardy Reef», «Golden Gate», «Mount St. Helens»; «Wadi Rum», which
 * Hungarian writes three ways: «Rum vádi», «Vádi Rum» and this). Spelling follows AkH.: a common noun joins a proper
 * name with a hyphen («Niagara-vízesés», «Hoover-gát», «Mead-tó», «Glen Canyon-gát», «Huangpu-folyó»), a noun that
 * only explains the name stands apart («Washington állam», «Kilimandzsáró régió»), and a foreign name of several
 * words takes «-i» with a hyphen («Bingham Canyon-i bánya»). Asian names are in the Hungarian transcription, as the
 * guide's «Sanghaj» and «Fudzsi» are («Hupej», «Sizuoka», «Sziemreap»); «Kilauea» is written without the macron, as
 * Hungarian writes it. A compass word before a name that already ends in a hyphened common noun is the adjective, with
 * its own hyphen («Északi-Malé-atoll», as AkH. writes «Déli-Shetland-szigetek» and «Északi-Mariana-szigetek»); «Észak-» is
 * for a region with no such noun («Észak-Korea»).
 *
 * Three labels say what the point is rather than translate word for word: «Csernobili atomerőmű» (the guide's; the
 * pin is the plant, not the town), «Garden City kerek szántóföldjei» (centre-pivot fields: «gabonakörök» would be the
 * alien legend) and «Holt-tengeri sólepárlók» (the evaporation ponds). «Washington» is the capital with no «D.C.»:
 * Hungarian names the state «Washington állam», so the bare name is the city. A label may carry a suffix inside
 * itself, because a translator wrote it, but once picked it is a [PLACE] slot like any other (§5.1): no article, and
 * it reads at the head of the headline («Gízai piramisok fölött…»).
 *
 * Sublabels run from the most specific place outward, with commas; the United States is «USA» (§8.3), other
 * countries as Hungarian writes them. A label is set in display headlines, so «51-es körzet»'s number is tied to its
 * noun by a no-break space; no label here has a one-letter word. Chips stay under ~14 characters. Usage stats
 * and shares keep the English label, so nothing here splits a count.
 */
import type en from '../en/places'

const places: typeof en = {
  // The example chips
  area51: { chip: '51-es\u00a0körzet', label: '51-es\u00a0körzet', sublabel: 'Groom Lake, Nevada, USA' },
  centralPark: { chip: 'Central Park', label: 'Central Park', sublabel: 'New York, USA' },
  giza: { chip: 'Gíza', label: 'Gízai piramisok', sublabel: 'Gíza, Egyiptom' },
  // "Lepj meg"
  uluru: { label: 'Uluru', sublabel: 'Északi terület, Ausztrália' },
  palmJumeirah: { label: 'Palm Jumeirah', sublabel: 'Dubaj, Egyesült Arab Emírségek' },
  worldIslands: { label: 'Világ-szigetek', sublabel: 'Dubaj, Egyesült Arab Emírségek' },
  grandCanyon: { label: 'Grand Canyon', sublabel: 'Arizona, USA' },
  meteorCrater: { label: 'Barringer-kráter', sublabel: 'Arizona, USA' },
  lowerManhattan: { label: 'Alsó-Manhattan', sublabel: 'New York, USA' },
  lasVegasStrip: { label: 'Las Vegas Strip', sublabel: 'Nevada, USA' },
  hooverDam: { label: 'Hoover-gát és Mead-tó', sublabel: 'Nevada és Arizona, USA' },
  goldenGate: { label: 'Golden Gate', sublabel: 'San Francisco, USA' },
  kennedySpaceCenter: { label: 'Kennedy Űrközpont', sublabel: 'Florida, USA' },
  washingtonDc: { label: 'Washington', sublabel: 'National Mall, USA' },
  mountStHelens: { label: 'Mount St. Helens', sublabel: 'Washington állam, USA' },
  niagaraFalls: { label: 'Niagara-vízesés', sublabel: 'Ontario, Kanada' },
  panamaCanal: { label: 'Panama-csatorna', sublabel: 'Gatún-zsilipek, Panama' },
  rioDeJaneiro: { label: 'Rio de Janeiro', sublabel: 'Cukorsüveg-hegy és Copacabana, Brazília' },
  paris: { label: 'Párizs', sublabel: 'Île-de-France, Franciaország' },
  venice: { label: 'Velence', sublabel: 'Veneto, Olaszország' },
  vesuvius: { label: 'Vezúv', sublabel: 'Nápoly, Olaszország' },
  istanbul: { label: 'Isztambul', sublabel: 'Boszporusz, Törökország' },
  chernobyl: { label: 'Csernobili atomerőmű', sublabel: 'Kijevi terület, Ukrajna' },
  tableMountain: { label: 'Tábla-hegy', sublabel: 'Fokváros, Dél-afrikai Köztársaság' },
  kilimanjaro: { label: 'Kilimandzsáró', sublabel: 'Kilimandzsáró régió, Tanzánia' },
  everest: { label: 'Mount Everest', sublabel: 'Nepál és Kína' },
  angkorWat: { label: 'Angkorvat', sublabel: 'Sziemreap, Kambodzsa' },
  singapore: { label: 'Szingapúr', sublabel: 'Marina Bay, Szingapúr' },
  hongKong: { label: 'Hongkong', sublabel: 'Victoria-kikötő, Hongkong' },
  tokyo: { label: 'Tokió', sublabel: 'Tokió, Japán' },
  fuji: { label: 'Fudzsi', sublabel: 'Sizuoka, Japán' },
  sydneyHarbour: { label: 'Sydney kikötője', sublabel: 'Sydney, Ausztrália' },
  richat: { label: 'Richat-struktúra', sublabel: 'Szahara, Mauritánia' },
  greatBlueHole: { label: 'Nagy Kék Lyuk', sublabel: 'Lighthouse Reef, Belize' },
  boraBora: { label: 'Bora Bora', sublabel: 'Társaság-szigetek, Francia Polinézia' },
  hardyReef: { label: 'Hardy Reef', sublabel: 'Nagy-korallzátony, Ausztrália' },
  male: { label: 'Malé', sublabel: 'Északi-Malé-atoll, Maldív-szigetek' },
  deadSea: { label: 'Holt-tengeri sólepárlók', sublabel: 'Déli medence, Izrael és Jordánia' },
  binghamCanyon: { label: 'Bingham Canyon-i bánya', sublabel: 'Utah, USA' },
  mountWhaleback: { label: 'Mount Whaleback-i bánya', sublabel: 'Pilbara, Ausztrália' },
  etna: { label: 'Etna', sublabel: 'Szicília, Olaszország' },
  santorini: { label: 'Szantorini', sublabel: 'Kükládok, Görögország' },
  teide: { label: 'Teide', sublabel: 'Tenerife, Spanyolország' },
  kilauea: { label: 'Kilauea', sublabel: 'Hawaii, USA' },
  craterLake: { label: 'Crater-tó', sublabel: 'Oregon, USA' },
  glenCanyonDam: { label: 'Glen Canyon-gát', sublabel: 'Page, Arizona, USA' },
  gardenCity: { label: 'Garden City kerek szántóföldjei', sublabel: 'Kansas, USA' },
  almeria: { label: 'Almeríai üvegházak', sublabel: 'Andalúzia, Spanyolország' },
  gibraltar: { label: 'Gibraltár', sublabel: 'Gibraltári-szoros' },
  suezCanal: { label: 'Szuezi-csatorna', sublabel: 'Iszmáilija, Egyiptom' },
  aswanDam: { label: 'Asszuáni-gát', sublabel: 'Nasszer-tó, Egyiptom' },
  wadiRum: { label: 'Wadi Rum', sublabel: 'Akaba, Jordánia' },
  sossusvlei: { label: 'Sossusvlei', sublabel: 'Namib-sivatag, Namíbia' },
  victoriaFalls: { label: 'Viktória-vízesés', sublabel: 'Zambia és Zimbabwe' },
  threeGorges: { label: 'Három-szurdok-gát', sublabel: 'Hupej, Kína' },
  shanghai: { label: 'Sanghaj', sublabel: 'Huangpu-folyó, Kína' },
  itaipu: { label: 'Itaipú-gát', sublabel: 'Brazília és Paraguay' },
}
export default places
