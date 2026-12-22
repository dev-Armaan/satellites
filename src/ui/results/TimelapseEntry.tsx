/**
 * The time-lapse's way in from the results, and the layer that mounts its player.
 *
 * The row sits under the photos: one quiet line that says what it opens. It is offered only where Sentinel-2
 * has photographed the place (a Sentinel-2 capture in this report, or its last clear look): over open ocean there
 * is nothing to play, and a row that leads to "nothing here" is worse than no row.
 *
 * Over the line, the place then and now: its oldest and newest clear Landsat photos (imagery/longLapse.ts), which are
 * the first and last frames of the loop a press opens. Their work begins during the search
 * (app/controller.ts warmPair; owner, 2026-12-22: they came seconds after the results): on a laptop, where the row is
 * in view from the start, photos and all; on a phone only the lists of scenes, and the photos once the row is in view.
 * This row takes over whatever is done by then, or asks for it itself, and the player takes over the pair's.
 *
 * Their frame has its size from the start and keeps it whatever comes, so nothing under it moves. Until they are in it
 * says what it is waiting for (owner, 2026-12-22: an empty frame read as broken): lines still to be read under the
 * sensor's front, as on the player's own waiting screen. Where data is to be saved there is no frame, only the line.
 *
 * The player and the frame selection behind it are a chunk of their own, fetched with the pair or when the time-lapse
 * is opened. A hover or a touch on the row starts the download, so a press usually finds it there.
 */
import { useEffect, useRef, useState, type ComponentType } from 'react'
import enResults from '@/i18n/en/results'
import { useLocale, useMsgs } from '@/i18n/runtime'
import type { Frame } from '@/imagery/timelapse'
import { frugal } from '@/lib/frugal'
import { isStacked } from '@/lib/layout'
import { useTimelapseUi } from '@/state/timelapse'
import type { LatLon } from '@/types'
import { cx, Glyph } from '@/ui/system'
import type { TimelapseProps } from '@/ui/timelapse'
import type { ResultsModel } from './model'
import { placeName } from './placeName'
import s from './TimelapseEntry.module.css'

let chunk: Promise<typeof import('@/ui/timelapse')> | undefined
/** The player's chunk (asked for once; a failed download is asked for again next time). */
export function loadTimelapse() {
  chunk ??= import('@/ui/timelapse')
  chunk.catch(() => (chunk = undefined))
  return chunk
}

/** Sentinel-2 has a photo of this place: the report holds one, or its last clear look is one. */
export function hasTimelapse(model: Pick<ResultsModel, 'report'>): boolean {
  const { captures, clearCover } = model.report
  return clearCover?.collection === 'sentinel-2-l2a' || captures.some((c) => c.collection === 'sentinel-2-l2a')
}

type Pair = { then: Frame; now: Frame }
/** `none`: no old photo good enough; `failed`: the archive did not answer (asked again when the row is next mounted) */
type PairState = Pair | 'waiting' | 'none' | 'failed'

/** The pairs on screen or lately so: a photo never loads twice. The last ones give their pictures back. */
const KEEP_PAIRS = 2
const pairs = new Map<string, Pair | 'none'>()
const keyOf = (p: LatLon) => `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`

function keepPair(key: string, pair: Pair | 'none') {
  pairs.set(key, pair)
  while (pairs.size > KEEP_PAIRS) {
    const [oldest, gone] = pairs.entries().next().value as [string, Pair | 'none']
    pairs.delete(oldest)
    if (gone !== 'none') for (const f of [gone.then, gone.now]) URL.revokeObjectURL(f.src)
  }
}

/** The row must be this much in view before it asks; on a phone for this long, so a swipe past it costs nothing. */
const IN_VIEW = 0.4
const DWELL_MS = 150

