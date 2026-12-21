import type { PlacedItem } from '../engine/types';
import { getCurrencyTotal } from '../engine/currency';

/** State fields that actually affect a node's static Pixi drawing. */
export function getNodeVisualStateSignature(item: PlacedItem): string {
  const state = item.state;
  switch (item.itemType) {
    case 'switch':
      return state.enabled === true ? 'enabled' : 'disabled';
    case 'pipe':
      return String(state.pipeType ?? 'energy') + ':' + String(state.pipeRoute ?? 'left-right') + ':' + String(state.signalLevel ?? 0);
    case 'signal-block':
      return String(Math.max(0, Number(state.signalLevel) || 0));
    case 'storage':
      return String(getCurrencyTotal(state)) + ':' + String(Math.max(1, Number(state.capacity) || 1000));
    case 'byte-generator':
      return String(Math.max(0, Number(state.currency_bytes) || 0)) + ':' + String(Math.max(0, Number(state.bitInput) || 0)) + ':' + String(Math.max(1, Number(state.byteCapacity) || 25));
    case 'battery':
      return String(Math.max(0, Number(state.energy) || 0)) + ':' + String(Math.max(0, Number(state.capacity) || 0));
    default:
      return '';
  }
}
