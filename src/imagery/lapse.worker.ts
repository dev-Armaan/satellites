/// <reference lib="webworker" />
/**
 * The long time-lapse's work off the main thread (lapseWork.ts says what and why). In: `{ id, job }` or
 * `{ id, abort: true }`; out: `{ id, ok }` or `{ id, name, message }`.
 */
import { doJob, type Job } from './lapseWork'

const ctx = self as unknown as DedicatedWorkerGlobalScope
const inflight = new Map<number, AbortController>()

ctx.onmessage = async (ev: MessageEvent<{ id: number; job?: Job; abort?: true }>) => {
  const { id, job } = ev.data
  if (!job) {
    inflight.get(id)?.abort()
    return
  }
  const ctl = new AbortController()
  inflight.set(id, ctl)
  try {
    ctx.postMessage({ id, ok: await doJob(job, ctl.signal) })
  } catch (err) {
    const e = err as { name?: string; message?: string } | undefined
    ctx.postMessage({ id, name: e?.name ?? 'Error', message: e?.message ?? String(err) })
  } finally {
    inflight.delete(id)
  }
}
