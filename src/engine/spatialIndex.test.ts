import { describe, expect, it } from 'vitest';
import { buildSpatialIndex, getAdjacentItems, getAt, getNeighbor, querySpatialBounds } from './spatialIndex';
import type { PlacedItem } from './types';

const item = (id: string, x: number, y: number): PlacedItem => ({ id, itemType: 'switch', x, y, rotation: 0, state: {} });

describe('spatial index', () => {
  const items = [item('center', 0, 0), item('right', 1, 0), item('below', 0, 1), item('far', 9, 9)];
  const index = buildSpatialIndex(items);
  it('looks up cells in constant-time map access', () => expect(getAt(index, 1, 0)?.id).toBe('right'));
  it('resolves directional neighbors', () => {
    expect(getNeighbor(items[0], 1, index)?.id).toBe('right');
    expect(getNeighbor(items[0], 2, index)?.id).toBe('below');
    expect(getNeighbor(items[0], 0, index)).toBeUndefined();
  });
  it('returns only occupied adjacent cells', () => expect(getAdjacentItems(items[0], index).map(entry => entry.item.id).sort()).toEqual(['below', 'right']));
  it('queries bounded regions without scanning unrelated cells', () => expect(querySpatialBounds(index, 0, 0, 1, 1).map(entry => entry.id).sort()).toEqual(['below', 'center', 'right']));
  it('reuses an index for the same immutable item array', async () => {
    const { getCachedSpatialIndex } = await import('./spatialIndex');
    expect(getCachedSpatialIndex(items)).toBe(getCachedSpatialIndex(items));
    expect(getCachedSpatialIndex([...items])).not.toBe(getCachedSpatialIndex(items));
  });

});
