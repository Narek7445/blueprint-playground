import { getItem } from './registry';
import type { ItemHoverProperty, PlacedItem } from './types';

/** Uses node-specific metadata when available, with a safe state-based fallback for future blocks. */
export function getNodeHoverProperties(item: PlacedItem, items: PlacedItem[]): ItemHoverProperty[] {
  const custom = getItem(item.itemType)?.behavior?.getHoverProperties?.(item, items);
  if (custom) return custom.slice(0, 4);
  return Object.entries(item.state)
    .filter(([, value]) => ['string', 'number', 'boolean'].includes(typeof value))
    .slice(0, 4)
    .map(([key, value]) => ({
      label: key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').replace(/^./, char => char.toUpperCase()),
      value: typeof value === 'boolean' ? (value ? 'On' : 'Off') : String(value),
    }));
}
