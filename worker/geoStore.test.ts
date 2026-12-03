/**
 * The frame cache's store on Cloudflare: tiles in the bucket when there is one, the two documents in KV, and
 * everything in KV (as before 2026-12) when there is none. worker/geoStore.ts says why.
 */
import { describe, expect, it } from 'vitest'
import { geoStore, type KvNamespace, type TileBucket } from './geoStore.ts'

function kvNamespace() {
  const map = new Map<string, string | Uint8Array>()
  const calls: string[] = []
  const kv = {
    async get(key: string, options: { type: 'text' | 'arrayBuffer'; cacheTtl?: number }) {
      calls.push(`get ${key} ${options.type} ${options.cacheTtl}`)
      const v = map.get(key)
      if (v === undefined) return null
      if (options.type === 'text') return typeof v === 'string' ? v : null
      return typeof v === 'string' ? null : (v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength) as ArrayBuffer)
    },
    async put(key: string, value: string | ArrayBufferView, options?: { expirationTtl?: number }) {
      calls.push(`put ${key} ${options?.expirationTtl ?? 'kept'}`)
      map.set(key, typeof value === 'string' ? value : new Uint8Array(value.buffer, value.byteOffset, value.byteLength))
    },
  } as KvNamespace
  return { kv, map, calls }
}

function tileBucket() {
  const map = new Map<string, Uint8Array>()
  const calls: string[] = []
  const bucket: TileBucket = {
    async get(key) {
      calls.push(`get ${key}`)
      const v = map.get(key)
      return v ? { arrayBuffer: async () => v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength) as ArrayBuffer } : null
    },
    async put(key, value) {
      calls.push(`put ${key}`)
      map.set(key, new Uint8Array(value.buffer, value.byteOffset, value.byteLength))
    },
    async delete(keys) {
      calls.push(`delete ${keys.length}`)
      for (const k of keys) map.delete(k)
    },
  }
  return { bucket, map, calls }
}

const TILE = 't/mtg_fd:rgb_geocolour/2026-12-03T05:20:00Z/3_4'
const bytes = (v: number) => new Uint8Array(8).fill(v)

describe('the frame cache’s store, with a bucket', () => {
  it('keeps a tile in the bucket, with nothing written to KV', async () => {
    const k = kvNamespace()
    const b = tileBucket()
    const store = geoStore(k.kv, b.bucket)
    await store.put(TILE, bytes(7), 3900)
    expect(b.map.get(TILE)).toEqual(bytes(7))
    expect(k.calls).toEqual([])
    expect(new Uint8Array((await store.getBytes(TILE))!)).toEqual(bytes(7))
    // Read from the bucket alone: KV is not asked for a tile the bucket has.
    expect(k.calls).toEqual([])
  })

  it('keeps the two documents in KV, for good and read half a minute old at most', async () => {
    const k = kvNamespace()
    const b = tileBucket()
    const store = geoStore(k.kv, b.bucket)
    await store.put('frames', '{"v":1}')
    expect(await store.getText('frames')).toBe('{"v":1}')
    expect(k.calls).toEqual(['put frames kept', 'get frames text 30'])
    expect(b.calls).toEqual([])
  })

  it('takes tiles out of the bucket when the fill says so', async () => {
    const b = tileBucket()
    const store = geoStore(kvNamespace().kv, b.bucket)
    await store.put(TILE, bytes(7), 3900)
    await store.put(`${TILE}x`, bytes(8), 3900)
    await store.drop!([TILE, 't/never/stored'])
    expect([...b.map.keys()]).toEqual([`${TILE}x`])
    expect(b.calls.at(-1)).toBe('delete 2')
  })

  it('finds in KV a tile stored there before the move, and says null for one that is nowhere', async () => {
    const k = kvNamespace()
    const b = tileBucket()
    k.map.set(TILE, bytes(3))
    const store = geoStore(k.kv, b.bucket)
    expect(new Uint8Array((await store.getBytes(TILE))!)).toEqual(bytes(3))
    expect(await store.getBytes('t/nowhere')).toBeNull()
    expect(b.calls).toEqual([`get ${TILE}`, 'get t/nowhere'])
  })
})

describe('the frame cache’s store, without a bucket', () => {
  it('is KV as it was: a tile with its time to live, read through KV’s hour-long cache, and no removal', async () => {
    const k = kvNamespace()
    const store = geoStore(k.kv)
    await store.put(TILE, bytes(7), 3900)
    await store.put('fill', '{}')
    expect(new Uint8Array((await store.getBytes(TILE))!)).toEqual(bytes(7))
    expect(k.calls).toEqual([`put ${TILE} 3900`, 'put fill kept', `get ${TILE} arrayBuffer 3600`])
    // The fill reads this: no `drop`, so it notes no frame for removal and the tiles expire by themselves.
    expect(store.drop).toBeUndefined()
  })
})
