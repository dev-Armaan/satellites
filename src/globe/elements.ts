/**
 * The three.js classes the scene writes as JSX (`<mesh>`, `<group>`, `<points>`; `<primitive>` is Fiber's own). The build
 * registers only these with React Three Fiber (vite.config.ts leanCanvas), which leaves the rest of three out of the
 * globe's chunk. A new element in src/globe goes on this list, or it throws in production only: elements.test.ts checks.
 * Imports nothing: vite.config.ts reads it.
 */
export const GLOBE_ELEMENTS = ['Group', 'Mesh', 'Points'] as const
