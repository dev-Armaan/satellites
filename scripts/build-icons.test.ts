/**
 * The icons browsers ask for by name are files (scripts/build-icons.ts says why that matters), and they are the
 * mark in public/favicon.svg: a changed mark with stale icons fails here.
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ICO_SIZES, PUBLIC, TOUCH_PX, buildIcons, ico } from './build-icons.ts'

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
/** Width and height of a PNG, from its header chunk. */
const pngSize = (png: Uint8Array) => {
  const view = new DataView(png.buffer, png.byteOffset)
  return [view.getUint32(16), view.getUint32(20)]
}

describe('the icons browsers ask for by name', () => {
  it('are in public/, drawn from the favicon as it is now', async () => {
    const built = await buildIcons(await readFile(path.join(PUBLIC, 'favicon.svg'), 'utf8'))
    expect(Object.keys(built).sort()).toEqual(['apple-touch-icon-precomposed.png', 'apple-touch-icon.png', 'favicon.ico'])
    for (const [name, bytes] of Object.entries(built)) {
      const committed = new Uint8Array(await readFile(path.join(PUBLIC, name)))
      expect(committed.length, name).toBe(bytes.length)
      expect(Buffer.from(committed).equals(Buffer.from(bytes)), `${name}: run npx tsx scripts/build-icons.ts`).toBe(true)
    }
  })

  it('gives iOS a 180 px PNG with no transparency to paint black', async () => {
    const png = new Uint8Array(await readFile(path.join(PUBLIC, 'apple-touch-icon.png')))
    expect([...png.subarray(0, 8)]).toEqual(PNG_SIGNATURE)
    expect(pngSize(png)).toEqual([TOUCH_PX, TOUCH_PX])
    // The mark's first element is a full-bleed square of ink: every pixel is covered.
    expect(await readFile(path.join(PUBLIC, 'favicon.svg'), 'utf8')).toMatch(/<svg[^>]*viewBox="0 0 32 32"><rect width="32" height="32" fill="#[0-9A-F]{6}"\/>/)
  })

  it('writes a .ico a browser can walk: a header, an entry a size, each pointing at a PNG', async () => {
    const file = new Uint8Array(await readFile(path.join(PUBLIC, 'favicon.ico')))
    const view = new DataView(file.buffer, file.byteOffset)
    expect([view.getUint16(0, true), view.getUint16(2, true), view.getUint16(4, true)]).toEqual([0, 1, ICO_SIZES.length])
    let end = 6 + 16 * ICO_SIZES.length
    for (const [i, px] of ICO_SIZES.entries()) {
      const entry = 6 + 16 * i
      expect([file[entry], file[entry + 1], view.getUint16(entry + 6, true)]).toEqual([px, px, 32])
      const size = view.getUint32(entry + 8, true)
      const at = view.getUint32(entry + 12, true)
      expect(at).toBe(end)
      const png = file.subarray(at, at + size)
      expect([...png.subarray(0, 8)]).toEqual(PNG_SIGNATURE)
      expect(pngSize(png)).toEqual([px, px])
      end = at + size
    }
    expect(end).toBe(file.length)
  })

  it('lays pictures out one after another', () => {
    const a = new Uint8Array([1, 2, 3])
    const b = new Uint8Array([4, 5])
    const file = ico([
      { px: 16, png: a },
      { px: 32, png: b },
    ])
    expect(file.length).toBe(6 + 32 + 5)
    expect([...file.subarray(38)]).toEqual([1, 2, 3, 4, 5])
  })
})
