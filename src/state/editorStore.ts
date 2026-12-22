import { create } from 'zustand';
import { getItem } from '../engine/registry';
import type { Cell, Direction, ItemId, ItemState, PlacedItem } from '../engine/types';
import { arePipePortsConnected, pipePorts, findPipeRoutes, buildPipePlacementPlan, calculateSignalLevels, PIPE_TYPES } from '../engine/pipes';
import { buildSpatialIndex, getCachedSpatialIndex, getAt, getAdjacentItems, getNeighbor, querySpatialBounds } from '../engine/spatialIndex';
import { getCurrencyAmounts } from '../engine/currency';

interface EditorState {
  items: PlacedItem[]; canUndo: boolean; canRedo: boolean; undo: () => void; redo: () => void; bits: number; currencyBalances: Record<string, number>; pipePreview: Cell[]; setPipePreview: (cells: Cell[]) => void; selectedId: string | null; selectedIds: string[]; activeTool: 'place' | 'select'; activeItemId: ItemId;
  camera: { x: number; y: number; zoom: number };
  placeItem: (x: number, y: number) => void; placePipePath: (cells: Cell[]) => void; selectAt: (x: number, y: number) => void;
  toggleSelectionAt: (x: number, y: number, additive?: boolean) => void;
  selectAll: () => void; selectInRect: (x1: number, y1: number, x2: number, y2: number, additive?: boolean) => void; toggleAt: (x: number, y: number) => void;
  deleteSelected: () => void; rotateSelected: () => void; cycleSelectedPipeType: () => void;
  updateSelectedState: (patch: ItemState) => void; advanceEnergy: (deltaSeconds: number) => void; collectFromNode: (id: string) => void;
  setActiveItem: (id: ItemId) => void; setTool: (tool: 'place' | 'select') => void;
  setCamera: (camera: Partial<EditorState['camera']>) => void; clearSelection: () => void;
}
let nextId = 1;
interface EditorSnapshot { items: PlacedItem[]; bits: number; currencyBalances: Record<string, number> }
const undoStack: EditorSnapshot[] = [];
const redoStack: EditorSnapshot[] = [];
const HISTORY_LIMIT = 100;
const snapshot = (state: EditorState): EditorSnapshot => ({
  items: state.items, bits: state.bits, currencyBalances: state.currencyBalances,
});
export const useEditorStore = create<EditorState>((set, get) => {
  const edit = (updater: (state: EditorState) => Partial<EditorState> | EditorState) => {
    const before = get();
    const next = updater(before);
    if (next === before || (next.items === before.items && next.bits === before.bits && next.currencyBalances === before.currencyBalances)) return;
    undoStack.push(snapshot(before));
    if (undoStack.length > HISTORY_LIMIT) undoStack.shift();
    redoStack.length = 0;
    set({ ...next, canUndo: true, canRedo: false });
  };
  return ({
  items: [], canUndo: false, canRedo: false,
  undo: () => {
    const previous = undoStack.pop();
    if (!previous) return;
    redoStack.push(snapshot(get()));
    set({ ...previous, selectedId: null, selectedIds: [], canUndo: undoStack.length > 0, canRedo: true });
  },
  redo: () => {
    const next = redoStack.pop();
    if (!next) return;
    undoStack.push(snapshot(get()));
    set({ ...next, selectedId: null, selectedIds: [], canUndo: true, canRedo: redoStack.length > 0 });
  },
  bits: 0, currencyBalances: { bits: 0 }, pipePreview: [], setPipePreview: cells => set({ pipePreview: cells }), selectedId: null, selectedIds: [], activeTool: 'place', activeItemId: 'switch', camera: { x: 0, y: 0, zoom: 1 },
  placeItem: (x, y) => {
    const { activeItemId, items } = get(); const def = getItem(activeItemId);
    if (!def || getAt(getCachedSpatialIndex(items), x, y)) return;
    const item: PlacedItem = { id: `item-${nextId++}`, itemType: activeItemId, x, y, rotation: 0, state: { ...def.defaults } };
    edit(() => ({ items: [...items, def.behavior?.onPlace?.(item) ?? item], selectedId: item.id, selectedIds: [item.id] }));
  },
  placePipePath: cells => {
    const { items, activeItemId } = get();
    if (activeItemId !== 'pipe' || !cells.length) return;
    const definition = getItem('pipe');
    const plan = buildPipePlacementPlan(cells, items, String(definition?.defaults.pipeType ?? 'energy'));
    if (!plan.length) return;
    const created = plan.map((entry): PlacedItem => ({
      id: `item-${nextId++}`, itemType: 'pipe', x: entry.x, y: entry.y, rotation: 0,
      state: { ...(definition?.defaults ?? { pipeType: 'energy' }), pipeType: entry.pipeType, pipeRoute: entry.pipeRoute },
    }));
    edit(() => ({ items: [...items, ...created], selectedId: created[created.length - 1].id, selectedIds: [created[created.length - 1].id] }));
  },
  selectAt: (x, y) => { const found = getAt(getCachedSpatialIndex(get().items), x, y); const ids = found ? [found.id] : []; set({ selectedIds: ids, selectedId: ids[0] ?? null }); },
  toggleSelectionAt: (x, y, additive = false) => {
    const found = getAt(getCachedSpatialIndex(get().items), x, y);
    if (!found) { if (!additive) set({ selectedId: null, selectedIds: [] }); return; }
    const current = get().selectedIds;
    const ids = additive
      ? current.includes(found.id) ? current.filter(id => id !== found.id) : [...current, found.id]
      : [found.id];
    set({ selectedIds: ids, selectedId: ids[0] ?? null });
  },
  selectAll: () => { const ids = get().items.map(item => item.id); set({ selectedIds: ids, selectedId: ids[0] ?? null }); },
  selectInRect: (x1, y1, x2, y2, additive = false) => {
    const minX = Math.min(x1, x2), maxX = Math.max(x1, x2), minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
    const found = querySpatialBounds(getCachedSpatialIndex(get().items), minX, minY, maxX, maxY).map(item => item.id);
    const ids = additive ? [...new Set([...get().selectedIds, ...found])] : found;
    set({ selectedIds: ids, selectedId: ids[0] ?? null });
  },
  toggleAt: (x, y) => {
    const found = getAt(getCachedSpatialIndex(get().items), x, y);
    if (!found) { set({ selectedId: null, selectedIds: [] }); return; }
    if (found.itemType !== 'switch') { set({ selectedId: found.id, selectedIds: [found.id] }); return; }
    edit(state => ({ selectedId: found.id, selectedIds: [found.id], items: state.items.map(item => item.id !== found.id ? item : {
      ...item, state: { ...item.state, enabled: item.state.enabled !== true, value: item.state.enabled === true ? 0 : 1 },
    }) }));
  },
  deleteSelected: () => { const ids = new Set(get().selectedIds.length ? get().selectedIds : get().selectedId ? [get().selectedId!] : []); if (ids.size) edit(() => ({ items: get().items.filter(item => !ids.has(item.id)), selectedId: null, selectedIds: [] })); },
  cycleSelectedPipeType: () => edit(state => {
    const selected = new Set(state.selectedIds.length ? state.selectedIds : state.selectedId ? [state.selectedId] : []);
    if (!selected.size) return state;
    let changed = false;
    const items = state.items.map(item => {
      if (!selected.has(item.id) || item.itemType !== 'pipe') return item;
      const currentIndex = PIPE_TYPES.indexOf(String(item.state.pipeType ?? 'energy') as typeof PIPE_TYPES[number]);
      const nextType = PIPE_TYPES[(currentIndex + 1) % PIPE_TYPES.length];
      if (item.state.pipeType === nextType) return item;
      changed = true;
      return { ...item, state: { ...item.state, pipeType: nextType } };
    });
    return changed ? { items } : state;
  }),
  rotateSelected: () => edit(state => ({ items: state.items.map(item => !(state.selectedIds.length ? state.selectedIds : [state.selectedId]).includes(item.id) ? item : {
    ...(getItem(item.itemType)?.behavior?.onRotate?.(item) ?? item), rotation: ((item.rotation + 1) % 4) as Direction,
  }) })),
  updateSelectedState: patch => edit(state => ({ items: state.items.map(item => {
    if (!(state.selectedIds.length ? state.selectedIds : [state.selectedId]).includes(item.id)) return item;
    const nextState = { ...item.state, ...patch };
    if (item.itemType === 'switch' && typeof patch.enabled === 'boolean') nextState.value = patch.enabled ? 1 : 0;
    if (item.itemType === 'energy-generator' || item.itemType === 'battery') {
      const capacity = Math.max(0, Number(nextState.capacity) || 0);
      nextState.capacity = capacity; if (item.itemType === 'energy-generator') nextState.generationSpeed = Math.max(0, Number(nextState.generationSpeed) || 0);
      nextState.energy = Math.min(capacity, Math.max(0, Number(nextState.energy) || 0));
    }
    if (item.itemType === 'storage') {
      const capacity = Math.max(0, Number(nextState.capacity) || 0);
      nextState.capacity = capacity;
      if (Number(nextState.bitAmount) > 0 && nextState.currency_bits === undefined) {
        nextState.currency_bits = Math.max(0, Number(nextState.bitAmount) || 0);
      }
      delete nextState.bitAmount;
      const currencyKeys = Object.keys(nextState).filter(key => key.startsWith('currency_'));
      let remaining = capacity;
      for (const key of currencyKeys) {
        const amount = Math.max(0, Number(nextState[key]) || 0);
        nextState[key] = Math.min(amount, remaining);
        remaining -= Number(nextState[key]);
      }
    }
    return { ...item, state: nextState };
  }) })),
  collectFromNode: id => edit(state => {
    const target = state.items.find(item => item.id === id && item.itemType === 'collector');
    if (!target) return state;
    const currencies = getCurrencyAmounts(target.state);
    if (!Object.keys(currencies).length) return state;
    const currencyBalances = { ...state.currencyBalances };
    for (const [currency, amount] of Object.entries(currencies)) currencyBalances[currency] = (currencyBalances[currency] ?? 0) + amount;
    const items = state.items.map(item => {
      if (item.id !== id) return item;
      const next = { ...item.state };
      for (const currency of Object.keys(currencies)) next[`currency_${currency}`] = 0;
      delete next.bitAmount;
      return { ...item, state: next };
    });
    return { bits: currencyBalances.bits ?? state.bits, currencyBalances, items };
  }),
  advanceEnergy: deltaSeconds => {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;
    set(state => {
      const items = state.items.slice();
      const itemIndexById = new Map(items.map((item, index) => [item.id, index]));
      const byId = new Map(items.map(item => [item.id, item]));
      const spatialIndex = buildSpatialIndex(items);
      const writableIds = new Set<string>();
      const ensureWritable = (item: PlacedItem): PlacedItem => {
        const current = byId.get(item.id) ?? item;
        if (writableIds.has(item.id)) return current;
        const writable = { ...current, state: { ...current.state } };
        writableIds.add(item.id);
        const position = itemIndexById.get(item.id);
        if (position !== undefined) items[position] = writable;
        byId.set(item.id, writable);
        spatialIndex.set(`${writable.x},${writable.y}`, writable);
        return writable;
      };
      let changed = false;
      for (const item of items) {
        const onTick = getItem(item.itemType)?.behavior?.onTick;
        if (onTick) {
          const writable = ensureWritable(item);
          changed = onTick(writable, {
            deltaSeconds,
            items,
            getItem: id => byId.get(id),
            getAdjacent: target => getAdjacentItems(target, spatialIndex).map(entry => entry.item),
          }) || changed;
        }
      }
      for (const pipe of items) if (pipe.itemType === 'pipe' && pipe.state.flowing === true) {
        ensureWritable(pipe).state.flowing = false;
        changed = true;
      }
      const markFlow = (segments: PlacedItem[]) => {
        for (const segment of segments) ensureWritable(segment).state.flowing = true;
      };
      const energyPipes: PlacedItem[] = [];
      const bitGenerators: PlacedItem[] = [];
      const byteGenerators: PlacedItem[] = [];
      const kbGenerators: PlacedItem[] = [];
      const itemPipes: PlacedItem[] = [];
      const transportSources: PlacedItem[] = [];
      for (const item of items) {
        if (item.itemType === 'pipe') {
          if (item.state.pipeType === 'energy') energyPipes.push(item);
          else if (item.state.pipeType === 'item') itemPipes.push(item);
        } else if (item.itemType === 'bit-generator') {
          bitGenerators.push(item);
          transportSources.push(item);
        } else if (item.itemType === 'byte-generator') {
          byteGenerators.push(item);
          transportSources.push(item);
        } else if (item.itemType === 'kb-generator') {
          kbGenerators.push(item);
          transportSources.push(item);
        } else if (item.itemType === 'storage') {
          transportSources.push(item);
        }
      }
      // Signal is recomputed from sources every simulation step; strongest paths win at junctions.
      const signalLevels = calculateSignalLevels(items, spatialIndex);
      for (const pipe of items) if (pipe.itemType === 'pipe' && pipe.state.pipeType === 'signal') {
        const nextLevel = signalLevels.get(pipe.id) ?? 0;
        if (Number(pipe.state.signalLevel ?? 0) !== nextLevel) {
          ensureWritable(pipe).state.signalLevel = nextLevel;
          changed = true;
        }
      }
      const remaining = new Set(energyPipes.map(item => item.id));
      const components: PlacedItem[][] = [];
      while (remaining.size) {
        const firstId = remaining.values().next().value as string;
        const queue = [byId.get(firstId)!], component: PlacedItem[] = [];
        remaining.delete(firstId);
        let cursor = 0;
        while (cursor < queue.length) {
          const current = queue[cursor++];
          component.push(current);
          for (const side of pipePorts(current)) {
            const candidate = getNeighbor(current, side, spatialIndex);
            if (!candidate || !remaining.has(candidate.id)) continue;
            if (arePipePortsConnected(current, side, candidate, ((side + 2) % 4) as Direction)) {
              remaining.delete(candidate.id);
              queue.push(candidate);
            }
          }
        }
        components.push(component);
      }
      const componentByPipe = new Map<string, PlacedItem[]>();
      const devicesByPipe = new Map<string, PlacedItem[]>();
      for (const component of components) {
        for (const pipe of component) componentByPipe.set(pipe.id, component);
      }
      const attachedDevices = (component: PlacedItem[]) => {
        const devices = new Map<string, PlacedItem>();
        for (const pipe of component) for (const { side, item: device } of getAdjacentItems(pipe, spatialIndex)) {
          if ((device.itemType === 'energy-generator' || device.itemType === 'battery') && pipePorts(pipe).includes(side)) {
            devices.set(device.id, device);
          }
        }
        return [...devices.values()];
      };
      for (const component of components) {
        const devices = attachedDevices(component);
        for (const pipe of component) devicesByPipe.set(pipe.id, devices);
        const generators = devices.filter(item => item.itemType === 'energy-generator').map(ensureWritable);
        const batteries = devices.filter(item => item.itemType === 'battery').map(ensureWritable);
        // A network's throughput is limited by its slowest pipe segment.
        const minimumTransferRate = component.reduce((minimum, pipe) =>
          Math.min(minimum, Math.max(0, Number(pipe.state.transferRate ?? 10) || 0)), Number.POSITIVE_INFINITY);
        let transferBudget = minimumTransferRate * deltaSeconds;
        for (const generator of generators) {
          let available = Math.max(0, Number(generator.state.energy) || 0);
          for (const battery of batteries) {
            if (available <= 0 || transferBudget <= 0) break;
            const capacity = Math.max(0, Number(battery.state.capacity) || 0);
            const stored = Math.max(0, Number(battery.state.energy) || 0);
            const moved = Math.min(available, transferBudget, Math.max(0, capacity - stored));
            if (moved <= 0) continue;
            generator.state.energy = available - moved;
            battery.state.energy = stored + moved;
            markFlow(component);
            available -= moved;
            transferBudget -= moved;
            changed = true;
          }
        }
        // Remaining network throughput can balance energy between batteries.
        while (transferBudget > 0) {
          const sources = batteries.filter(source => Number(source.state.energy) > 0 && Number(source.state.capacity) > 0);
          const targets = batteries.filter(target => Number(target.state.capacity) > Number(target.state.energy));
          if (!sources.length || !targets.length) break;
          sources.sort((a, b) => Number(b.state.energy) / Number(b.state.capacity) - Number(a.state.energy) / Number(a.state.capacity));
          targets.sort((a, b) => Number(a.state.energy) / Number(a.state.capacity) - Number(b.state.energy) / Number(b.state.capacity));
          const source = sources[0], target = targets[0];
          const sourceRatio = Number(source.state.energy) / Number(source.state.capacity);
          const targetRatio = Number(target.state.energy) / Number(target.state.capacity);
          if (source.id === target.id || sourceRatio <= targetRatio) break;
          const moved = Math.min(transferBudget, Number(source.state.energy), Number(target.state.capacity) - Number(target.state.energy));
          if (moved <= 0) break;
          source.state.energy = Number(source.state.energy) - moved;
          target.state.energy = Number(target.state.energy) + moved;
          transferBudget -= moved;
          changed = true;
        }
      }
      // Bit Generators produce into their own finite buffer. Production pauses when full.
      for (const bitGeneratorRef of bitGenerators) {
        const bitGenerator = ensureWritable(bitGeneratorRef);
        const bufferCapacity = Math.max(0, Number(bitGenerator.state.bitCapacity ?? 25) || 0);
        const stored = Math.min(bufferCapacity, Math.max(0, Number(bitGenerator.state.bitBuffer) || 0));
        bitGenerator.state.bitBuffer = stored;
        const wholeCapacity = Math.floor(bufferCapacity);
        const wholeStored = Math.floor(stored);
        const freeSpace = Math.max(0, wholeCapacity - wholeStored);
        if (freeSpace <= 0) continue;
        const progress = Math.min(0.999999, Math.max(0, Number(bitGenerator.state.bitProgress) || 0));
        const adjacentEntries = getAdjacentItems(bitGenerator, spatialIndex);
        const adjacent = adjacentEntries.map(entry => entry.item);
        const hasEnabledSwitch = adjacent.some(candidate => candidate.itemType === 'switch' && candidate.state.enabled === true);
        const hasSignalInput = adjacentEntries.some(({ side, item: candidate }) =>
          candidate.itemType === 'pipe' && candidate.state.pipeType === 'signal' &&
          Number(candidate.state.signalLevel) > 0 && pipePorts(candidate).includes(((side + 2) % 4) as Direction));
        if (!hasEnabledSwitch && !hasSignalInput) continue;
        const sourceIds = new Set(adjacent.filter(candidate =>
          candidate.itemType === 'energy-generator' || candidate.itemType === 'battery',
        ).map(candidate => candidate.id));
        for (const pipe of adjacent.filter(candidate => candidate.itemType === 'pipe' && candidate.state.pipeType === 'energy')) {
          const network = componentByPipe.get(pipe.id);
          if (network) for (const source of (devicesByPipe.get(pipe.id) ?? [])) sourceIds.add(source.id);
        }
        const sources = [...sourceIds].map(id => byId.get(id)).filter((candidate): candidate is PlacedItem => !!candidate);
        if (!sources.length) continue;
        let energyNeeded = Math.min(1 - progress, freeSpace) * 30;
        let energyConsumed = 0;
        for (const sourceRef of sources) {
          if (energyNeeded <= 0) break;
          const source = byId.get(sourceRef.id) ?? sourceRef;
          const available = Math.max(0, Number(source.state.energy) || 0);
          const consumed = Math.min(available, energyNeeded);
          if (consumed <= 0) continue;
          ensureWritable(source).state.energy = available - consumed;
          const sourcePipe = adjacent.find(candidate => candidate.itemType === 'pipe' && candidate.state.pipeType === 'energy');
          if (sourcePipe) { const network = componentByPipe.get(sourcePipe.id); if (network) markFlow(network); }
          energyNeeded -= consumed;
          energyConsumed += consumed;
        }
        const accumulated = progress + energyConsumed / 30;
        const produced = Math.min(freeSpace, Math.floor(accumulated + 1e-9));
        bitGenerator.state.bitProgress = accumulated - produced;
        if (produced > 0 || energyConsumed > 0) {
          bitGenerator.state.bitBuffer = wholeStored + produced;
          changed = true;
        }
      }

      // Byte Generators convert bits into bytes at 40 bits and energy per second.
      for (const byteGeneratorRef of byteGenerators) {
        const byteGenerator = ensureWritable(byteGeneratorRef);
        const byteCapacity = Math.max(0, Number(byteGenerator.state.byteCapacity ?? 25) || 0);
        const storedBytes = Math.min(byteCapacity, Math.max(0, Number(byteGenerator.state.currency_bytes) || 0));
        byteGenerator.state.currency_bytes = storedBytes;
        const wholeBytes = Math.floor(storedBytes);
        const freeBytes = Math.max(0, Math.floor(byteCapacity) - wholeBytes);
        if (freeBytes <= 0) continue;
        const bitInput = Math.max(0, Number(byteGenerator.state.bitInput) || 0);
        if (bitInput <= 0) continue;
        const adjacent = getAdjacentItems(byteGenerator, spatialIndex).map(entry => entry.item);
        const sourceIds = new Set(adjacent.filter(candidate =>
          candidate.itemType === 'energy-generator' || candidate.itemType === 'battery',
        ).map(candidate => candidate.id));
        for (const pipe of adjacent.filter(candidate => candidate.itemType === 'pipe' && candidate.state.pipeType === 'energy')) {
          const network = componentByPipe.get(pipe.id);
          if (network) for (const source of (devicesByPipe.get(pipe.id) ?? [])) sourceIds.add(source.id);
        }
        const sources = [...sourceIds].map(id => byId.get(id)).filter((candidate): candidate is PlacedItem => !!candidate);
        const energyAvailable = sources.reduce((sum, source) => sum + Math.max(0, Number(source.state.energy) || 0), 0);
        const progressBits = Math.max(0, Number(byteGenerator.state.byteProgress) || 0);
        const remainingBitCapacity = Math.max(0, freeBytes * 8 - progressBits);
        const bitsToConvert = Math.min(bitInput, energyAvailable, 40 * deltaSeconds, remainingBitCapacity);
        if (bitsToConvert <= 0) continue;
        let energyToConsume = bitsToConvert;
        for (const sourceRef of sources) {
          if (energyToConsume <= 0) break;
          const source = byId.get(sourceRef.id) ?? sourceRef;
          const available = Math.max(0, Number(source.state.energy) || 0);
          const consumed = Math.min(available, energyToConsume);
          if (consumed <= 0) continue;
          ensureWritable(source).state.energy = available - consumed;
          energyToConsume -= consumed;
          const sourcePipe = adjacent.find(candidate => candidate.itemType === 'pipe' && candidate.state.pipeType === 'energy');
          if (sourcePipe) { const network = componentByPipe.get(sourcePipe.id); if (network) markFlow(network); }
        }
        const consumedBits = bitsToConvert - energyToConsume;
        const totalProgressBits = progressBits + consumedBits;
        const producedBytes = Math.min(freeBytes, Math.floor((totalProgressBits + 1e-9) / 8));
        byteGenerator.state.bitInput = Math.max(0, bitInput - consumedBits);
        byteGenerator.state.byteProgress = totalProgressBits - producedBytes * 8;
        if (producedBytes > 0) byteGenerator.state.currency_bytes = wholeBytes + producedBytes;
        changed = true;
      }

      // KB Generators convert bytes into kilobytes at 40 bytes and energy per second.
      for (const kbGeneratorRef of kbGenerators) {
        const kbGenerator = ensureWritable(kbGeneratorRef);
        const kbCapacity = Math.max(0, Number(kbGenerator.state.kbCapacity ?? 25) || 0);
        const storedKb = Math.min(kbCapacity, Math.max(0, Number(kbGenerator.state.currency_kb) || 0));
        kbGenerator.state.currency_kb = storedKb;
        const wholeKb = Math.floor(storedKb);
        const freeKb = Math.max(0, Math.floor(kbCapacity) - wholeKb);
        if (freeKb <= 0) continue;
        const byteInput = Math.max(0, Number(kbGenerator.state.byteInput) || 0);
        if (byteInput <= 0) continue;
        const adjacent = getAdjacentItems(kbGenerator, spatialIndex).map(entry => entry.item);
        const sourceIds = new Set(adjacent.filter(candidate => candidate.itemType === 'energy-generator' || candidate.itemType === 'battery').map(candidate => candidate.id));
        for (const pipe of adjacent.filter(candidate => candidate.itemType === 'pipe' && candidate.state.pipeType === 'energy')) {
          const network = componentByPipe.get(pipe.id);
          if (network) for (const source of (devicesByPipe.get(pipe.id) ?? [])) sourceIds.add(source.id);
        }
        const sources = [...sourceIds].map(id => byId.get(id)).filter((candidate): candidate is PlacedItem => !!candidate);
        const energyAvailable = sources.reduce((sum, source) => sum + Math.max(0, Number(source.state.energy) || 0), 0);
        const progressBytes = Math.max(0, Number(kbGenerator.state.kbProgress) || 0);
        const remainingByteCapacity = Math.max(0, freeKb * 1024 - progressBytes);
        const bytesToConvert = Math.min(byteInput, energyAvailable, 40 * deltaSeconds, remainingByteCapacity);
        if (bytesToConvert <= 0) continue;
        let energyToConsume = bytesToConvert;
        for (const sourceRef of sources) {
          if (energyToConsume <= 0) break;
          const source = byId.get(sourceRef.id) ?? sourceRef;
          const available = Math.max(0, Number(source.state.energy) || 0);
          const consumed = Math.min(available, energyToConsume);
          if (consumed <= 0) continue;
          ensureWritable(source).state.energy = available - consumed;
          energyToConsume -= consumed;
          const sourcePipe = adjacent.find(candidate => candidate.itemType === 'pipe' && candidate.state.pipeType === 'energy');
          if (sourcePipe) { const network = componentByPipe.get(sourcePipe.id); if (network) markFlow(network); }
        }
        const consumedBytes = bytesToConvert - energyToConsume;
        const totalProgressBytes = progressBytes + consumedBytes;
        const producedKb = Math.min(freeKb, Math.floor((totalProgressBytes + 1e-9) / 1024));
        kbGenerator.state.byteInput = Math.max(0, byteInput - consumedBytes);
        kbGenerator.state.kbProgress = totalProgressBytes - producedKb * 1024;
        if (producedKb > 0) kbGenerator.state.currency_kb = wholeKb + producedKb;
        changed = true;
      }

      // Currency-agnostic transport follows the shared directed pipe graph, including branches.
      const currencyEntries = (item: PlacedItem) =>
        Object.entries(getCurrencyAmounts(item.state)) as Array<readonly [string, number]>;
      const itemPipeBudgets = new Map(itemPipes.map(pipe =>
        [pipe.id, Math.max(0, Number(pipe.state.transferRate ?? 10) || 0) * deltaSeconds]));
      for (const sourceRef of transportSources) {
        const source = byId.get(sourceRef.id) ?? sourceRef;
        const routes = findPipeRoutes(source, items, 'item', spatialIndex);
        if (!routes.length) continue;
        const sourceCurrencies = source.itemType === 'bit-generator'
          ? [['bits', Math.max(0, Number(source.state.bitBuffer) || 0)] as const]
          : source.itemType === 'byte-generator'
            ? [['bytes', Math.max(0, Number(source.state.currency_bytes) || 0)] as const]
            : source.itemType === 'kb-generator'
              ? [['kb', Math.max(0, Number(source.state.currency_kb) || 0)] as const]
              : currencyEntries(source);
        for (const [currency] of sourceCurrencies) {
          const currentSource = byId.get(sourceRef.id) ?? sourceRef;
          let available = currentSource.itemType === 'bit-generator'
            ? Math.max(0, Number(currentSource.state.bitBuffer) || 0)
            : Math.max(0, Number(getCurrencyAmounts(currentSource.state)[currency]) || 0);
          if (available <= 0) continue;
          for (const route of routes) {
            if (available <= 0) break;
            const target = byId.get(route.target.id) ?? route.target;
            // A pipe's throughput is shared by every branch and currency using it this tick.
            const throughput = Math.min(...route.segments.map(pipe => itemPipeBudgets.get(pipe.id) ?? 0));
            const isBitInput = target.itemType === 'byte-generator' && currency === 'bits';
            const isByteInput = target.itemType === 'kb-generator' && currency === 'bytes';
            const targetKey = isBitInput ? 'bitInput' : isByteInput ? 'byteInput' : `currency_${currency}`;
            const storedTotal = isBitInput
              ? Math.max(0, Number(target.state.bitInput) || 0)
              : isByteInput
                ? Math.max(0, Number(target.state.byteInput) || 0)
                : currencyEntries(target).reduce((sum, [, amount]) => sum + amount, 0);
            const capacity = target.itemType === 'storage'
              ? Math.max(0, Number(target.state.capacity ?? 1000) || 0)
              : isBitInput
                ? Math.max(0, Number(target.state.bitInputCapacity ?? 200) || 0)
                : isByteInput
                  ? Math.max(0, Number(target.state.byteInputCapacity ?? 2048) || 0)
                  : Number.POSITIVE_INFINITY;
            const moved = Math.min(available, throughput, Math.max(0, capacity - storedTotal));
            if (moved <= 0) continue;
            for (const segment of route.segments) itemPipeBudgets.set(segment.id, Math.max(0, (itemPipeBudgets.get(segment.id) ?? 0) - moved));
            markFlow(route.segments);
            const writableSource = ensureWritable(byId.get(sourceRef.id) ?? sourceRef);
            if (writableSource.itemType === 'bit-generator') writableSource.state.bitBuffer = Math.max(0, Number(writableSource.state.bitBuffer) - moved);
            else if (writableSource.itemType === 'byte-generator') writableSource.state.currency_bytes = Math.max(0, Number(writableSource.state.currency_bytes) - moved);
            else if (writableSource.itemType === 'kb-generator') writableSource.state.currency_kb = Math.max(0, Number(writableSource.state.currency_kb) - moved);
            else {
              if (currency === 'bits' && Number(writableSource.state.bitAmount) > 0) {
                if (!(Number(writableSource.state[targetKey]) > 0)) writableSource.state[targetKey] = Number(writableSource.state.bitAmount);
                delete writableSource.state.bitAmount;
              }
              writableSource.state[targetKey] = Math.max(0, Number(writableSource.state[targetKey]) - moved);
            }
            const writableTarget = ensureWritable(byId.get(target.id) ?? target);
            writableTarget.state[targetKey] = Math.max(0, Number(writableTarget.state[targetKey]) || 0) + moved;
            available -= moved;
            changed = true;
          }
        }
      }
      if (!changed) return state;
      const originalById = new Map(state.items.map(item => [item.id, item]));
      const nextItems = items.map(item => {
        const original = originalById.get(item.id);
        if (!original || original === item) return item;
        const keys = Object.keys(item.state);
        const sameState = keys.length === Object.keys(original.state).length &&
          keys.every(key => item.state[key] === original.state[key]);
        return sameState && item.x === original.x && item.y === original.y && item.rotation === original.rotation ? original : item;
      });
      return { items: nextItems };
    });
  },
  setActiveItem: id => set({ activeItemId: id, activeTool: 'place' }),
  setTool: activeTool => set({ activeTool }),
  setCamera: camera => set(state => ({ camera: { ...state.camera, ...camera } })),
  clearSelection: () => set({ selectedId: null, selectedIds: [] }),
  });
});
