import { create } from 'zustand';
import { getItem } from '../engine/registry';
import type { Cell, Direction, ItemId, ItemState, PlacedItem } from '../engine/types';
import { arePipePortsConnected, pipePorts, pipeRouteSides, PIPE_TYPES } from '../engine/pipes';

interface EditorState {
  items: PlacedItem[]; bits: number; currencyBalances: Record<string, number>; pipePreview: Cell[]; setPipePreview: (cells: Cell[]) => void; selectedId: string | null; selectedIds: string[]; activeTool: 'place' | 'select'; activeItemId: ItemId;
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
export const useEditorStore = create<EditorState>((set, get) => ({
  items: [], bits: 0, currencyBalances: { bits: 0 }, pipePreview: [], setPipePreview: cells => set({ pipePreview: cells }), selectedId: null, selectedIds: [], activeTool: 'place', activeItemId: 'switch', camera: { x: 0, y: 0, zoom: 1 },
  placeItem: (x, y) => {
    const { activeItemId, items } = get(); const def = getItem(activeItemId);
    if (!def || items.some(item => item.x === x && item.y === y)) return;
    const item: PlacedItem = { id: `item-${nextId++}`, itemType: activeItemId, x, y, rotation: 0, state: { ...def.defaults } };
    set({ items: [...items, def.behavior?.onPlace?.(item) ?? item], selectedId: item.id, selectedIds: [item.id] });
  },
  placePipePath: cells => {
    const { items, activeItemId } = get();
    if (activeItemId !== 'pipe' || !cells.length) return;
    const occupied = new Set(items.map(item => `${item.x},${item.y}`));
    const path = cells.filter((cell, index) =>
      !occupied.has(`${cell.x},${cell.y}`) &&
      (index === 0 || cells[index - 1].x !== cell.x || cells[index - 1].y !== cell.y));
    if (!path.length) return;
    const sideNames = ['top', 'right', 'bottom', 'left'];
    const directionBetween = (a: Cell, b: Cell): Direction => {
      if (b.x > a.x) return 1;
      if (b.x < a.x) return 3;
      if (b.y > a.y) return 2;
      return 0;
    };
    const created = path.map((cell, index): PlacedItem => {
      const previous = path[index - 1];
      const next = path[index + 1];
      const incoming = previous ? directionBetween(cell, previous) : null;
      const outgoing = next ? directionBetween(cell, next) : null;
      const from = incoming ?? (outgoing === null ? 3 : ((outgoing + 2) % 4) as Direction);
      const to = outgoing ?? (incoming === null ? 1 : ((incoming + 2) % 4) as Direction);
      const definition = getItem('pipe');
      const adjacentPipes = ([0, 1, 2, 3] as Direction[]).map(side => {
        const dx = side === 1 ? 1 : side === 3 ? -1 : 0;
        const dy = side === 2 ? 1 : side === 0 ? -1 : 0;
        return items.find(candidate =>
          candidate.itemType === 'pipe' &&
          candidate.x === cell.x + dx &&
          candidate.y === cell.y + dy &&
          pipePorts(candidate).includes(((side + 2) % 4) as Direction));
      });
      const pipeType = adjacentPipes.find(Boolean)?.state.pipeType ?? definition?.defaults.pipeType ?? 'energy';
      const ports = new Set<Direction>([from, to]);
      for (const side of [0, 1, 2, 3] as Direction[]) {
        if (ports.has(side)) continue;
        const neighbor = adjacentPipes[side];
        if (neighbor?.state.pipeType === pipeType) ports.add(side);
      }
      const route = ports.size === 4 ? 'cross' : ports.size === 3
        ? `tee-${(['top', 'right', 'bottom', 'left'] as const).find((_, side) => !ports.has(side as Direction))}`
        : `${['top', 'right', 'bottom', 'left'][from]}-${['top', 'right', 'bottom', 'left'][to]}`;
      return {
        id: `item-${nextId++}`, itemType: 'pipe', x: cell.x, y: cell.y, rotation: 0,
        state: { ...(definition?.defaults ?? { pipeType: 'energy' }), pipeType, pipeRoute: route },
      };
    });
    set({ items: [...items, ...created], selectedId: created[created.length - 1].id, selectedIds: [created[created.length - 1].id] });
  },
  selectAt: (x, y) => { const found = [...get().items].reverse().find(item => item.x === x && item.y === y); const ids = found ? [found.id] : []; set({ selectedIds: ids, selectedId: ids[0] ?? null }); },
  toggleSelectionAt: (x, y, additive = false) => {
    const found = [...get().items].reverse().find(item => item.x === x && item.y === y);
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
    const found = get().items.filter(item => item.x >= minX && item.x <= maxX && item.y >= minY && item.y <= maxY).map(item => item.id);
    const ids = additive ? [...new Set([...get().selectedIds, ...found])] : found;
    set({ selectedIds: ids, selectedId: ids[0] ?? null });
  },
  toggleAt: (x, y) => {
    const found = [...get().items].reverse().find(item => item.x === x && item.y === y);
    if (!found) { set({ selectedId: null, selectedIds: [] }); return; }
    if (found.itemType !== 'switch') { set({ selectedId: found.id, selectedIds: [found.id] }); return; }
    set(state => ({ selectedId: found.id, selectedIds: [found.id], items: state.items.map(item => item.id !== found.id ? item : {
      ...item, state: { ...item.state, enabled: item.state.enabled !== true, value: item.state.enabled === true ? 0 : 1 },
    }) }));
  },
  deleteSelected: () => { const ids = new Set(get().selectedIds.length ? get().selectedIds : get().selectedId ? [get().selectedId!] : []); if (ids.size) set({ items: get().items.filter(item => !ids.has(item.id)), selectedId: null, selectedIds: [] }); },
  cycleSelectedPipeType: () => set(state => {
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
  rotateSelected: () => set(state => ({ items: state.items.map(item => !(state.selectedIds.length ? state.selectedIds : [state.selectedId]).includes(item.id) ? item : {
    ...(getItem(item.itemType)?.behavior?.onRotate?.(item) ?? item), rotation: ((item.rotation + 1) % 4) as Direction,
  }) })),
  updateSelectedState: patch => set(state => ({ items: state.items.map(item => {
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
      const currencyKeys = Object.keys(nextState).filter(key => key.startsWith('currency_'));
      let remaining = capacity;
      for (const key of currencyKeys) {
        const amount = Math.max(0, Number(nextState[key]) || 0);
        nextState[key] = Math.min(amount, remaining);
        remaining -= Number(nextState[key]);
      }
      if (!currencyKeys.length && Number(nextState.bitAmount) > 0) nextState.currency_bits = Math.min(capacity, Number(nextState.bitAmount));
      delete nextState.bitAmount;
    }
    return { ...item, state: nextState };
  }) })),
  collectFromNode: id => set(state => {
    const target = state.items.find(item => item.id === id && item.itemType === 'collector');
    if (!target) return state;
    const currencies = Object.fromEntries(Object.entries(target.state)
      .filter(([key, value]) => key.startsWith('currency_') && Number(value) > 0)
      .map(([key, value]) => [key.slice('currency_'.length), Number(value)]));
    if (!Object.keys(currencies).length && Number(target.state.bitAmount) > 0) currencies.bits = Number(target.state.bitAmount);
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
      const items = state.items.map(item => ({ ...item, state: { ...item.state } }));
      const byId = new Map(items.map(item => [item.id, item]));
      let changed = false;
      for (const pipe of items) if (pipe.itemType === 'pipe' && pipe.state.flowing === true) { pipe.state.flowing = false; changed = true; }
      const markFlow = (segments: PlacedItem[]) => { for (const segment of segments) segment.state.flowing = true; };
      const energyPipes = items.filter(item => item.itemType === 'pipe' && item.state.pipeType === 'energy');
      const remaining = new Set(energyPipes.map(item => item.id));
      const components: PlacedItem[][] = [];
      while (remaining.size) {
        const firstId = remaining.values().next().value as string;
        const queue = [byId.get(firstId)!], component: PlacedItem[] = [];
        remaining.delete(firstId);
        while (queue.length) {
          const current = queue.shift()!;
          component.push(current);
          for (const candidate of energyPipes) {
            if (!remaining.has(candidate.id)) continue;
            if (pipePorts(current).some(side => arePipePortsConnected(current, side, candidate, ((side + 2) % 4) as Direction))) {
              remaining.delete(candidate.id); queue.push(candidate);
            }
          }
        }
        components.push(component);
      }
      const attachedDevices = (component: PlacedItem[]) => {
        const ids = new Set<string>();
        for (const pipe of component) for (const device of items) {
          if (device.itemType !== 'energy-generator' && device.itemType !== 'battery') continue;
          const dx = device.x - pipe.x, dy = device.y - pipe.y;
          const side = dx === 0 && dy === -1 ? 0 : dx === 1 && dy === 0 ? 1 : dx === 0 && dy === 1 ? 2 : dx === -1 && dy === 0 ? 3 : -1;
          if (side >= 0 && pipePorts(pipe).includes(side as Direction)) ids.add(device.id);
        }
        return [...ids].map(id => byId.get(id)!);
      };
      for (const item of items) {
        if (item.itemType !== 'energy-generator') continue;
        const speed = Math.max(0, Number(item.state.generationSpeed ?? 30) || 0);
        const capacity = Math.max(0, Number(item.state.capacity) || 0);
        const energy = Math.min(capacity, Math.max(0, Number(item.state.energy) || 0) + speed * deltaSeconds);
        if (energy !== item.state.energy) { item.state.energy = energy; changed = true; }
      }
      for (const component of components) {
        const devices = attachedDevices(component);
        const generators = devices.filter(item => item.itemType === 'energy-generator');
        const batteries = devices.filter(item => item.itemType === 'battery');
        // A network's throughput is limited by its slowest pipe segment.
        let transferBudget = Math.min(...component.map(pipe => Math.max(0, Number(pipe.state.transferRate ?? 10) || 0))) * deltaSeconds;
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
      const sideBetween = (a: PlacedItem, b: PlacedItem): Direction => {
        const dx = b.x - a.x, dy = b.y - a.y;
        return (dx === 0 && dy === -1 ? 0 : dx === 1 && dy === 0 ? 1 : dx === 0 && dy === 1 ? 2 : 3) as Direction;
      };
      for (const bitGenerator of items.filter(item => item.itemType === 'bit-generator')) {
        const bufferCapacity = Math.max(0, Number(bitGenerator.state.bitCapacity ?? 25) || 0);
        const stored = Math.min(bufferCapacity, Math.max(0, Number(bitGenerator.state.bitBuffer) || 0));
        bitGenerator.state.bitBuffer = stored;
        const wholeCapacity = Math.floor(bufferCapacity);
        const wholeStored = Math.floor(stored);
        const freeSpace = Math.max(0, wholeCapacity - wholeStored);
        if (freeSpace <= 0) continue;
        const progress = Math.min(0.999999, Math.max(0, Number(bitGenerator.state.bitProgress) || 0));
        const adjacent = (candidate: PlacedItem) => Math.abs(candidate.x - bitGenerator.x) + Math.abs(candidate.y - bitGenerator.y) === 1;
        const hasEnabledSwitch = items.some(candidate => candidate.itemType === 'switch' && candidate.state.enabled === true && adjacent(candidate));
        if (!hasEnabledSwitch) continue;
        const sourceIds = new Set(items.filter(candidate =>
          (candidate.itemType === 'energy-generator' || candidate.itemType === 'battery') && adjacent(candidate),
        ).map(candidate => candidate.id));
        for (const pipe of energyPipes) {
          if (!adjacent(pipe)) continue;
          const network = components.find(component => component.some(segment => segment.id === pipe.id));
          if (network) for (const source of attachedDevices(network)) sourceIds.add(source.id);
        }
        const sources = [...sourceIds].map(id => byId.get(id)).filter((candidate): candidate is PlacedItem => !!candidate);
        if (!sources.length) continue;
        let energyNeeded = Math.min(1 - progress, freeSpace) * 30;
        let energyConsumed = 0;
        for (const source of sources) {
          if (energyNeeded <= 0) break;
          const available = Math.max(0, Number(source.state.energy) || 0);
          const consumed = Math.min(available, energyNeeded);
          if (consumed <= 0) continue;
          source.state.energy = available - consumed;
          const sourcePipe = energyPipes.find(pipe => adjacent(pipe) && components.some(component => component.some(segment => segment.id === pipe.id)));
          if (sourcePipe) { const network = components.find(component => component.some(segment => segment.id === sourcePipe.id)); if (network) markFlow(network); }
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

      // Currency-agnostic directed transport: Bit Generators and Storage are sources;
      // Storage and Collectors are destinations. Each currency has its own inventory slot.
      const itemPipes = items.filter(item => item.itemType === 'pipe' && item.state.pipeType === 'item');
      const currencyEntries = (item: PlacedItem) => {
        const entries = Object.entries(item.state)
          .filter(([key, value]) => key.startsWith('currency_') && Number(value) > 0)
          .map(([key, value]) => [key.slice('currency_'.length), Number(value)] as const);
        if (!entries.length && Number(item.state.bitAmount) > 0) entries.push(['bits', Number(item.state.bitAmount)]);
        return entries;
      };
      const sources = items.filter(item => item.itemType === 'bit-generator' || item.itemType === 'storage');
      for (const source of sources) {
        const sourceCurrencies = source.itemType === 'bit-generator'
          ? [['bits', Math.max(0, Number(source.state.bitBuffer) || 0)] as const]
          : currencyEntries(source);
        for (const [currency, initialAmount] of sourceCurrencies) {
          let available = initialAmount;
          if (available <= 0) continue;
          const firstPipes = itemPipes.filter(pipe => {
            const sides = pipeRouteSides(pipe);
            return !!sides && Math.abs(pipe.x - source.x) + Math.abs(pipe.y - source.y) === 1 &&
              sides.from === sideBetween(pipe, source);
          });
          for (const firstPipe of firstPipes) {
            const path: PlacedItem[] = [];
            const visited = new Set<string>();
            let current: PlacedItem | undefined = firstPipe;
            let target: PlacedItem | undefined;
            while (current && !visited.has(current.id)) {
              visited.add(current.id); path.push(current);
              const sides = pipeRouteSides(current);
              if (!sides) break;
              const dx: number = sides.to === 1 ? 1 : sides.to === 3 ? -1 : 0;
              const dy: number = sides.to === 2 ? 1 : sides.to === 0 ? -1 : 0;
              const nextX: number = current.x + dx;
              const nextY: number = current.y + dy;
              const currentId: string = current.id;
              const neighbor: PlacedItem | undefined = items.find(candidate => candidate.id !== currentId && candidate.x === nextX && candidate.y === nextY);
              if (!neighbor) break;
              if (neighbor.itemType === 'storage' || neighbor.itemType === 'collector') {
                if (neighbor.id !== source.id) target = neighbor;
                break;
              }
              if (neighbor.itemType !== 'pipe' || neighbor.state.pipeType !== 'item') break;
              const nextSides = pipeRouteSides(neighbor);
              if (!nextSides || nextSides.from !== ((sides.to + 2) % 4)) break;
              current = neighbor;
            }
            if (!target || !path.length || available <= 0) continue;
            const throughput = Math.min(...path.map(pipe => Math.max(0, Number(pipe.state.transferRate ?? 10) || 0))) * deltaSeconds;
            const targetKey = `currency_${currency}`;
            const storedTotal = currencyEntries(target).reduce((sum, [, amount]) => sum + amount, 0);
            const capacity = target.itemType === 'storage' ? Math.max(0, Number(target.state.capacity ?? 1000) || 0) : Number.POSITIVE_INFINITY;
            const moved = Math.min(available, throughput, Math.max(0, capacity - storedTotal));
            if (moved <= 0) continue;
            markFlow(path);
            if (source.itemType === 'bit-generator') source.state.bitBuffer = Math.max(0, Number(source.state.bitBuffer) - moved);
            else source.state[targetKey] = Math.max(0, Number(source.state[targetKey]) - moved);
            target.state[targetKey] = Math.max(0, Number(target.state[targetKey]) || 0) + moved;
            available -= moved;
            changed = true;
          }
        }
      }
      return changed ? { items } : state;
    });
  },
  setActiveItem: id => set({ activeItemId: id, activeTool: 'place' }),
  setTool: activeTool => set({ activeTool }),
  setCamera: camera => set(state => ({ camera: { ...state.camera, ...camera } })),
  clearSelection: () => set({ selectedId: null, selectedIds: [] }),
}));
