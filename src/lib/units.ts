/**
 * Design units.
 *
 * The Figma pages are drawn on a 1440px canvas. `--s` (set in index.css) is one design
 * pixel: exactly 1px on screens 1440px and wider, shrinking proportionally below that.
 * `u(78)` gives a CSS length equal to 78 design pixels.
 */
export const u = (n: number) => `calc(${n} * var(--s))`
