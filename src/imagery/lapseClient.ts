/**
 * `lapseJob(job)`: one of the long time-lapse's jobs (lapseWork.ts) in a worker. A few workers, not one: the frames
 * can only be developed once all of them have been seen, so fifteen are toned at the same moment, and one worker
 * would keep a phone waiting several seconds for that alone. They end when nothing has been asked for a while.
 * Without workers, or when one dies, the job runs on the page.
 */
import { abortReason } from './net'
import type { Job, JobResult } from './lapseWork'

const IDLE_MS = 30_000
const MOST = 3

interface Held {
  w: Worker
  jobs: Map<number, { job: Job; signal?: AbortSignal; resolve: (r: unknown) => void; reject: (e: unknown) => void }>
}
let pool: Held[] = []
let dead = false
let nextId = 1
let idle: ReturnType<typeof setTimeout> | undefined

const here = async (job: Job, signal?: AbortSignal) => (await import('./lapseWork')).doJob(job, signal)

function drop(h: Held) {
  dead = true
  pool = pool.filter((p) => p !== h)
  h.w.terminate()
  for (const j of h.jobs.values()) here(j.job, j.signal).then(j.resolve, j.reject)
  h.jobs.clear()
}

function rest() {
  clearTimeout(idle)
  if (pool.some((h) => h.jobs.size)) return
  idle = setTimeout(() => {
    for (const h of pool) h.w.terminate()
    pool = []
  }, IDLE_MS)
}

/** The least busy worker, a new one while there is room and every other has work. */
function worker(): Held | undefined {
  if (dead || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return undefined
  const free = [...pool].sort((a, b) => a.jobs.size - b.jobs.size)[0]
  const most = Math.max(1, Math.min(MOST, (navigator.hardwareConcurrency || 2) - 1))
  if (free && (!free.jobs.size || pool.length >= most)) return free
  try {
    const w = new Worker(new URL('./lapse.worker.ts', import.meta.url), { type: 'module', name: 'lapse' })
    const h: Held = { w, jobs: new Map() }
    w.onmessage = (ev: MessageEvent<{ id: number; ok?: unknown; name?: string; message?: string }>) => {
      const { id, ok, name, message } = ev.data
      const j = h.jobs.get(id)
      if (!j) return
      h.jobs.delete(id)
      rest()
      if (ok !== undefined) return j.resolve(ok)
      const e = new Error(message)
      e.name = name ?? 'Error'
      j.reject(e)
    }
    w.onerror = (ev) => {
      ev.preventDefault?.()
      drop(h)
    }
    w.onmessageerror = () => drop(h)
    pool.push(h)
    return h
  } catch {
    dead = true
    return undefined
  }
}

export function lapseJob<J extends Job>(job: J, signal?: AbortSignal): Promise<JobResult[J['kind']]> {
  if (signal?.aborted) return Promise.reject(abortReason(signal))
  clearTimeout(idle)
  const h = worker()
  if (!h) return here(job, signal) as Promise<JobResult[J['kind']]>
  return new Promise((resolve, reject) => {
    const id = nextId++
    const onAbort = () => {
      if (!h.jobs.delete(id)) return
      h.w.postMessage({ id, abort: true })
      rest()
      reject(abortReason(signal!))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
    const done = () => signal?.removeEventListener('abort', onAbort)
    h.jobs.set(id, { job, signal, resolve: (r) => (done(), resolve(r as JobResult[J['kind']])), reject: (e) => (done(), reject(e)) })
    h.w.postMessage({ id, job })
  })
}
