/**
 * Keeps the app alive, and its words true, on a page the browser translates (Chrome's "Translate this page").
 *
 * The translator swaps every text node for a <font> element holding the translation. React still holds the text nodes
 * it made: removing one, or placing something before one, threw ("The node to be removed is not a child of this
 * node"), and the whole app gave way to the fault notice. Visitors whose language the site does not speak are offered
 * that translation on arrival: 3 of 42 tabs with a Bulgarian browser had that error in two hours on 2026-12-27, none of
 * 356 others. And a text React changed (a count, "2 / 24") went into the node nobody saw, leaving the old one on screen.
 *
 * So the swaps are watched: a removal takes the translation out, a placement goes before it, and a changed text goes
 * back on the page, where the translator finds it as new. Turning translation off (translate="no") would be simpler,
 * and would take the site away from exactly these readers.
 *
 * Only calls that would have thrown are changed. One whose stand-in is not known does the nearest harmless thing.
 */

/** What stands on the page for a node that was swapped out. */
export type StandIn = (node: Node) => Node | undefined

/** Makes `proto`'s removeChild and insertBefore take a node that was swapped out from under their caller. */
export function tolerateSwappedNodes(proto: Pick<Node, 'removeChild' | 'insertBefore'>, standIn: StandIn): void {
  const { removeChild, insertBefore } = proto
  const under = (parent: Node, node: Node) => {
    const s = standIn(node)
    return s?.parentNode === parent ? s : null
  }
  proto.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (!child || child.parentNode === this) return removeChild.call(this, child) as T
    const s = under(this, child)
    if (s) removeChild.call(this, s)
    return child
  }
  proto.insertBefore = function <T extends Node>(this: Node, node: T, before: Node | null): T {
    return insertBefore.call(this, node, !before || before.parentNode === this ? before : under(this, before)) as T
  }
}

const isFont = (n: Node | null | undefined): n is HTMLElement => n?.nodeName === 'FONT'

/** The <font> a removed text gave way to: put there in the same step, or just beside it in a step of its own. */
export function swappedFor(r: Pick<MutationRecord, 'addedNodes' | 'previousSibling' | 'nextSibling'>): HTMLElement | undefined {
  return [r.addedNodes[0], r.previousSibling, r.nextSibling].find(isFont)
}

export function installPageTranslation(): void {
  const fonts = new WeakMap<Node, HTMLElement>()
  tolerateSwappedNodes(Node.prototype, (n) => fonts.get(n))

  const swaps = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData') {
        // React changed a text that is off the page: it takes its place back from the old translation.
        const font = fonts.get(r.target)
        if (font?.isConnected && !r.target.isConnected) font.replaceWith(r.target)
        continue
      }
      for (const n of r.removedNodes) {
        if (n.nodeType !== Node.TEXT_NODE || n.isConnected) continue
        const font = swappedFor(r)
        if (!font) continue
        fonts.set(n, font)
        swaps.observe(n, { characterData: true })
      }
    }
  })
  // From the start, not from the browser's mark on the page: each browser has its own, and the first texts may be
  // swapped before it shows. Without a translation this only looks through the lists of removed nodes.
  swaps.observe(document.body, { childList: true, subtree: true })
}