function usePair(place: LatLon, el: React.RefObject<HTMLElement | null>, wanted: boolean): PairState {
  const key = keyOf(place)
  const [state, setState] = useState<{ key: string; pair: PairState }>(() => ({ key, pair: pairs.get(key) ?? 'waiting' }))
  useEffect(() => {
    const had = pairs.get(key)
    setState({ key, pair: had ?? 'waiting' })
    if (!wanted || had || !el.current || typeof IntersectionObserver === 'undefined') return
    const ctl = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    const load = async () => {
      watch.disconnect()
      try {
        const pair = (await (await loadTimelapse()).thenAndNow(place, { signal: ctl.signal })) ?? 'none'
        // Decoded before it is shown, so both appear whole and together.
        if (pair !== 'none') {
          await Promise.all(
            [pair.then, pair.now].map((f) => {
              const img = new Image()
              img.src = f.src
              return img.decode().catch(() => undefined)
            }),
          )
        }
        if (pairs.has(key)) {
          if (pair !== 'none') for (const f of [pair.then, pair.now]) URL.revokeObjectURL(f.src)
        } else keepPair(key, pair)
        if (!ctl.signal.aborted) setState({ key, pair: pairs.get(key)! })
      } catch {
        if (!ctl.signal.aborted) setState({ key, pair: 'failed' })
      }
    }
    const watch = new IntersectionObserver(
      ([e]) => {
        clearTimeout(timer)
        if (e.isIntersecting) timer = setTimeout(() => void load(), isStacked(window.innerWidth, window.innerHeight) ? DWELL_MS : 0)
      },
      { threshold: IN_VIEW },
    )
    watch.observe(el.current)
    return () => {
      clearTimeout(timer)
      watch.disconnect()
      ctl.abort()
    }
    // `place` by value: the key holds its coordinates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, wanted])
  return state.key === key ? state.pair : 'waiting'
}

export function TimelapseRow({ model }: { model: ResultsModel }) {
  return hasTimelapse(model) ? <Row place={model.report.place} /> : null
}

function Row({ place }: { place: LatLon }) {
  const m = useMsgs(enResults).timelapse
  const ref = useRef<HTMLButtonElement>(null)
  const [framed] = useState(() => !frugal())
  const pair = usePair(place, ref, framed)
  const shown = typeof pair === 'object' ? pair : undefined
  // A pair already there when the row mounts does not fade in again.
  const [had] = useState(!!shown)
  const warm = () => void loadTimelapse().catch(() => undefined)
  return (
    <button
      ref={ref}
      type="button"
      className={s.row}
      onClick={() => useTimelapseUi.getState().show('results', shown && 'long')}
      onPointerEnter={warm}
      onPointerDown={warm}
      onFocus={warm}
    >
      {framed ? (
        <span className={s.pair}>
          {shown ? (
            [shown.then, shown.now].map((f) => (
              <span key={f.src} className={s.half}>
                <img className={cx(s.picture, !had && s.arrives)} src={f.src} alt="" draggable={false} />
                <span className={s.year}>{f.date.slice(0, 4)}</span>
              </span>
            ))
          ) : pair === 'waiting' ? (
            <span className={s.wait} aria-hidden>
              <span className={s.scan} />
              <span className={s.waitText}>{m.finding}</span>
            </span>
          ) : (
            <span className={s.noEarly}>{pair === 'none' ? m.noEarly : m.noAnswer}</span>
          )}
        </span>
      ) : null}
      <span className={s.line}>
        <span className={s.mark} aria-hidden>
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className={s.text}>
          <span className={s.title}>{m.title}</span>
          <span className={s.sub}>{m.sub}</span>
        </span>
        <Glyph name="arrow-right" size={12} className={s.arrow} />
      </span>
    </button>
  )
}

/** Mounts the player while the time-lapse is open, and opens it for a `?tl=` link once its report is on screen. */
export function TimelapseLayer({ model, mobile }: { model: ResultsModel | undefined; mobile: boolean }) {
  const open = useTimelapseUi((t) => t.open)
  const pending = useTimelapseUi((t) => t.pending)
  const [Player, setPlayer] = useState<ComponentType<TimelapseProps> | null>(null)
  // The place's name is worded in the active language (placeName), so a switch renames it in the player too.
  useLocale()

  useEffect(() => {
    if (!pending || !model) return
    // The link's request belongs to the first report after it; a place with nothing to play just drops it.
    if (hasTimelapse(model)) useTimelapseUi.getState().show('link', pending)
    else useTimelapseUi.getState().request(null)
  }, [pending, model])

  // A new place closes it: the frames on screen would be the last place's.
  const placeKey = model ? `${model.report.place.lat},${model.report.place.lon}` : ''
  useEffect(() => () => useTimelapseUi.getState().close(), [placeKey])

  useEffect(() => {
    if (!open || Player) return
    let alive = true
    loadTimelapse().then(
      (m) => alive && setPlayer(() => m.Timelapse),
      () => alive && useTimelapseUi.getState().close(),
    )
    return () => {
      alive = false
    }
  }, [open, Player])

  if (!open || !model || !Player) return null
  const { place } = model.report
  // `label` as shown, in the active language; canonicalLabel: the place's English name (a curated place's, else its
  // label as it came), which the time-lapse's share link carries (never the sender's language).
  return (
    <Player
      place={{ label: placeName(place), canonicalLabel: place.canonicalLabel ?? place.label, lat: place.lat, lon: place.lon }}
      from={open.from}
      version={open.version}
      mobile={mobile}
      onClose={useTimelapseUi.getState().close}
    />
  )
}
