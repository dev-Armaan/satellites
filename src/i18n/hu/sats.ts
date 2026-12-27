/**
 * Hungarian blurbs for the satellites (see docs/i18n/hu.md §2.2, §3.7, §4.1, §4.2, §5.2, §6.2, §6.3): the one or two
 * plain sentences under a satellite's name in the pass view, saying what its camera or radar is.
 *
 * Why these forms: the name is the header above, so a blurb either says what the satellite is («Kínai időjárási
 * műhold…», «X-sávú radarműhold…») or names its part with a possessive that points back to it («a műszaki adatait»:
 * the guide's way of naming the satellite again, §5.2). An instrument is named with its owner said: «A műhold VIIRS
 * képalkotója», as the pass sentence above it says (§3.4), and «az AVHRR nevű képalkotója» after a clause that has
 * already said «műhold». A bare «A VIIRS képalkotója» reads as the imager of something called VIIRS. Each blurb is
 * about a known satellite, so the article before an instrument's or a company's name is written by hand here («az
 * AVHRR», «a MERSI», «A Maxar»), as §3.7 allows; no name takes a suffix: where a case is needed, our noun carries it
 * («a TerraSAR-X műholddal», «a Planet cég», «a Copernicus program», which also keeps Planet from reading as a common
 * noun).
 *
 * The words: an imager is «képalkotó», a pixel «képpont» with the size as an adjective on the unit («10 m-es
 * képpont», §4.1), a swath «pásztázási sáv» or «… km széles sáv». A spectral band is «csatorna», never «sáv», so it
 * cannot be read as the swath; a radar band keeps its Latin letter in the established compound («C-sávú», «X-sávú»),
 * and NISAR's two are «frekvenciasáv». "Images" is «felvételt készít» (never «fényképez», §0), "watched" the
 * product's «figyeli», "full disk" «teljes korong», "agile" «gyorsan irányítható» (the glossary's «irányítható
 * kamera»), "tasked" «megrendelésre», with «a kijelölt helyek felé» and no strike word for "targets"; a "product"
 * is what the operator issues («…felvételeit 50 cm-es képpontokkal adják ki»), not «terméket szolgáltat». "Not
 * counted" is ours to say, so it is «nem számoljuk … közé»; "operational" is «operatív», the meteorologists' word. A
 * spotlight mode keeps its name. «Dél-Korea» is how Hungarian names the country. A year is followed by «óta» or by
 * our noun («2000 novembere óta»); Tiangong's «2021-ben» is fixed copy, not a slot, so the suffix is ours to write.
 *
 * Numbers are written the Hungarian way: a decimal comma («1,1 km»), four digits closed («3040 km», §6.2), and a
 * no-break space between a number and its unit or noun. Facts are exactly the English's: nothing is added.
 */
import type en from '../en/sats'

