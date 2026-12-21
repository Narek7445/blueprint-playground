export type ItemId = string;
export type Direction = 0 | 1 | 2 | 3;
export type Cell = { x: number; y: number };
export type ItemState = Record<string, string | number | boolean>;
export interface PlacedItem { id: string; itemType: ItemId; x: number; y: number; rotation: Direction; state: ItemState }
export interface ItemDefinition {
  id: ItemId; name: string; description: string; category: string; color: number;
  footprint: { width: number; height: number }; defaults: ItemState;
  behavior?: { onPlace?: (item: PlacedItem) => PlacedItem; onRotate?: (item: PlacedItem) => PlacedItem };
}
