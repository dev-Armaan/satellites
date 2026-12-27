/** Every three.js element src/globe writes as JSX is on the list the build registers (elements.ts). */
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { GLOBE_ELEMENTS } from './elements'

const SOURCES = import.meta.glob('./*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
/** Names both HTML/SVG and three have: these are the DOM's here (icons, GlobeFallback's figure). */
const DOM = new Set(['line', 'path'])

/** The three.js classes a source file names as lower-case JSX tags, as Fiber reads them (`mesh` → `Mesh`). */
const elementsIn = (src: string) =>
  [...src.matchAll(/<([a-z][A-Za-z0-9]*)[\s/>]/g)]
    .map((m) => m[1])
    .filter((tag) => !DOM.has(tag))
    .map((tag) => tag[0].toUpperCase() + tag.slice(1))
    .filter((name) => name in THREE)

describe('GLOBE_ELEMENTS', () => {
  const used = new Set(Object.values(SOURCES).flatMap(elementsIn))

  it('lists every three.js element the globe renders, and nothing else', () => {
    expect([...used].sort()).toEqual([...GLOBE_ELEMENTS].sort())
  })

  it('would see a new one', () => {
    expect(elementsIn('<instancedMesh args={[g, m, 3]} />')).toEqual(['InstancedMesh'])
  })
})
