export type ItemId = string;
export type Direction = 0 | 1 | 2 | 3;
export type Cell = { x: number; y: number };
export type ItemState = Record<string, string | number | boolean>;
export interface PlacedItem { id: string; itemType: ItemId; x: number; y: number; rotation: Direction; state: ItemState }
export interface ItemStatus {
  label: string;
  detail: string;
  tone: 'active' | 'idle' | 'attention';
  connections?: number;
}
export interface ItemHoverProperty { label: string; value: string; tone?: 'active' | 'idle' | 'attention' }
export interface ItemBehaviorContext {
  deltaSeconds: number;
  items: PlacedItem[];
  getItem: (id: string) => PlacedItem | undefined;
  getAdjacent: (item: PlacedItem) => PlacedItem[];
}
export interface ItemDefinition {
  id: ItemId; name: string; description: string; category: string; color: number;
  footprint: { width: number; height: number }; defaults: ItemState;
  visual?: { surface: number; border: number; accent: number };
  behavior?: {
    onPlace?: (item: PlacedItem) => PlacedItem;
    onRotate?: (item: PlacedItem) => PlacedItem;
    onTick?: (item: PlacedItem, context: ItemBehaviorContext) => boolean;
    getStatus?: (item: PlacedItem, items: PlacedItem[]) => ItemStatus | undefined;
    getHoverProperties?: (item: PlacedItem, items: PlacedItem[]) => ItemHoverProperty[];
  };
}
