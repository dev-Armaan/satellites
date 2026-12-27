# Watched: architecture and module contracts

**Product:** enter a place → see every satellite that passed over it in the last 7 days, with the real
images they took. A 3D globe shows the real sun, the real catalog (~17k objects), and each pass replayed.

Stack: Vite 8 + React 19 + TypeScript 7 (`tsc -b`) + three.js 0.187 via @react-three/fiber 9 / drei 10 /
postprocessing. State: zustand (`src/state/store.ts`). Orbits: satellite.js 7 (SGP4). Hosting: a Cloudflare
Worker (static files + the `api/` handlers). DB: Supabase (RPC-only access, publishable key).

Read first: `docs/DESIGN.md` (non-negotiable art direction), `src/types.ts` (shared contracts),
`src/lib/geo.ts` (frame conventions), `src/state/store.ts` (app state), `src/ui/system/*` (primitives).

## Data sources (all verified working, CORS `*`)

| what | endpoint | notes |
|---|---|---|
| Orbit catalog | `/data/catalog.json` (built by `.github/workflows/catalog.yml` from CelesTrak) | `CatalogFile` with `CatalogRow`s, ~16.9k rows, 2.4 MB (0.8 MB gz) |
| Sentinel-2 + Landsat search | `GET https://planetarycomputer.microsoft.com/api/stac/v1/search?…` (the search body as a query string: a GET needs no CORS preflight, which PC never lets the browser remember; POST only if the GET form is refused, `stac.ts searchPage`) | collections `sentinel-2-l2a`, `landsat-c2-l2`; `intersects` Point; `datetime` range; props `platform` (`Sentinel-2A/B/C`, `landsat-8/9`), `eo:cloud_cover`, `view:sun_elevation` |
| Sentinel-1 radar search | the same GET search, collection `sentinel-1-rtc` (`stac.ts searchRadar`) | RTC gamma0 backscatter on a UTM grid, 10 m spacing; props `platform` (`sentinel-1a/c/d`), `sar:polarizations`, `proj:epsg`. Published ~6–12 h after capture. A search of its own, never awaited: `engine/report.ts` matches whatever it has returned when the partial or final report is built (it answers with the Sentinel-2 / Landsat search, ~1.3 s in, long before the 2.5 s budget), else the radar passes stay `could` |
| Radar crops | `…/item/bbox/…?collection=sentinel-1-rtc&item=…&assets=vv&asset_as_band=true&expression=where(vv>0.001,10*log10(vv),-30)&rescale=-32.5,5&resampling=average` (`imagery/radar.ts radarCropUrl`; HH where a scene has no VV) | On the place's grid like Sentinel-2's (10 m lattice); the card is 20 km at 1000 px = 20 m, the radar's own resolution, each pixel the mean of 2 × 2 in linear power (also calms speckle). 8-bit decibels, 0 = no data; never shown as it comes: the pixels worker (`fetchTonedHere` → `radarTone.ts`) stretches each image from its 1st to 99.6th percentile (≥ 16 dB) onto the ink→ice ramp. No sharper layer, no cloud check; never the cover |
| NISAR radar search | `GET https://cmr.earthdata.nasa.gov/search/granules.json?short_name=NISAR_L2_GCOV_V1&point={lon},{lat}&temporal=…` (`imagery/nisar.ts searchNisar`; ~5 kB, CORS `*`, no login) | When NISAR passed and in how many polarisations (from the granule's name). A granule's outline is wider than its image, so each day is then looked at in ONE pre-cut GIBS tile (`gibsTiles.ts NISAR_TILES`), never a WMS render. A search of its own, never awaited, as Sentinel-1's; it usually answers 0.1–0.5 s after the final report, which it then patches. Two passes on one UTC day: neither is claimed (the picture is a day's). Published 1–5 days after the pass |
| NISAR crops | GIBS WMS, layer `NISAR_L2_Geocoded_Polarimetric_Covariance`, JPEG, `TIME={UTC day}`, with `#dual` or `#single` on the URL (never sent) saying which channel holds the echo (`api/_lib/radar.ts nisarCropUrlAt`, `toneNisar`) | 20 km at 1000 px, in lon/lat; red is HH or VV in two polarisations, the brightness in one; stretched and drawn on Sentinel-1's ramp |
| Crops (server-rendered) | `GET https://planetarycomputer.microsoft.com/api/data/v1/item/bbox/{minx},{miny},{maxx},{maxy}/{w}x{h}.{jpg,png}?collection=…&item=…&…` | One recipe for every renderer, `api/_lib/toneRender.ts` `pcRenderQuery`: surface reflectance (S2 `B04/B03/B02`, Landsat `red/green/blue`), `asset_as_band=true&expression=sqrt(where(B04>1000,B04-1000,0));…&rescale=0,100` (square root of reflectance 0…1; S2 offset 1000 from processing baseline 04.00, i.e. products generated from 25 Jan 2022, else 0; Landsat `…>7272.727…&rescale=0,190.693`), Geometry (`api/_lib/toneRender.ts` `pcCropUrlAt`): every Sentinel-2 / Landsat photo of a place is cut on ONE grid, the place's (`placeGrid`: the UTM zone of the place rounded to 0.01°, as MGRS draws it, Norway and Svalbard exceptions included; S2 in 326zz/327zz by hemisphere on the 10 m lattice, Landsat in 326zz on 30 m corners at 15 m, as Collection 2 delivers it): `coord_crs=EPSG:{zone}&dst_crs=` the same, the bbox in grid metres snapped to that lattice (`nativeBox`). It depends on the place only, so app, share card and server build the same URL with nothing to look up, and swiping between photos never turns the ground. The overflight's scene ON that grid is preferred (`stac.ts dedupeCandidates`, when the whole photo lies in it): PC then copies the archive's pixels 1:1 with no warp (`reproject=lanczos` is a no-op there, measured byte-identical): S2 photo 1000 px = 10 km, card 630 px = 6.3 km; Landsat 500 native px shown at 1000 and the card 315 at 630 (`resampling=lanczos`, an exact 2× on the grid; thumbnails 112 px likewise). A scene of the neighbouring zone (a place near a zone edge that only it covers well), or Landsat over Antarctica (EPSG:3031), is warped onto the place's grid with Lanczos. Up is grid north (true north is the meridian convergence away: under 3° in a standard 6° zone, up to 5.4° in south-west Norway's zone 32 and 6.0° in Svalbard's 12°-wide zones, `api/_lib/utm.ts`, Krüger series, checked against PROJ); the place is within ½ native pixel of the centre (≤ ~1 px within metres of a 0.01° line; the lightbox draws its reticle at `placeOffset`). Places beyond 80° S / 84° N and the globe's decals (mapped on the sphere in lon/lat) stay geographic: lon/lat bbox, `reproject=lanczos` (the default nearest warp leaves stair-steps). Never shown as it comes: toned first (see below). Native: ~0.4 s (112 px) … 1.3–1.6 s (1000; the lon/lat Lanczos 1024 was 2.0–2.5 s) |
| Cloud mask (spot, clear share, tone) | `GET …/api/data/v1/item/bbox/{box}/64x64.npy?collection=…&item=…&assets=SCL` (Landsat `assets=qa_pixel`) | `api/_lib/toneRender.ts` `maskUrl`: the photo's square (S2 ±5 km, Landsat ±7.5 km) around the place ROUNDED to 0.01°, always in lon/lat (PC's warp takes each cell's centre class; a read on the scene's own grid decimates without a warp and samples each cell ½ cell north-west, measured against the COG), raw classes + validity band; crops on a UTM grid read it through lat/lon (`tone.ts toMaskCrs`, an 8 × 8 lattice of exact projections, ≤ 0.2 m). SCL 8, 9 = cloud, 10 = thin cirrus, 3 = cloud shadow. One request per capture and place serves the spot check (1 km majority at the exact place), the clear share for the lead ranking and the photo's white point. ~0.5–1 s |
| Fallback S2 search | `GET https://earth-search.aws.element84.com/v1/search?…` (same transport), collection `sentinel-2-c1-l2a` | assets `visual` = 8-bit RGB COG (range requests OK) |
| Weather imagery | NASA GIBS WMS `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS={layer}&STYLES=&FORMAT=image/jpeg&CRS=EPSG:4326&BBOX={minLat},{minLon},{maxLat},{maxLon}&WIDTH=&HEIGHT=&TIME={YYYY-MM-DD or ISO}` | layers: `VIIRS_NOAA20_CorrectedReflectance_TrueColor`, `VIIRS_NOAA21_…`, `VIIRS_SNPP_…`, `MODIS_Terra_…`, `MODIS_Aqua_…` (daily); `GOES-East_ABI_GeoColor`, `GOES-West_ABI_GeoColor` (10 min), `Himawari_AHI_Band3_Red_Visible_1km`, and at night `Himawari_AHI_Band13_Clean_Infrared` (its colour-coded cold tops redrawn in grey, `src/imagery/infrared.ts`). **Note the BBOX axis order for EPSG:4326 in WMS 1.3.0 is lat,lon** |
| Weather checks | NASA GIBS pre-cut tiles `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/{layer}/default/{YYYY-MM-DD}/GoogleMapsCompatible_Level9/{z}/{row}/{col}.jpg` (`src/imagery/gibsTiles.ts`) | "Does this daily mosaic have pixels at the place?", asked ~35 times a search: the one 256 px web-mercator tile that holds the place (zoom 4–6: a pixel of 1.25–2.5 km), read only in the window within 30 km of it. ~16 kB and ~0.3 s each; a day with no image is a 404, a tile empty at the place is black. Never a WMS render: GIBS renders those on demand and could not keep up with them (2026-11-12, 250 searches a minute: WMS answers went from 0.5 s to 5–45 s and a search's weather photos from 32 to 4). WMS is for the pictures that are shown, and for the probe past 85° of latitude, where the tile grid ends |
| Meteosat frames | Small pictures (≤ 176 px) and the frame list: the site's own cache, `/api/geo?layer={layer}&time={ISO}&lat=&lon=&px=` and `/api/geo-frames` (`api/geo.ts`, `api/geo-frames.ts`). The Cloudflare Worker fetches each frame once from EUMETSAT, on a timer, as four 2048 px pieces (`api/_lib/geoFill.ts`: under one request a minute per layer, whatever the traffic; EUMETSAT asked for this on 2026-11-17) and keeps it an hour as raw tiles in an R2 bucket, which it empties of each frame it is done with (the list of frames is in Workers KV: `worker/geoStore.ts`). Larger pictures (an opened frame's 1024 px card, in the panel and on the globe, asked once; a STORED share's card, asked once per cache entry, `api/og.tsx`; a card drawn from its address alone never asks): EUMETSAT EUMETView WMS `https://view.eumetsat.int/geoserver/wms?service=WMS&version=1.3.0&request=GetMap&layers={layer}&styles=&format=image/jpeg&crs=EPSG:4326&bbox={minLat},{minLon},{maxLat},{maxLon}&width=&height=&bgcolor=0x000000&time={ISO}` | layers: `mtg_fd:rgb_geocolour` (Meteosat-12, 10 min), `msg_iodc:rgb_naturalenhncd` and `msg_iodc:ir108` (Meteosat-9, 15 min). Only listed frame times are asked for; no data is black from both; the app never turns to EUMETView when the cache does not answer (`src/imagery/eumetsat.ts`) |
| Places, offline | ~316,000 places: towns of 500+, states, countries and notable features. `/places/<version>/s/<prefix>.txt` (search: names starting with those letters, ≤ 800 a file), `/l.txt` (landmarks, `scripts/landmarks.ts` plus the landing's places) and `/t/<tile>.txt` (towns in a 5° tile, or its quarters, for pins); a search goes to the network only with < 3 matches and none exact (~2% of searches), built from GeoNames by `scripts/build-places.ts`, cached as immutable | lines `name\|lat\|lon\|cc\|admin1\|p\|kind\|ascii` (`src/imagery/localPlaces.ts`) |
| Geocoding | `https://photon.komoot.io/api/?q=…&limit=6` and `/reverse?lat=&lon=`; reverse only, when Photon has not answered in 1.2 s: `https://nominatim.openstreetmap.org/reverse?…&format=geocodejson&zoom=10` (≤ 1 request/s); search goes to Open-Meteo first, Photon when Open-Meteo is slow (1.2 s) or empty: `https://geocoding-api.open-meteo.com/v1/search?name=…` (GeoNames; only results whose name matches; free up to ~10,000 requests a day) | GeoJSON; properties `name, city, state, country, countrycode, osm_value` (Nominatim's under `properties.geocoding`) |
| Time zone | `@photostructure/tz-lookup` (installed) | `tzlookup(lat, lon)` → IANA tz |

## Module ownership (parallel build: only touch files you own)

| module | owner dirs | key exports |
|---|---|---|
| **engine** | `src/engine/**`, `src/sandbox/engine.tsx` | catalog, profiles, propagation, passes, geostationary, report orchestration, GPU element buffer |
| **imagery** | `src/imagery/**`, `src/sandbox/imagery.tsx` | STAC + GIBS captures, crop URLs, spot cloud check, geocoding, tz |
| **globe** | `src/globe/**`, `src/sandbox/globe.tsx` | `<GlobeCanvas/>` and the whole 3D scene |
| **ui-shell** | `src/ui/hud/**`, `src/ui/landing/**`, `src/ui/pages/**`, `src/ui/system/**` (may ADD components), `src/sandbox/shell.tsx` | bezel, corner readouts, hero, search field, about page (the loading screen is index.html + `src/app/bootCurtain.ts`) |
| **ui-results** | `src/ui/results/**`, `src/ui/share/**`, `src/sandbox/results.tsx` | progress readout, results panel, timeline, pass list and detail, pushbroom reveal, share |
| **backend** | `api/**`, `worker/**`, `supabase/**`, `wrangler.jsonc`, `public/_headers`, `src/lib/backend.ts` | DB schema and RPCs, OG share images, share pages, stats, the Cloudflare Worker |
| integrator | `src/app/**`, `src/main.tsx`, `src/types.ts`, `src/state/**`, `src/lib/geo.ts`, `package.json`, `docs/**` | composition |

Rules for parallel work:
- Do not edit files outside your dirs. If you need a contract change (types, store, a new dependency), **do not make it**. Note it in your final report under "Integration requests" and code against a local adapter in your own dir in the meantime.
- Do not run `npm install`. All dependencies are already installed (see package.json).
- Do not use git (no commit, stash or checkout). The integrator commits.
- Typecheck only your files: `npx tsc -p tsconfig.app.json --noEmit 2>&1 | grep "src/<yourdir>"` (others may be mid-edit).
- Dev server: `npx vite --port <your port> --strictPort` (engine 5181, imagery 5182, globe 5183, ui-shell 5184, ui-results 5185, backend 5186), and view `http://localhost:<port>/?sandbox=<name>`. Screenshots: Playwright is preinstalled (`require('playwright')`, `chromium.launch()` needs no options). WebGL in headless Chromium works with `args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']`.
- Your sandbox file must render your module standalone with realistic data (real API calls are fine), and must never be imported by production code.

## Contracts

### engine → `src/engine/index.ts`
```ts
export interface LoadedCatalog { fetchedAt: string; source: string; sats: SatInfo[]; byNorad: Map<number, SatInfo> }
export function loadCatalog(url?: string): Promise<LoadedCatalog>             // singleton, cached; a failed download is tried twice more, then rejects with a CatalogLoadError
export function getSatInfo(norad: number): SatInfo | undefined                  // after loadCatalog
export function propagate(norad: number, ms: number): SatState | null          // main-thread SGP4 for a handful of sats
export interface SatState { lat: number; lon: number; altKm: number; ecef: [number, number, number]; velKmS: number }
export function groundTrack(norad: number, t0: number, t1: number, stepS?: number): TrackPoint[]
export const CATEGORY_INDEX: Record<SatCategory, number>                      // stable small ints for GPU
export interface ElementBuffer {
  count: number
  refEpochMs: number            // shader time origin; pass uTime = (simTime - refEpochMs)/1000
  /** stride 12 floats per sat:
   * [0] a (world units, Earth radii)  [1] e  [2] i (rad)  [3] raan0 (rad)  [4] argp0 (rad)  [5] M0 (rad)
   * [6] n (rad/s)  [7] raanDot (rad/s, J2)  [8] argpDot (rad/s, J2)  [9] epochOffset (s, sat epoch − refEpoch)
   * [10] category index  [11] flags (bit0 = featured/interesting) */
  data: Float32Array
  norad: Int32Array
}
export function buildElementBuffer(cat: LoadedCatalog): ElementBuffer
export function computeReport(place: Place, opts?: ReportOptions): Promise<EngineReport>
// ReportOptions: days, now, signal, budgetMs, and the callbacks
//   onProgress(e)    progress events (many per frame: the controller writes one per frame)
//   onArchive(caps, all)  the Sentinel-2/Landsat scenes, as soon as the archive answers: Sentinel-2's alone, then all
//                    (the controller asks for the likely hero's photo, and with all of them the runner-up's)
//   onCoverLikely(c) the clear cover's newest candidate, before its cloud check: its photo is asked for meanwhile
//   onCover(c)       the clear cover (owner D), as soon as it is found; often before the partial report (R-M1)
//   onPartial(r)     everything but the GIBS mosaic matches; sent once more with its clearCover if that is found
//                    before the final report
//   onUpdate(r)      after the final report: background patches (GIBS stragglers, a late clear cover); counts only go up
// EngineReport = Report + notes, partial, timings, coverPending (the week needs a clear cover and it is still being
// checked: a later report carries it or says there is none) and finalDueAt (partial reports: when the final is due)
// Report.lateChecks (final reports, only with onUpdate): GIBS stragglers still probing whose answer could add a photo;
// the UI reads the photo count as "At least K" with the "Verifying weather mosaics" line while it is > 0, and the patch
// that settles the last straggler (pixels, no data, failure or the 20 s cut) has none: the count is final.
export function profileFor(norad: number): SatProfile | undefined
```
The shader must reproduce: ECI position from Kepler + J2 secular drift, then ECI → ECEF via GMST (`src/lib/geo.ts gmst`), then ECEF → world (`ecefToWorld`).
`computeReport` runs pass prediction in Web Worker(s) and calls the imagery module for captures. It must finish in **under 4 s** on a laptop for a 7-day window, streaming `ProgressEvent`s.
The pass-worker pool (`src/engine/pool.ts`) runs hardwareConcurrency − 1 workers, at most 4 on desktops and 2 on phones,
all from ONE fetch of the worker script (a build shares the self-contained bundle through a blob: URL; constructing N
module workers from the script's URL at once fetches it N times).

### imagery → `src/imagery/index.ts`
```ts
export function searchCaptures(place: LatLon, start: number, end: number, signal?: AbortSignal): Promise<Capture[]>   // S2 + Landsat (STAC)
export function weatherCaptures(place: LatLon, passes: Pass[], signal?: AbortSignal): Promise<Capture[]>             // GIBS daily VIIRS/MODIS for daytime weather-leo passes
export function geoImageUrl(collection: CaptureCollection, place: LatLon, ms: number, opts: { halfSizeKm: number; px: number }): string // GOES/Himawari frame at time
export function latestGeoFrame(source: GeoFrameSource, place: LatLon, opts: { halfSizeKm: number; px: number }, o?: { signal?: AbortSignal }): Promise<GeoFrame | null> // a geostationary watcher's newest frame: GOES / Himawari (GIBS), Meteosat (EUMETSAT); says its band (colour, visible, infrared)
export function geoCapture(source: GeoFrameSource, frame: { time: number; layer: string }, place: LatLon, norad?: number): Capture | undefined // that frame as a capture of the report; geoCaptureFromItem(collection, itemId, place) rebuilds a shared one
export function spotCloud(capture: Capture, place: LatLon, signal?: AbortSignal): Promise<'clear' | 'cloud' | 'shadow' | 'unknown'>
export function searchPlaces(q: string, signal?: AbortSignal): Promise<Place[]>
export function reversePlace(lat: number, lon: number, signal?: AbortSignal): Promise<Place>
export function locateMe(): Promise<LatLon>
export function timeZoneAt(lat: number, lon: number): string
export function preloadImage(url: string): Promise<HTMLImageElement>
```
`preloadImage` decodes off the main thread and caches by URL. A Sentinel-2 / Landsat crop (the encoded render above) is
fetched and TONED in the pixels worker before anything shows it (`api/_lib/tone.ts`, owner rules: global edits only,
disclosed on the About page): one curve per capture and place (black point = the ground's darkest 0.5 % of any channel,
at most 0.06 reflectance; white point = the 99.5th percentile of the luminance each ground pixel needs for its brightest
channel to fit once coloured, with the mask's cloud / cirrus / shadow cells left out; gamma putting the median at ~42 %
grey, 48 % for bright scenes, clamped to [0.55, 0.8]; a frame of cloud is exposed for the cloud, white point ≤ 0.85;
a coarse crop with no shared curve yet widens its span by up to ×1.25), applied the same at every pixel: the curve on
luminance, colour ratios ^0.55 over half the black point, saturation ×1.2, out-of-gamut colour pulled towards grey at
constant luma (blown cloud goes white), the JPEG's 8-px grid smoothed in flat areas (steps ≤ 10 levels between flat
sides), then an unsharp mask on luma (σ ≈ 0.6 native px, amount 0.55, threshold 2/255, capped at 16/255; the server's
card plate on the place's grid is sharpened the same, being the same pixels at the same scale as the app's cut; a
lon/lat plate is not). It is measured over the share card's square around the rounded place (which the server's card
crop IS: on the grid, the same native pixels as that square of the app's photo before JPEG encoding; the two JPEGs
differ by ~4/255 on average), on the first crop near native resolution measured WITH its mask, and
reused by the capture's other sizes, so the photo, the lightbox's sharper layer (`lib/photos hiResUrl`: the photo's very box on the place's grid at 2000 px, Sentinel-2 2×, Landsat 4×, Lanczos on the grid; asked for once per photo, only where the photo is shown larger than 1000 device px — `devicePixelRatio` × side > 1100, e.g. a 3× phone or a Retina laptop — or zoomed past 1.3×, never by the gallery or the hero; it takes the curve the photo was shown with, `pixels.ts` magnified view, and crossfades in over it in register); for Landsat 8 / 9 it is instead the photo itself pan-sharpened with the capture's 15 m band: `imagery/panUrl.ts` names it `pansharp:<t>|<card>|<30 m fallback>`, the pixels worker (`fetchPanSharpHere`) tones the card's crop with its shown curve and applies `panSharpen.ts` (SFIM in linear light: colour × pan / pan at 30 m, gain clamped 0.6–1.7) with B08 from `GET /api/pan` (CDSE Sentinel Hub `landsat-ot-l1`, the card's box on its grid at 1000 px = 15 m, the capture's hour; only app-shaped crops accepted, in the one spelling `panQuery` writes, which is also the crop's cache key; a success is edge-cached for a year, so the free 10 000-request quota is spent once per crop; after CDSE refuses, 403 or 429, nothing is asked for 15 minutes); any failure loads the 30 m layer instead, and the lightbox labels say 15 m only while the pan layer shows, the DOM
share card, the downloaded PNG and the server's OG card (`api/_lib/imagery.ts fetchCropPicture`, the same module; a plate
toned without its mask is cached briefly, not as final) agree. Thumbnails and globe decals never ask for a mask of their
own (every crop of a capture at a place names the same lon/lat mask URL). The worker runs the
tone in ~12 ms slices (`toneCropAsync`), so cloud masks and GIBS checks are never stuck behind a photo; a transient HTTP
error on a mask is not kept (the spot check retries). The
element's `src` is a blob: URL of the toned bytes (as for GIBS); `tonedImageBlob(url, { fmt })` gives the bytes
(the globe's decal, "Download image" as PNG). Show the element it resolves with (or a clone): for a NASA
GIBS image its `src` is a blob: URL of the bytes the pixels worker fetched and checked for GIBS's all-black "no data"
answer (I-1: no full-size draw or read-back on the main thread), so a fresh `<img src={url}>` would download it again.

### globe → `src/globe/index.ts`
`export function GlobeCanvas(props: { className?: string; onPinSearch?: (place: Place) => void }): JSX.Element`: a full-bleed canvas that reads the store. It renders:
Earth (real sun), clouds, atmosphere, stars, the whole catalog as GPU points, the place reticle, and the selected pass
(ground track, swath ribbon, satellite with callout, replay-synced), plus a camera director for `store.camera` intents.
Dropped pins (`src/globe/pin.ts`, `PinMarker.tsx`, `PinOverlay.tsx`): a click on the planet (mouse) or a finger held still
for 450 ms (touch, pen; a quick tap stays the satellite pick) drops a bone reticle at that spot in `store.pin`, with a card
that names it (the offline place list's nearest town, else Photon reverse geocoding, hedged to Nominatim when Photon is slow) and an orange arrow that calls `onPinSearch` with a `source: 'pin'` place. Pins
exist in `idle`, `results` and `error`; any search starting clears them; while one is down the overview drift holds still.
`store.dropPinAtCentre()` (the landing's touch chip) drops one at the middle of the planet's disc.
Store writes: `globeReady`, `hoveredNorad`, `simTime`, `cameraFlight`, `dayMapSharp`, `pin`, `pinReady`. It sets `globeReady` once first textures are on screen, and
`dayMapSharp` once, when the first day-map upgrade above the boot level (2k on the phone tier, 4k on the desktop tier) has been
fully uploaded and swapped in, or at first light when the tier plan has no such step. `reset()` does not clear `dayMapSharp`.
It must also accept the engine's `ElementBuffer` (loaded internally via `loadCatalog` + `buildElementBuffer`).

### ui-shell → `src/ui/hud/index.ts`, `src/ui/landing/index.ts`, `src/ui/pages/index.ts`
`<Hud/>` (bezel plus corner readouts, always mounted; its lines enter when boot ends), `<Landing onSubmit={(place: Place) => void}/>` (phase `idle` / `locating`), `<AboutPage onClose/>`.

### The loading screen (integrator: `index.html`, `src/app/bootCurtain.ts`, `src/app/Main.tsx`)
The only loading screen is static HTML: `index.html`'s `#boot-static`, the serif wordmark centred on ink with a breathing
full stop, painted before any script runs (DESIGN §10). React never renders a boot screen. Contract:
- `<html data-boot>` is set in index.html and stays until the curtain lands. While it is there the HUD keeps its own
  wordmark (`[data-hud-wordmark]`) hidden (`visibility: hidden`), and its lines sit settled under the ink.
- Main calls `exitBootCurtain()` in the layout effect of the commit where the phase leaves `boot` (landing, computing
  panel, or fault notice), before that commit paints. It measures the HUD's wordmark and glides the centred one onto it
  (transform only, 760 ms), fades the ink (opacity, 120 → 680 ms), then in one task removes `data-boot` and
  `#boot-static`: the HUD's wordmark appears on the very pixels the glide landed on. Reduced motion: a 200 ms fade.
  If the HUD's wordmark can't be measured, it is shown at once and the centred one fades with the ink.
- `dropBootCurtain()` removes it immediately (dev sandboxes). Nothing may set the phase back to `boot` after it has
  left: a retry of the catalog (controller `retryCatalog`) loads it behind the fault notice instead.
  The controller asks for it again by itself (6 s, 20 s and 60 s after the notice appeared, and when the browser comes back
  online), so the landing returns without the button.
- The HUD's other lines and the landing's headline wipe in under the fading ink on CSS time (`<Reveal>` is a CSS
  animation whose delay is set at mount), from the curtain's first frame: a busy main thread can drop frames of them but
  never pushes their start back. The HUD's version and About lines start at 780 / 820 ms, after the 760 ms glide.
- Boot leaves no sooner than 650 ms after navigation start and once the globe's first light and the first faces are
  in, waiting at most 12 s for first light and 4 s more for the faces once the script runs (the script's own download
  comes first: measured on a 40 KB/s link, the wordmark held ~19 s, its "Slow connection" line from 6 s); deep and
  share links wait up to 1.5 s more for the sharp day map (R2K2).

### Overlays over the globe: `<html data-overlay>`
A full-screen overlay that covers the globe sets `document.documentElement.dataset.overlay` to `'lightbox'`, `'about'`,
`'share'` or `'timelapse'` while it is open, and deletes it as soon as its close animation STARTS (so the globe renders a fresh frame
behind the exit). The globe owns the reader (R3-16): while the attribute is set it pauses (or drops to ≤ 2 fps), and it
renders a fresh frame in the same frame the attribute goes, with no stale frame or flash. Writers: the Lightbox, the
About page and the time-lapse (each restores an earlier `'lightbox'` value on close), and the share sheet on stacked layouts only (the
desktop and landscape-phone share dialogs leave the globe visible around them, so they don't set it).

### UI entrance → globe frame: `watched:ui-entrance` (`src/lib/uiEvents.ts`)
The results panel's handoff dispatches this window event from its commit's layout effect (with `holdMotion(900)`). On
the phone tier the globe skips its composer render in the next frame (the canvas keeps its last image), so the
browser's style / layout / paint of the new panel and the globe's draw are two tasks, not one long one (U-1).

### Renders read the cached viewport (`src/ui/system/viewport.ts`)
Components never read `window.innerHeight` (or a safe-area inset) during a render: that forces a synchronous layout
of whatever the last commit mounted (114 ms at 4× CPU on a phone). `useViewportHeight()` / `viewportHeight()` and
`safeAreaTop()` / `safeAreaSides()` are cached, updated once per frame on window and visual-viewport resizes.

### ui-results → `src/ui/results/index.ts`, `src/ui/share/index.ts`
`<ComputingReadout/>` (phase `computing`; reads `store.progress`), `<ResultsView/>` (phase `results`; reads `store.report`; drives `selectPass`, `camera`, `timeMode`/`simTime` for replay), `<ShareSheet pass={Pass} report={Report} onClose/>` (`kind="summary"` with no pass: the week; `from`: which Share opened it, recorded with its events). Share is offered at the end of the headline's second line (the week), in the photo viewer and in the pass view; the sheet is mounted on `<body>` so it paints over the viewer.

`prewarmResultsModel(report: Report): void`, exported from `src/ui/results/index.ts`: builds and caches the
`ResultsModel` for that `Report` object. The controller calls it in idle time, and only through a dynamic
`import('@/ui/results')` (never a static import, so the results chunk stays out of the boot bundle).

Phone results arrival: the overview's pass list mounts on the final report (a partial one waits, at most 8 s, with a
"Checking the archives" line under 02 / PASSES), so verified mosaics never re-sort rows under the reader; short
landscape phones (the dock, ≤ 540 px tall) set the summary in two columns, the photo beside the words. The sheet header
keeps its computing form until the overview swaps in (one headline entrance, one sheet glide), and a view change moves
the sheet to the incoming view's snap in the same beat as the outgoing view fades (the last measured snaps of that kind
of view; a pass view's flight snap is estimated the first time). The Sheet draws its body below the overlaid header
from the header's ResizeObserver (no forced layout): a header that grows over the same content glides the body 240 ms;
a swapped view is placed at once.

### backend
- `supabase/migrations/*.sql`: tables `shares` and the usage events with their rollups (raw events and tabs in hourly partitions, dropped after 48 hours or past a 120 MB budget: 0037; the admin page's
  health line reads `admin_health`, 0038; the Worker copies the kept tables nightly to the private R2 bucket `BACKUPS`
  through 0039's key-checked functions, `worker/backup.ts`, restored with `scripts/backup-restore.ts`; the tabs' events
  reach `log_events_many`, 0040, through one Durable Object that sends what waits every 10 seconds,
  `worker/eventBuffer.ts` and `eventQueue.ts`, or `log_events` straight from `api/e.ts` without it); RLS on, no direct anon table access; `security definer` RPCs `create_share`, `get_share`, `log_events` and the admin page's. `record_lookup` (a search's place, kept apart from the events) was retired in 0035: it is a no-op until tabs on an older app are gone. `create_share` keeps a capture only from its collection allow-list (latest: 0012, which adds `sentinel-1-rtc`; a radar share's card is the same 12.6 km crop at 20 m, toned on the server with `api/_lib/radar.ts`, the app's tone).
- `src/lib/backend.ts`: browser client wrappers (`createShare`, `getShare`) using `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. These must **no-op gracefully** when env vars are missing.
- `api/og.tsx`: 1200×630 share card (satori lays it out, resvg rasterises it: `api/_lib/ogRender.ts`) in the Instrument style. Runtime cards are returned as `image/jpeg`
  (under 250 KB; resvg's pixels encoded with `jpeg-js`, pure JS, with no PNG file in between). `public/og-default.png` stays PNG.
  `api/s.ts`: share page HTML with OG tags that boots the app at `/?s=<id>`.
- `worker/`: the Cloudflare Worker that serves the site. `router.ts` holds the routes (it rewrites `/s/:id`),
  `public/_headers` the static files' headers, and `index.ts` registers the fonts and WebAssembly the card renderer
  needs (`api/_lib/bundled.ts`). Cards, share pages and pan crops are kept in Cloudflare's cache when they say
  `s-maxage`.
- **Share fallback deep link** (used when a share row can't be created): `/?q=<lat>,<lon>&n=<label>&p=<passId>`, plus
  optional pass facts `sat`, `norad`, `verdict`, `t` (ms), `alt` (km), `off` (°), `hdg` (°), `collection`, `item`,
  `cloud` (%), `gsd` (m), `spot`. Coordinates are always rounded to 0.01°. `api/s.ts` unfurls it as the pass card.
  `controller.readUrlTarget` re-centres the 7-day window on `t` when `t` is more than 6 days old.

### Search engines (`src/seo/`, `scripts/build-seo.ts`, `src/lib/placePage.ts`)

The app is one page that computes everything in the browser, so on its own it gives a search engine one title for
every place. `npm run build` therefore ends with `scripts/build-seo.ts`, which writes into `dist/`:

- `place/<slug>.html`, served at `/place/<slug>`: one page for each of about 2,100 well-known places. It is the built
  `index.html` with that place's title, description, canonical link, link-preview card and schema.org `Place` in the
  head, the place itself in a JSON script, and plain text under the app. The app opens it straight on that place
  (`src/app/links.ts`), and the address stays the page's own while that place is on screen.
- `place.html`, served at `/place`: the list of those pages. A document of its own, with no app.
- `sitemap.xml` and `robots.txt`.
- `index.html` again, with the landing's own text under the app.

The rules behind it:

- **The set of pages is closed.** `src/seo/places.ts` chooses it from the offline place list: every curated landmark,
  every city of about half a million people, cities down to about 100,000 in countries where an English page is what
  a search shows, and each country's two largest towns. No page is ever made from a typed address or an `n=` label,
  which would put other people's words in titles on this site.
- **One page a point.** Where the list names one point twice ("Golden Gate Bridge" and the landing's "Golden Gate"),
  the page is the first name's, the one people type (`NAMED_TODAY` holds the exceptions: Uluru, not Ayers Rock). Two
  pages would show the same passes and pictures under two titles, and a search engine keeps one of its choosing.
- **A slug never changes once given.** The largest place of a name keeps the bare slug (`london`); a namesake says
  where it is (`london-ontario`, `valencia-spain`). Loosening a threshold adds pages and renames none.
- **A place page is the app, not a door to it.** Its text says what the visitor is about to see and states no
  count: the week's numbers exist only once the browser has computed them.
- **One address a place.** `index.html` is canonical to `/`, so every `?q=` and `?s=` link points search engines at
  the landing. A place page is canonical to itself, and `src/app/head.ts` keeps the title and the canonical link true
  as the visitor moves on inside the app; it is their only writer once the app runs. In English the title is one
  function (`pageTitle`) for the static page and the app, so a search engine that runs the app reads the sentence
  the file carries.
- **The pages are English; the app on them speaks the visitor's language.** The static head and text are English
  (a crawler runs the app in English too). For a visitor in another language the app names the place and the brand
  in the tab ("Pyramides de Gizeh · Watched": the English sentence is not translated), the landing's title is that
  language's `app.documentTitle`, and a curated place keeps its page's address and canonical link under its
  translated name (`isPagePlace` compares the English one, `canonicalLabel`). There are no per-language addresses
  and so no `hreflang`: a language is a preference (`?hl=`, the switcher), not a page.
- **Every view has one `<h1>`**: the landing's hero, the results headline, an open pass's satellite. A crawler that
  runs the app on a place page reads "In the last 7 days, N satellites watched <place>." as its heading.
- **The text under the app is the page for anyone who gets no app**: a browser with scripts off, and a search
  engine or assistant, which is never given the app at all (`src/lib/reader.ts`, by user agent). A crawler's renderer
  does not wait for a search to finish: Google's took its picture of `/place/paris` at 4.4 s, on the computing panel
  (URL Inspection's live test, 2026-11-21), which has no heading, no sentence about the place and no link. The text
  has all three, states no count, and says the page computes the week in the browser, so it is true whoever reads
  it. For a visitor, React replaces it under the loading screen; `index.html` keeps it `display: none` until then,
  so it is never the page's first content in the speed numbers. Page testers (Lighthouse, headless Chrome) get the
  app: they are there to measure it.
- **A reader's page needs no script.** The Worker hands a search engine or an assistant the landing and each place
  page with the app taken out (`worker/router.ts` `appPage`, `src/seo/readerPage.ts`): no `data-boot`, no loading
  screen, no script but the JSON-LD, no preloads; the head and the text are the file's own. Left to the browser
  (`src/main.tsx`), the text showed only once the app's 28 scripts had loaded. In the place pages' first week more
  than half of what Googlebot fetched was those scripts (268 different ones, renamed by each deploy, and each an
  address Search Console then lists as "Crawled, currently not indexed"), and a page rendered after a deploy that
  removed its scripts was the loading screen (2026-11-23). The build makes a reader's copy of every page it writes
  and fails if it cannot (`scripts/build-seo.ts`).
- **Previews are never indexed.** `/place` and `/place/*` go through the Worker (`worker/router.ts`), which marks
  every host outside `PRODUCTION_HOSTS` noindex; a place with no page answers 404 with the app.
- **`robots.txt` closes nothing.** Link previews fetch their cards from `/api/og`, and X's and Facebook's fetchers
  obey it.
- **A crawler is not a visitor.** The client sends no usage events when the browser names itself as a crawler or a
  page tester (`CRAWLER_RE` in `src/lib/telemetry.ts`). A page tester's run is still a real search against the
  archives; a search engine's no longer is, since it never starts the app.

`index.html` carries the landing's head between `<!-- seo:head -->` markers; it is `headTags(homeMeta())` from
`src/seo/pages.ts`, and a test keeps the two equal. Every deploy rewrites every place page, because each carries
the build's version: about 40 MB of small files for Cloudflare to take.

## App flow (integrator)
`boot` (the wordmark; textures, fonts; the catalog loads in parallel) → `idle` (hero + search over the spinning globe) → `locating` → `computing`
(camera flies to place; progress readouts) → `results` (panel + timeline; selecting a pass frames it and replays the
swath sweep; captured images reveal pushbroom-style) → share.
A link (`?q=`, `/place/<slug>`, `?s=`) goes from `boot` straight to `computing`, and its search does not wait for
that: the engine starts under the loading screen as soon as the globe's code has arrived (a share's when its lookup
has answered too), and `runReport` takes the run over when the curtain lifts (`src/app/engineRun.ts` keeps what it
said meanwhile: the newest partial report, the newest report, each step's progress with its time, so the readout
shows true durations and its clock counts from the search's real start). The dwell and the camera still set the
earliest arrival of the results.
A typed search starts before it is pressed: once a place has been the one Enter would choose for a quarter of a second,
its scene list and its likely lead photo are asked for (`src/app/likelySearch.ts`, `beginArchive` in
`src/engine/report.ts`), and `runReport` takes them over if that place is searched. Nothing else is begun for a guess,
nothing of it is shown or counted, a guess another place replaces is stopped, and there are none under Save-Data or 2G.
URL state: `/?q=<lat>,<lon>&n=<label>` deep-links straight to results; adding `&p=<passId>` and the optional pass facts
(`sat, norad, verdict, t, alt, off, hdg, collection, item, cloud, gsd, spot`; see the share fallback deep link under backend)
opens that pass; `/?s=<shareId>` opens a shared pass.
