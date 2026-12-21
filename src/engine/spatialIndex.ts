import type { Direction, PlacedItem } from './types';

export type SpatialIndex = Map<string, PlacedItem>;
export const cellKey = (x: number, y: number) => `${x},${y}`;

const VECTORS: Record<Direction, { x: number; y: number }> = {
  0: { x: 0, y: -1 }, 1: { x: 1, y: 0 }, 2: { x: 0, y: 1 }, 3: { x: -1, y: 0 },
};

export function buildSpatialIndex(items: PlacedItem[]): SpatialIndex {
  const index: SpatialIndex = new Map();
  for (const item of items) index.set(cellKey(item.x, item.y), item);
  return index;
}

// Store arrays are immutable between Zustand updates, so their indexes can be safely reused.
const spatialIndexCache = new WeakMap<PlacedItem[], SpatialIndex>();
export function getCachedSpatialIndex(items: PlacedItem[]): SpatialIndex {
  const cached = spatialIndexCache.get(items);
  if (cached) return cached;
  const index = buildSpatialIndex(items);
  spatialIndexCache.set(items, index);
  return index;
}

export function getAt(index: SpatialIndex, x: number, y: number): PlacedItem | undefined {
  return index.get(cellKey(x, y));
}

export function getNeighbor(item: PlacedItem, side: Direction, index: SpatialIndex): PlacedItem | undefined {
  const vector = VECTORS[side];
  return getAt(index, item.x + vector.x, item.y + vector.y);
}

export function getAdjacentItems(item: PlacedItem, index: SpatialIndex): Array<{ side: Direction; item: PlacedItem }> {
  const result: Array<{ side: Direction; item: PlacedItem }> = [];
  for (const side of [0, 1, 2, 3] as Direction[]) {
    const neighbor = getNeighbor(item, side, index);
    if (neighbor) result.push({ side, item: neighbor });
  }
  return result;
}

export function querySpatialBounds(index: SpatialIndex, minX: number, minY: number, maxX: number, maxY: number): PlacedItem[] {
  const result: PlacedItem[] = [];
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
    const item = getAt(index, x, y);
    if (item) result.push(item);
  }
  return result;
}
