import { describe, expect, it } from 'vitest'
import { swappedFor, tolerateSwappedNodes } from './pageTranslation'

/** Just enough of a DOM node to hold a list of children, and to throw where a browser does. */
class FakeNode {
  parentNode: FakeNode | null = null
  kids: FakeNode[] = []
  constructor(public nodeName: string) {}
  removeChild(c: FakeNode): FakeNode {
    if (c.parentNode !== this) throw new Error('NotFoundError')
    this.kids.splice(this.kids.indexOf(c), 1)
    c.parentNode = null
    return c
  }
  insertBefore(n: FakeNode, before: FakeNode | null): FakeNode {
    if (before && before.parentNode !== this) throw new Error('NotFoundError')
    n.parentNode?.removeChild(n)
    this.kids.splice(before ? this.kids.indexOf(before) : this.kids.length, 0, n)
    n.parentNode = this
    return n
  }
}

function page() {
  class N extends FakeNode {}
  // Own copies, so that each test changes only its own class.
  N.prototype.removeChild = FakeNode.prototype.removeChild
  N.prototype.insertBefore = FakeNode.prototype.insertBefore
  const fonts = new Map<unknown, unknown>()
  tolerateSwappedNodes(N.prototype as unknown as Node, (n) => fonts.get(n) as Node | undefined)
  const [parent, text, font, after] = ['P', '#text', 'FONT', 'B'].map((n) => new N(n))
  parent.insertBefore(font, null)
  parent.insertBefore(after, null)
  return { parent, text, font, after, fonts, make: (n: string) => new N(n) }
}

describe('a page the browser translates', () => {
  it('takes the translation out when its text is removed', () => {
    const { parent, text, font, after, fonts } = page()
    fonts.set(text, font)
    expect(parent.removeChild(text)).toBe(text)
    expect(parent.kids).toEqual([after])
  })

  it('places a node before the translation of the text it was to precede', () => {
    const { parent, text, font, after, fonts, make } = page()
    fonts.set(text, font)
    const added = make('I')
    parent.insertBefore(added, text)
    expect(parent.kids).toEqual([added, font, after])
  })

  it('does not throw for a node whose translation it does not know', () => {
    const { parent, text, font, after, make } = page()
    expect(() => parent.removeChild(text)).not.toThrow()
    const added = make('I')
    parent.insertBefore(added, text)
    expect(parent.kids).toEqual([font, after, added])
  })

  it('leaves every other call as it was', () => {
    const { parent, font, after, make } = page()
    const added = make('I')
    parent.insertBefore(added, after)
    expect(parent.kids).toEqual([font, added, after])
    parent.removeChild(font)
    expect(parent.kids).toEqual([added, after])
  })

  it('finds the translation put in with the removal, or beside it', () => {
    const n = (nodeName: string) => ({ nodeName }) as Node
    const rec = (added: Node[], previousSibling: Node | null, nextSibling: Node | null) =>
      swappedFor({ addedNodes: added as unknown as NodeList, previousSibling, nextSibling })
    const font = n('FONT')
    expect(rec([font], null, null)).toBe(font)
    expect(rec([], font, n('B'))).toBe(font)
    expect(rec([], n('B'), font)).toBe(font)
    expect(rec([], n('B'), null)).toBeUndefined()
  })
})
