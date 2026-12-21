/** Shared visual tokens for the editor and all placeable items.
 * Keep these values aligned with the CSS custom properties in ui/styles.css.
 */
export const DESIGN = {
  canvas: { background: 0xf7f9fc, grid: 0xe0e6ee, selection: 0x2865a5 },
  item: { surface: 0xffffff, border: 0xcbd5e1, cornerRadius: 10, inset: 4 },
  switch: { enabled: 0x22a06b, disabled: 0x98a2b3, center: 0xffffff, radius: 10, centerRadius: 3 },
} as const;
