/** Shared visual tokens for the editor and all placeable items. */
export const DESIGN = {
  canvas: { background: 0xf7f9fc, grid: 0xe0e6ee, selection: 0x2865a5 },
  switch: {
    enabled: { surface: 0xd9f4e5, border: 0x22a06b, indicator: 0x168653, center: 0xffffff },
    disabled: { surface: 0xe5e9ef, border: 0x98a2b3, indicator: 0x7d899a, center: 0xffffff },
    cornerRadius: 10, inset: 4, radius: 10, centerRadius: 3,
  },
} as const;
