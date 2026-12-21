import { describe, expect, it } from 'vitest';
import { getNodeVisualStateSignature } from './visualSignature';
import type { PlacedItem } from '../engine/types';

const make = (itemType: string, state: PlacedItem['state']): PlacedItem => ({
  id: 'node', itemType, x: 0, y: 0, rotation: 0, state,
});

describe('node visual signatures', () => {
  it('tracks switch state without serializing unrelated properties', () => {
    const enabled = make('switch', { enabled: true, value: 1 });
    expect(getNodeVisualStateSignature(enabled)).toBe('enabled');
    expect(getNodeVisualStateSignature(make('switch', { enabled: false, value: 0 }))).toBe('disabled');
  });
  it('tracks pipe topology and transport type', () => {
    expect(getNodeVisualStateSignature(make('pipe', { pipeType: 'item', pipeRoute: 'left-right' })))
      .not.toBe(getNodeVisualStateSignature(make('pipe', { pipeType: 'energy', pipeRoute: 'left-right' })));
  });
  it('tracks only the values rendered by storage and battery meters', () => {
    const storage = make('storage', { currency_bits: 5, capacity: 100, legacyFlag: true });
    expect(getNodeVisualStateSignature(storage)).toBe(getNodeVisualStateSignature(make('storage', { currency_bits: 5, capacity: 100 })));
    expect(getNodeVisualStateSignature(storage)).not.toBe(getNodeVisualStateSignature(make('storage', { currency_bits: 6, capacity: 100 })));
    expect(getNodeVisualStateSignature(make('battery', { energy: 10, capacity: 100 })))
      .not.toBe(getNodeVisualStateSignature(make('battery', { energy: 11, capacity: 100 })));
  });
});
