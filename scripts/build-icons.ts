/**
 * Build the icons browsers ask for by name, from public/favicon.svg: public/favicon.ico and the two Apple touch icons.
 *
 * Why they exist: the page names only the SVG icon, but Safari and most crawlers ask for `/favicon.ico` whatever the
 * page says, and iOS asks for `/apple-touch-icon.png` and `/apple-touch-icon-precomposed.png` when a link is shared
 * or saved to the home screen. None of the three was a file, and a request no file matches runs the Worker
 * (wrangler.jsonc): about 20,000 Worker requests a day for a 404 each, 50,000 to 100,000 on the busiest days
 * (2026-11-26, 2026-12-01), all counted against the plan's requests. As files they are served without the Worker,
 * and a phone's home screen shows the mark instead of a screenshot of the page.
 *
 * The mark is drawn full-bleed on ink, so the touch icon needs no padding or background of its own (iOS rounds the
 * corners itself and would paint transparency black). The .ico holds PNG pictures (16, 32 and 48 px), which every
 * browser that reads .ico has accepted for over a decade; resvg draws them, as it draws the share cards, so a rebuild
 * gives the same bytes on any machine.
 *
 *   npx tsx scripts/build-icons.ts           # (re)write the three files
 *
 * scripts/build-icons.test.ts checks the committed files against `buildIcons()`: change favicon.svg, then run this.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Resvg, initWasm } from '@resvg/resvg-wasm'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const PUBLIC = path.join(ROOT, 'public')

/** The side iOS asks for on every current phone and tablet (it scales down for the smaller slots). */
export const TOUCH_PX = 180
/** The sizes a .ico is read at: a tab, a high-density tab or bookmark, a Windows shortcut. */
export const ICO_SIZES = [16, 32, 48] as const

let ready: Promise<void> | null = null

/** resvg's WebAssembly, once per process (it refuses a second start). */
function init(): Promise<void> {
  ready ??= readFile(createRequire(import.meta.url).resolve('@resvg/resvg-wasm/index_bg.wasm')).then((bytes) => initWasm(bytes))
  return ready
}

/** The mark as a square PNG, `px` on a side. */
export async function markPng(svg: string, px: number): Promise<Uint8Array> {
  await init()
  const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: px } })
  const image = resvg.render()
  try {
    return image.asPng()
  } finally {
    image.free()
    resvg.free()
  }
}

/**
 * A .ico of PNG pictures: the 6-byte header, one 16-byte entry a picture (side, 32 bits a pixel, where its bytes
 * are), then the PNG files themselves.
 */
export function ico(pictures: readonly { px: number; png: Uint8Array }[]): Uint8Array {
  const head = 6 + 16 * pictures.length
  const out = new Uint8Array(head + pictures.reduce((n, p) => n + p.png.length, 0))
  const view = new DataView(out.buffer)
  view.setUint16(2, 1, true) // an icon, not a cursor
  view.setUint16(4, pictures.length, true)
  let at = head
  for (const [i, { px, png }] of pictures.entries()) {
    const entry = 6 + 16 * i
    out[entry] = px // 0 would mean 256
    out[entry + 1] = px
    view.setUint16(entry + 4, 1, true) // colour planes
    view.setUint16(entry + 6, 32, true) // bits a pixel
    view.setUint32(entry + 8, png.length, true)
    view.setUint32(entry + 12, at, true)
    out.set(png, at)
    at += png.length
  }
  return out
}

/** Every generated file, by its name in public/. The precomposed icon is the same picture: iOS asks for both. */
export async function buildIcons(svg: string): Promise<Record<string, Uint8Array>> {
  const touch = await markPng(svg, TOUCH_PX)
  const pictures = []
  for (const px of ICO_SIZES) pictures.push({ px, png: await markPng(svg, px) })
  return { 'favicon.ico': ico(pictures), 'apple-touch-icon.png': touch, 'apple-touch-icon-precomposed.png': touch }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = await buildIcons(await readFile(path.join(PUBLIC, 'favicon.svg'), 'utf8'))
  for (const [name, bytes] of Object.entries(files)) {
    await writeFile(path.join(PUBLIC, name), bytes)
    console.log(`public/${name}  ${bytes.length} bytes`)
  }
}
