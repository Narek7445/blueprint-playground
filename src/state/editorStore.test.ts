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


  it('produces when receiving a positive signal through a signal pipe without an adjacent switch', () => {
    const signalBlock = make('signal-block', 'signal-block', -1, 0, { signalLevel: 3 });
    const signalPipe = make('signal-pipe', 'pipe', 0, 0, { pipeType: 'signal', pipeRoute: 'left-right', signalLevel: 0 });
    const generator = make('bit-generator', 'bit-generator', 1, 0, { bitCapacity: 25, bitBuffer: 0 });
    const energySource = make('energy-source', 'energy-generator', 1, 1, { generationSpeed: 0, capacity: 100, energy: 30 });
    useEditorStore.setState({ items: [signalBlock, signalPipe, generator, energySource] });
    useEditorStore.getState().advanceEnergy(1);
    const result = useEditorStore.getState().items;
    expect(result.find(item => item.id === 'bit-generator')?.state.bitBuffer).toBe(1);
    expect(result.find(item => item.id === 'energy-source')?.state.energy).toBe(0);
  });

  it('converts eight input bits into one byte while consuming eight energy', () => {
    const generator = make('byte-generator', 'byte-generator', 0, 0, { bitInput: 8, bitInputCapacity: 200, byteProgress: 0, byteCapacity: 25, currency_bytes: 0 });
    const energy = make('energy', 'energy-generator', 0, 1, { generationSpeed: 0, capacity: 100, energy: 8 });
    useEditorStore.setState({ items: [generator, energy] });
    useEditorStore.getState().advanceEnergy(0.2);
    const result = useEditorStore.getState().items;
    expect(result.find(item => item.id === 'byte-generator')?.state.currency_bytes).toBe(1);
    expect(result.find(item => item.id === 'byte-generator')?.state.bitInput).toBe(0);
    expect(result.find(item => item.id === 'energy')?.state.energy).toBe(0);
  });

  it('receives bits through item pipes before converting them', () => {
    const source = make('source', 'bit-generator', -1, 0, { bitCapacity: 25, bitBuffer: 8 });
    const inputPipe = make('input-pipe', 'pipe', 0, 0, { pipeType: 'item', pipeRoute: 'left-right', transferRate: 40 });
    const generator = make('byte-generator', 'byte-generator', 1, 0, { bitInput: 0, bitInputCapacity: 200, byteProgress: 0, byteCapacity: 25, currency_bytes: 0 });
    const energy = make('energy', 'energy-generator', 1, 1, { generationSpeed: 0, capacity: 100, energy: 8 });
    useEditorStore.setState({ items: [source, inputPipe, generator, energy] });
    useEditorStore.getState().advanceEnergy(0.2);
    const result = useEditorStore.getState().items;
    expect(result.find(item => item.id === 'byte-generator')?.state.bitInput).toBe(8);
    expect(result.find(item => item.id === 'source')?.state.bitBuffer).toBe(0);
    useEditorStore.getState().advanceEnergy(0.2);
    const converted = useEditorStore.getState().items;
    expect(converted.find(item => item.id === 'byte-generator')?.state.currency_bytes).toBe(1);
    expect(converted.find(item => item.id === 'energy')?.state.energy).toBe(0);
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

  it('migrates legacy storage bits before applying capacity changes', () => {
    const storage = make('storage', 'storage', 0, 0, { capacity: 100, bitAmount: 12, currency_bytes: 3 });
    useEditorStore.setState({ items: [storage], selectedId: 'storage', selectedIds: ['storage'] });
    useEditorStore.getState().updateSelectedState({ capacity: 50 });
    const state = useEditorStore.getState().items[0].state;
    expect(state.currency_bits).toBe(12);
    expect(state.currency_bytes).toBe(3);
    expect(state.bitAmount).toBeUndefined();
  });

  it('does not double-count legacy bits when collecting a migrated collector', () => {
    const collector = make('collector', 'collector', 0, 0, { bitAmount: 12, currency_bits: 8, currency_bytes: 3 });
    useEditorStore.setState({ items: [collector] });
    useEditorStore.getState().collectFromNode('collector');
    expect(useEditorStore.getState().currencyBalances).toEqual({ bits: 8, bytes: 3 });
  });

  it('preserves object identity for untouched nodes during simulation ticks', () => {
    const untouchedSwitch = make('switch', 'switch', 5, 5, { enabled: true, value: 1 });
    const generator = make('generator', 'energy-generator', 0, 0, { generationSpeed: 30, capacity: 100, energy: 0 });
    useEditorStore.setState({ items: [untouchedSwitch, generator] });
    useEditorStore.getState().advanceEnergy(0.5);
    const result = useEditorStore.getState().items;
    expect(result.find(item => item.id === 'switch')).toBe(untouchedSwitch);
    expect(result.find(item => item.id === 'generator')).not.toBe(generator);
  });

  it('runs energy generation through the registered item behavior', () => {
    const generator = make('generator', 'energy-generator', 0, 0, { generationSpeed: 30, capacity: 100, energy: 0 });
    useEditorStore.setState({ items: [generator] });
    useEditorStore.getState().advanceEnergy(0.5);
    expect(useEditorStore.getState().items[0].state.energy).toBe(15);
  });

  it('transports legacy storage bits even when the current bits slot is zero', () => {
    const storage = make('source-storage', 'storage', -1, 0, { capacity: 100, currency_bits: 0, bitAmount: 12 });
    const pipe = make('pipe', 'pipe', 0, 0, { pipeType: 'item', pipeRoute: 'left-right', transferRate: 10 });
    const collector = make('collector', 'collector', 1, 0, { currency_bits: 0 });
    useEditorStore.setState({ items: [storage, pipe, collector] });
    useEditorStore.getState().advanceEnergy(1);
    const result = useEditorStore.getState().items;
    expect(result.find(item => item.id === 'source-storage')?.state.currency_bits).toBe(2);
    expect(result.find(item => item.id === 'source-storage')?.state.bitAmount).toBeUndefined();
    expect(result.find(item => item.id === 'collector')?.state.currency_bits).toBe(10);
  });

});


