import { create } from 'zustand';
import { getItem } from '../engine/registry';
import type { Cell, Direction, ItemId, ItemState, PlacedItem } from '../engine/types';

interface EditorState {
  items: PlacedItem[]; pipePreview: Cell[]; setPipePreview: (cells: Cell[]) => void; selectedId: string | null; selectedIds: string[]; activeTool: 'place' | 'select'; activeItemId: ItemId;
  camera: { x: number; y: number; zoom: number };
  placeItem: (x: number, y: number) => void; placePipePath: (cells: Cell[]) => void; selectAt: (x: number, y: number) => void;
  toggleSelectionAt: (x: number, y: number, additive?: boolean) => void;
  selectAll: () => void; toggleAt: (x: number, y: number) => void;
  deleteSelected: () => void; rotateSelected: () => void;
  updateSelectedState: (patch: ItemState) => void; advanceEnergy: (deltaSeconds: number) => void;
  setActiveItem: (id: ItemId) => void; setTool: (tool: 'place' | 'select') => void;
  setCamera: (camera: Partial<EditorState['camera']>) => void; clearSelection: () => void;
}
let nextId = 1;
export const useEditorStore = create<EditorState>((set, get) => ({
  items: [], pipePreview: [], setPipePreview: cells => set({ pipePreview: cells }), selectedId: null, selectedIds: [], activeTool: 'place', activeItemId: 'switch', camera: { x: 0, y: 0, zoom: 1 },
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
      const incoming = previous ? ((directionBetween(cell, previous)) as Direction) : null;
      const outgoing = next ? directionBetween(cell, next) : null;
      const from = incoming ?? (outgoing === null ? 3 : ((outgoing + 2) % 4) as Direction);
      const to = outgoing ?? (incoming === null ? 1 : ((incoming + 2) % 4) as Direction);
      const route = `${sideNames[from]}-${sideNames[to]}`;
      const definition = getItem('pipe');
      return {
        id: `item-${nextId++}`, itemType: 'pipe', x: cell.x, y: cell.y, rotation: 0,
        state: { ...(definition?.defaults ?? { pipeType: 'energy' }), pipeRoute: route },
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
  toggleAt: (x, y) => {
    const found = [...get().items].reverse().find(item => item.x === x && item.y === y);
    if (!found) { set({ selectedId: null, selectedIds: [] }); return; }
    if (found.itemType !== 'switch') { set({ selectedId: found.id, selectedIds: [found.id] }); return; }
    set(state => ({ selectedId: found.id, selectedIds: [found.id], items: state.items.map(item => item.id !== found.id ? item : {
      ...item, state: { ...item.state, enabled: item.state.enabled !== true, value: item.state.enabled === true ? 0 : 1 },
    }) }));
  },
  deleteSelected: () => { const ids = new Set(get().selectedIds.length ? get().selectedIds : get().selectedId ? [get().selectedId!] : []); if (ids.size) set({ items: get().items.filter(item => !ids.has(item.id)), selectedId: null, selectedIds: [] }); },
  rotateSelected: () => set(state => ({ items: state.items.map(item => !(state.selectedIds.length ? state.selectedIds : [state.selectedId]).includes(item.id) ? item : {
    ...(getItem(item.itemType)?.behavior?.onRotate?.(item) ?? item), rotation: ((item.rotation + 1) % 4) as Direction,
  }) })),
  updateSelectedState: patch => set(state => ({ items: state.items.map(item => {
    if (!(state.selectedIds.length ? state.selectedIds : [state.selectedId]).includes(item.id)) return item;
    const nextState = { ...item.state, ...patch };
    if (item.itemType === 'switch' && typeof patch.enabled === 'boolean') nextState.value = patch.enabled ? 1 : 0;
    if (item.itemType === 'energy-generator') {
      const capacity = Math.max(0, Number(nextState.capacity) || 0);
      nextState.capacity = capacity; nextState.generationSpeed = Math.max(0, Number(nextState.generationSpeed) || 0);
      nextState.energy = Math.min(capacity, Math.max(0, Number(nextState.energy) || 0));
    }
    return { ...item, state: nextState };
  }) })),
  advanceEnergy: deltaSeconds => {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;
    set(state => {
      let changed = false;
      const items = state.items.map(item => {
        if (item.itemType !== 'energy-generator') return item;
        const speed = Math.max(0, Number(item.state.generationSpeed) || 0);
        const capacity = Math.max(0, Number(item.state.capacity) || 0);
        const energy = Math.min(capacity, Math.max(0, Number(item.state.energy) || 0) + speed * deltaSeconds);
        if (energy === item.state.energy) return item;
        changed = true; return { ...item, state: { ...item.state, energy } };
      });
      return changed ? { items } : state;
    });
  },
  setActiveItem: id => set({ activeItemId: id, activeTool: 'place' }),
  setTool: activeTool => set({ activeTool }),
  setCamera: camera => set(state => ({ camera: { ...state.camera, ...camera } })),
  clearSelection: () => set({ selectedId: null, selectedIds: [] }),
}));