const sats: typeof en = {
  blurb: {
    // ── Open photo archives (Sentinel-2, Landsat) ──
    sentinel2: 'A Copernicus program multispektrális képalkotója: 13\u00a0csatorna, 10\u00a0m-es képpont, 290\u00a0km széles pásztázási sáv.',
    landsat8: 'Operational Land Imager: 30\u00a0m-es színes és 15\u00a0m-es pankromatikus képpont, 185\u00a0km széles pásztázási sávban.',
    landsat9: 'Operational Land Imager 2: 30\u00a0m-es színes és 15\u00a0m-es pankromatikus képpont, 185\u00a0km széles pásztázási sávban.',

    // ── Weather satellites in polar orbit ──
    noaaViirs: 'A műhold VIIRS képalkotója 3040\u00a0km széles sávot pásztáz, és naponta kétszer lefedi az egész bolygót.',
    aqua: 'A műhold MODIS képalkotója 2002 óta figyeli az egész bolygót, egyszerre 2330\u00a0km széles sávban.',
    metop: 'Európai, poláris pályán keringő időjárási műhold; az AVHRR nevű képalkotója 2900\u00a0km széles sávot fed le, 1,1\u00a0km-es képpontokkal.',
    sentinel3: 'A műhold OLCI műszere 21\u00a0csatornán rögzíti a szárazföld és az óceán színét, 1270\u00a0km széles sávban.',
    fengyun3: 'Kínai, poláris pályán keringő időjárási műhold; a MERSI nevű képalkotója 2900\u00a0km széles sávot fed le.',
    fengyun3e: 'Kínai időjárási műhold hajnal–alkony pályán, gyenge fényre érzékeny MERSI képalkotóval.',

    // ── Geostationary weather satellites (each sits over the equator and images the whole disc below it) ──
    goesEast: 'GOES-East: 10\u00a0percenként felvételt készít a teljes korongról, rajta az amerikai kontinenssel.',
    goesWest: 'GOES-West: 10\u00a0percenként felvételt készít a teljes korongról, rajta a Csendes-óceánnal és az amerikai kontinenssel.',
    goes16: 'A korábbi GOES-East; készenléti tartalékként tartják pályán.',
    goes17: 'A korábbi GOES-West; készenléti tartalékként tartják pályán.',
    himawari9: 'Japán időjárási műholdja: 10\u00a0percenként felvételt készít a teljes korongról, rajta Ázsiával és a Csendes-óceánnal.',
    himawari8: 'A Himawari-9 tartaléka.',
    meteosat12: 'Az első harmadik generációs Meteosat (MTG-I1): 10\u00a0percenként felvételt készít Európáról és Afrikáról.',
    meteosat9: 'Az Indiai-óceán térségét fedi le, és 15\u00a0percenként felvételt készít a teljes korongról.',
    meteosatSecondGen: 'Második generációs Meteosat; ennél a helynél nem számoljuk a teljes korongos képalkotók közé.',
    mtgI2: 'A harmadik generációs Meteosat második képalkotó műholdja; az operatív szolgálatot még nem ez látja el.',
    geoKompsat2a: 'Dél-Korea időjárási műholdja: 10\u00a0percenként felvételt készít a teljes korongról.',
    fengyun4b: 'Kína operatív geostacionárius időjárási műholdja: 15\u00a0percenként felvételt készít a teljes korongról.',
    fengyun4a: 'Régebbi kínai geostacionárius képalkotó; nem ezt számoljuk az elsődleges szolgálatnak.',
    fengyun4c: 'A legújabb kínai geostacionárius képalkotó; az operatív szolgálatot még nem ez látja el.',
    insat: 'Indiai időjárási műhold: 30\u00a0percenként felvételt készít a teljes korongról.',
    insat3d: 'Régebbi indiai időjárási műhold; nem számoljuk az operatív képalkotók közé.',
    elektroL: 'Orosz geostacionárius időjárási műhold: 30\u00a0percenként felvételt készít a teljes korongról.',
    elektroL2: 'Régebbi orosz geostacionárius időjárási műhold; nem számoljuk az operatív képalkotók közé.',
    elektroL5: 'A legújabb orosz geostacionárius időjárási műhold; még nem számoljuk az operatívak közé.',

    // ── Commercial and government high-resolution cameras ──
    worldview1: 'Pankromatikus képalkotó 50\u00a0cm-es képpontokkal; a felszíni nyomvonalától messze oldalra is tud nézni.',
    worldview2: 'Nyolccsatornás képalkotó 46\u00a0cm-es pankromatikus képpontokkal.',
    worldview3: 'Képalkotó 31\u00a0cm-es pankromatikus képpontokkal és 16\u00a0spektrális csatornával.',
    geoeye1: 'Képalkotó 41\u00a0cm-es pankromatikus képpontokkal; 2008 óta kering.',
    worldviewLegion: 'A Maxar cég egyik WorldView Legion képalkotója, nagyjából 30\u00a0cm-es képpontokkal.',
    skysat: 'A Planet cég gyorsan irányítható képalkotója, nagyjából 50\u00a0cm-es képpontokkal; megrendelésre fordítják a kijelölt helyek felé.',
    pelican: 'A Planet cég újabb, gyorsan irányítható, nagy felbontású képalkotója.',
    superDove: 'A Planet cég egyik SuperDove CubeSat műholdja; a flotta naponta felvételt készít a Föld szárazföldjeinek nagy részéről, körülbelül 3\u00a0m-es felbontással.',
    blacksky: 'A BlackSky cég gyakran visszatérő képalkotója, nagyjából 1\u00a0m-es vagy kisebb képpontokkal.',
    pleiades: 'Gyorsan irányítható képalkotó; a pankromatikus felvételeit 50\u00a0cm-es képpontokkal adják ki.',
    pleiadesNeo: 'Gyorsan irányítható képalkotó 30\u00a0cm-es natív képpontokkal.',
    spot6: 'Nagy területet lefedő képalkotó 1,5\u00a0m-es pankromatikus képpontokkal és 60\u00a0km széles pásztázási sávval.',
    spot7: 'A SPOT 6 ikertestvére; Azerbajdzsán üzemelteti Azersky néven.',
    kompsat3: 'Dél-koreai képalkotó 70\u00a0cm-es pankromatikus képpontokkal.',
    kompsat3a: 'Dél-koreai képalkotó 55\u00a0cm-es pankromatikus képpontokkal és infravörös csatornával.',
    kompsat7: 'Dél-koreai képalkotó 30\u00a0cm-es pankromatikus képpontokkal.',
    spaceEyeT: 'Dél-koreai képalkotó 25\u00a0cm-es pankromatikus képpontokkal.',
    satellogic: 'A Satellogic cég NewSat képalkotója, nagyjából 1\u00a0m-es vagy kisebb képpontokkal.',
    grus: 'Japán kereskedelmi képalkotó, nagyjából 2,5\u00a0m-es vagy kisebb képpontokkal.',
    cartosat: 'Indiai állami képalkotó méter alatti pankromatikus képpontokkal.',
    iride: 'Az olasz IRIDE földmegfigyelési program kis képalkotó műholdja.',
    jilin1: 'A kínai Jilin-1 kereskedelmi konstelláció tagja, méter alatti felbontású képalkotókkal.',
    superview: 'Kínai kereskedelmi képalkotó, nagyjából 50\u00a0cm-es vagy kisebb képpontokkal.',
    gaofenWideField: 'Kínai állami képalkotó 2\u00a0m-es pankromatikus és 16\u00a0m-es nagy látószögű kamerával.',
    gaofen2: 'Kínai állami képalkotó 80\u00a0cm-es pankromatikus képpontokkal.',
    gaofen7: 'Kínai állami képalkotó sztereó térképezéshez, méter alatti képpontokkal.',
    gaofenOptical: 'Kínai állami nagy felbontású optikai műhold; a műszaki adatait nem teszik közzé.',

    // ── Radar satellites (they see through cloud and at night) ──
    sentinel1: 'A Copernicus program C-sávú radarja, amelynek minden felvételét közzéteszik: 250\u00a0km széles sáv az egyik oldalán, 20\u00a0m-es képpontokkal, felhőn át is, éjjel-nappal.',
    iceye: 'Kis X-sávú radarműhold; megrendelésre felhőn át is tud felvételt készíteni, éjjel-nappal.',
    capella: 'X-sávú radarműhold, nagyjából 50\u00a0cm-es spotlight felvételekkel, éjjel-nappal.',
    umbra: 'X-sávú radarműhold, akár 25\u00a0cm körüli spotlight felvételekkel.',
    japaneseSmallRadar: 'Kis japán X-sávú radarműhold.',
    kompsat5: 'Dél-koreai X-sávú radarműhold 1\u00a0m-es spotlight felvételekkel.',
    terrasarX: 'Német X-sávú radarműhold; 2007 óta készít felvételeket.',
    tandemX: 'Szoros kötelékben repül a TerraSAR-X műholddal, és radarral térképezi fel a Föld domborzatát.',
    cosmoSkymed: 'A COSMO-SkyMed rendszer olasz X-sávú radarműholdja.',
    paz: 'Spanyol X-sávú radarműhold.',
    radarsat2: 'Kanadai C-sávú radarműhold; 2007 óta készít felvételeket.',
    rcm: 'A kanadai RADARSAT Constellation Mission három műholdjának egyike.',
    saocom: 'Argentin L-sávú radarműhold; a talajnedvességet is méri.',
    alos2: 'Japán L-sávú radarműhold; 2014 óta készít felvételeket.',
    alos4: 'Japán L-sávú radarműhold, az ALOS-2 utódja.',
    nisar: 'Két frekvenciasávon működő radar; 242\u00a0km széles pásztázási sávot térképez fel, hogy megmérje, hogyan mozog a felszín.',
    superviewNeo2: 'Kínai kereskedelmi X-sávú radarműhold.',
    gaofen3: 'Kínai állami C-sávú radarműhold.',
    gaofen12: 'Kínai állami radarműhold; a műszaki adatait nem teszik közzé.',

    // ── Crewed space stations ──
    iss: 'A Nemzetközi Űrállomás; 2000 novembere óta folyamatosan van rajta személyzet.',
    tiangong: 'Kína űrállomása; a 2021-ben indított Tianhe központi modul köré épült.',
  },
}
export default sats
