/**
 * Where the Meteosat frame cache is kept on Cloudflare (api/_lib/geoFill.ts GeoStore): its two small documents in
 * Workers KV, its tiles in R2.
 *
 * Why the tiles are not in KV, where the whole cache began: a tile is 786 kB, a day of frames is about 15,000 of them
 * (10 to 12 GB), and each is needed for about an hour. They were written to KV with a time to live, and at any moment
 * about 800 were alive (0.63 GB, counted key by key on 2026-12-03). KV's storage meter said 11.8 to 15 GB all the
 * same, and that is what was billed: $2.50 by the 21st day of the first cycle, on the way to $5 a month, for a store
 * whose first GB is included. Listing the namespace walked 268 empty pages of keys before the first live one: the
 * expired tiles were still there. Cloudflare's documentation says an expired key does not count for billing; the
 * meter's daily figure, summed, was the invoice's figure to three digits.
 *
 * R2 bills the bytes that are there (its day's peak), deletes are free, and the first 10 GB are included. So a tile
 * goes to R2 and the fill takes it out when its frame is done (`drop`), which keeps the bucket near the 0.63 GB that
 * is alive. Its other allowances fit too: about 520,000 writes a month of the million included, about 1.1 million
 * reads of ten million (a tile is read from R2 once an hour per data centre: api/_lib/geoServe.ts keeps it in
 * Cloudflare's cache). A bucket rule that deletes anything a day old is the net under the fill (docs/SELF-HOSTING.md).
 *
 * The two documents (the fill's state and the list of frames) stay in KV: a few kB, overwritten in place, read
 * through KV's own edge cache.
 *
 * Without a bucket (a fork that has not made one, the Worker's versions from before 2026-12) everything is in KV as
 * it was, tiles with their time to live, and there is no `drop`. With one, a tile the bucket does not have is looked
 * for in KV: on the day of the move the frames already listed were there, and a visitor's picture of one must not fail
 * for the hour they had left. That read costs nothing in normal running (every listed tile is in the bucket).
 */
import type { GeoStore } from '../api/_lib/geoFill.js'

/** The parts of a Workers KV namespace the frame cache uses. */
export interface KvNamespace {
  get(key: string, options: { type: 'text'; cacheTtl?: number }): Promise<string | null>
  get(key: string, options: { type: 'arrayBuffer'; cacheTtl?: number }): Promise<ArrayBuffer | null>
  put(key: string, value: string | ArrayBufferView, options?: { expirationTtl?: number }): Promise<void>
}

/** The parts of an R2 bucket the frame cache uses. */
export interface TileBucket {
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>
  put(key: string, value: ArrayBufferView): Promise<unknown>
  /** Up to 1,000 keys a call; a key that is not there is no error. */
  delete(keys: string[]): Promise<void>
}

/**
 * The frame cache's store. The state is read at most 30 seconds old (KV's shortest); a tile never changes, so a
 * data centre's KV keeps the ones it has read for an hour.
 */
export function geoStore(kv: KvNamespace, bucket?: TileBucket): GeoStore {
  const kvBytes = (key: string) => kv.get(key, { type: 'arrayBuffer', cacheTtl: 3600 })
  const getText = (key: string) => kv.get(key, { type: 'text', cacheTtl: 30 })
  if (!bucket) {
    return {
      getText,
      getBytes: kvBytes,
      put: (key, value, ttlSeconds) => kv.put(key, value, ttlSeconds ? { expirationTtl: ttlSeconds } : undefined),
    }
  }
  return {
    getText,
    async getBytes(key) {
      const object = await bucket.get(key)
      return object ? object.arrayBuffer() : kvBytes(key)
    },
    async put(key, value) {
      // A tile is bytes, a document is text: the bucket has no time to live, and `drop` is what ends a tile.
      if (typeof value === 'string') await kv.put(key, value)
      else await bucket.put(key, value)
    },
    drop: (keys) => bucket.delete(keys),
  }
}
