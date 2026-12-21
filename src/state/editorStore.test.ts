import { beforeEach, describe, expect, it } from 'vitest';
import '../engine/items/registerDefaults';
import { useEditorStore } from './editorStore';
import type { PlacedItem } from '../engine/types';

const make = (id: string, itemType: string, x: number, y: number, state: PlacedItem['state'] = {}): PlacedItem => ({
  id, itemType, x, y, rotation: 0, state,
});

describe('simulation integration', () => {
  beforeEach(() => useEditorStore.setState({
    items: [], bits: 0, currencyBalances: { bits: 0 }, selectedId: null, selectedIds: [],
  }));

  it('transports buffered bits through a three-way item junction into storage', () => {
    const source = make('source', 'bit-generator', -1, 0, { bitCapacity: 25, bitBuffer: 10 });
    const junction = make('junction', 'pipe', 0, 0, { pipeType: 'item', pipeRoute: 'tee-top', transferRate: 10 });
    const storage = make('storage', 'storage', 1, 0, { capacity: 100, currency_bits: 0 });
    useEditorStore.setState({ items: [source, junction, storage] });
    useEditorStore.getState().advanceEnergy(1);
    const result = useEditorStore.getState().items;
    expect(result.find(item => item.id === 'source')?.state.bitBuffer).toBe(0);
    expect(result.find(item => item.id === 'storage')?.state.currency_bits).toBe(10);
    expect(result.find(item => item.id === 'junction')?.state.flowing).toBe(true);
  });

  it('respects storage capacity when transporting currency', () => {
    const source = make('source', 'bit-generator', -1, 0, { bitCapacity: 25, bitBuffer: 10 });
    const pipe = make('pipe', 'pipe', 0, 0, { pipeType: 'item', pipeRoute: 'left-right', transferRate: 10 });
    const storage = make('storage', 'storage', 1, 0, { capacity: 4, currency_bits: 3 });
    useEditorStore.setState({ items: [source, pipe, storage] });
    useEditorStore.getState().advanceEnergy(1);
    const result = useEditorStore.getState().items;
    expect(result.find(item => item.id === 'source')?.state.bitBuffer).toBe(9);
    expect(result.find(item => item.id === 'storage')?.state.currency_bits).toBe(4);
  });
  it('shares a junction trunk throughput budget across multiple destinations', () => {
    const source = make('source', 'bit-generator', -1, 0, { bitCapacity: 25, bitBuffer: 20 });
    const junction = make('junction', 'pipe', 0, 0, { pipeType: 'item', pipeRoute: 'tee-top', transferRate: 10 });
    const storage = make('storage', 'storage', 1, 0, { capacity: 100, currency_bits: 0 });
    const collector = make('collector', 'collector', 0, 1, { currency_bits: 0 });
    useEditorStore.setState({ items: [source, junction, storage, collector] });
    useEditorStore.getState().advanceEnergy(1);
    const result = useEditorStore.getState().items;
    const stored = Number(result.find(item => item.id === 'storage')?.state.currency_bits ?? 0);
    const collected = Number(result.find(item => item.id === 'collector')?.state.currency_bits ?? 0);
    const remaining = Number(result.find(item => item.id === 'source')?.state.bitBuffer ?? 0);
    expect(stored + collected).toBe(10);
    expect(remaining).toBe(10);
  });

});