describe('editor history', () => {
  beforeEach(() => {
    while (useEditorStore.getState().canUndo) useEditorStore.getState().undo();
    while (useEditorStore.getState().canRedo) useEditorStore.getState().redo();
    useEditorStore.setState({ items: [], bits: 0, currencyBalances: { bits: 0 }, selectedId: null, selectedIds: [] });
  });

  it('undoes and redoes placement without recording simulation ticks', () => {
    useEditorStore.getState().setActiveItem('switch');
    useEditorStore.getState().placeItem(3, 4);
    const placed = useEditorStore.getState().items[0];
    expect(useEditorStore.getState().canUndo).toBe(true);
    useEditorStore.getState().advanceEnergy(0.1);
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().items).toHaveLength(0);
    expect(useEditorStore.getState().canRedo).toBe(true);
    useEditorStore.getState().redo();
    expect(useEditorStore.getState().items[0]).toEqual(placed);
    expect(useEditorStore.getState().canRedo).toBe(false);
  });

  it('records an entire pipe stroke as one undo step', () => {
    useEditorStore.getState().setActiveItem('pipe');
    useEditorStore.getState().placePipePath([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }]);
    expect(useEditorStore.getState().items.length).toBeGreaterThan(0);
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().items).toHaveLength(0);
  });

  it('clears redo history after a new edit', () => {
    useEditorStore.getState().setActiveItem('switch');
    useEditorStore.getState().placeItem(0, 0);
    useEditorStore.getState().undo();
    useEditorStore.getState().placeItem(1, 0);
    expect(useEditorStore.getState().canRedo).toBe(false);
  });
});
