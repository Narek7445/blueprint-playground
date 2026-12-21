import { create } from 'zustand';
import { getItem } from '../engine/registry';
import type { Direction, ItemId, ItemState, PlacedItem } from '../engine/types';

interface EditorState {
  items: PlacedItem[];
  selectedId: string | null;
  activeTool: 'place' | 'select';
  activeItemId: ItemId;
  camera: { x: number; y: number; zoom: number };
  placeItem: (x: number, y: number) => void;
  selectAt: (x: number, y: number) => void;
  toggleAt: (x: number, y: number) => void;
  deleteSelected: () => void;
  rotateSelected: () => void;
  updateSelectedState: (patch: ItemState) => void;
  advanceEnergy: (deltaSeconds: number) => void;
  setActiveItem: (id: ItemId) => void;
  setTool: (tool: 'place' | 'select') => void;
  setCamera: (camera: Partial<EditorState['camera']>) => void;
  clearSelection: () => void;
}

let nextId = 1;
export const useEditorStore = create<EditorState>((set, get) => ({
  items: [], selectedId: null, activeTool: 'place', activeItemId: 'switch',
  camera: { x: 0, y: 0, zoom: 1 },
  placeItem: (x, y) => {
    const { activeItemId, items } = get();
    const def = getItem(activeItemId);
    if (!def || items.some(item => item.x === x && item.y === y)) return;
    const item: PlacedItem = { id: `item-${nextId++}`, itemType: activeItemId, x, y, rotation: 0, state: { ...def.defaults } };
    set({ items: [...items, def.behavior?.onPlace?.(item) ?? item], selectedId: item.id });
  },
  selectAt: (x, y) => {
    const found = [...get().items].reverse().find(item => item.x === x && item.y === y);
    set({ selectedId: found?.id ?? null });
  },
  toggleAt: (x, y) => {
    const found = [...get().items].reverse().find(item => item.x === x && item.y === y);
    if (!found) { set({ selectedId: null }); return; }
    if (found.itemType !== 'switch') { set({ selectedId: found.id }); return; }
    set(state => ({
      selectedId: found.id,
      items: state.items.map(item => item.id !== found.id ? item : {
        ...item,
        state: { ...item.state, enabled: item.state.enabled !== true, value: item.state.enabled === true ? 0 : 1 },
      }),
    }));
  },
  deleteSelected: () => {
    const id = get().selectedId;
    if (!id) return;
    set({ items: get().items.filter(item => item.id !== id), selectedId: null });
  },
  rotateSelected: () => set(state => ({
    items: state.items.map(item => item.id !== state.selectedId ? item : {
      ...(getItem(item.itemType)?.behavior?.onRotate?.(item) ?? item),
      rotation: ((item.rotation + 1) % 4) as Direction,
    }),
  })),
  updateSelectedState: patch => set(state => ({
    items: state.items.map(item => {
      if (item.id !== state.selectedId) return item;
      const nextState = { ...item.state, ...patch };
      if (item.itemType === 'switch' && typeof patch.enabled === 'boolean') {
        nextState.value = patch.enabled ? 1 : 0;
      }
      if (item.itemType === 'energy-generator') {
        const capacity = Math.max(0, Number(nextState.capacity) || 0);
        nextState.capacity = capacity;
        nextState.generationSpeed = Math.max(0, Number(nextState.generationSpeed) || 0);
        nextState.energy = Math.min(capacity, Math.max(0, Number(nextState.energy) || 0));
      }
      return { ...item, state: nextState };
    }),
  })),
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
        changed = true;
        return { ...item, state: { ...item.state, energy } };
      });
      return changed ? { items } : state;
    });
  },
  setActiveItem: id => set({ activeItemId: id, activeTool: 'place' }),
  setTool: activeTool => set({ activeTool }),
  setCamera: camera => set(state => ({ camera: { ...state.camera, ...camera } })),
  clearSelection: () => set({ selectedId: null }),
}));
