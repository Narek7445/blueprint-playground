import type { Direction, PlacedItem } from './types';
import { arePipePortsConnected, pipePorts } from './pipes';
import { getItem } from './registry';
import { buildSpatialIndex, getAdjacentItems, getNeighbor, type SpatialIndex } from './spatialIndex';
import { getCurrencyTotal } from './currency';

export type NodeStatusTone = 'active' | 'idle' | 'attention';
export interface NodeStatus { label: string; detail: string; tone: NodeStatusTone; connections?: number }

const currencyTotal = (item: PlacedItem) => getCurrencyTotal(item.state);

function bitGeneratorHasEnergy(generator: PlacedItem, index: SpatialIndex) {
  const directSources = getAdjacentItems(generator, index).some(({ item }) =>
    (item.itemType === 'energy-generator' || item.itemType === 'battery') && Number(item.state.energy) > 0);
  if (directSources) return true;

  const visited = new Set<string>();
  const queue: PlacedItem[] = [];
  for (const { side, item } of getAdjacentItems(generator, index)) {
    if (item.itemType === 'pipe' && item.state.pipeType === 'energy' &&
        pipePorts(item).includes(((side + 2) % 4) as Direction)) {
      visited.add(item.id);
      queue.push(item);
    }
  }

  let cursor = 0;
  while (cursor < queue.length) {
    const current = queue[cursor++];
    for (const { side, item: device } of getAdjacentItems(current, index)) {
      if ((device.itemType === 'energy-generator' || device.itemType === 'battery') &&
          Number(device.state.energy) > 0 && pipePorts(current).includes(side)) return true;
    }
    for (const side of pipePorts(current)) {
      const candidate = getNeighbor(current, side, index);
      if (!candidate || candidate.itemType !== 'pipe' || candidate.state.pipeType !== 'energy' || visited.has(candidate.id)) continue;
      if (arePipePortsConnected(current, side, candidate, ((side + 2) % 4) as Direction)) {
        visited.add(candidate.id);
        queue.push(candidate);
      }
    }
  }
  return false;
}

export function getNodeStatus(item: PlacedItem, items: PlacedItem[], index: SpatialIndex = buildSpatialIndex(items)): NodeStatus {
  const customStatus = getItem(item.itemType)?.behavior?.getStatus?.(item, items);
  if (customStatus) return customStatus;
  if (item.itemType === 'switch') {
    const enabled = item.state.enabled === true;
    return { label: enabled ? 'ACTIVE' : 'DISABLED', detail: enabled ? 'Output signal is 1.' : 'Output signal is 0.', tone: enabled ? 'active' : 'idle' };
  }
  if (item.itemType === 'signal-block') {
    const level = Math.max(0, Math.floor(Number(item.state.signalLevel) || 0));
    return { label: level > 0 ? 'OUTPUT ACTIVE' : 'NO SIGNAL', detail: `Transmitting signal level ${level} into adjacent signal pipes.`, tone: level > 0 ? 'active' : 'idle' };
  }
  if (item.itemType === 'pipe') {
    const connections = getAdjacentItems(item, index).filter(({ side, item: other }) =>
      arePipePortsConnected(item, side, other, ((side + 2) % 4) as Direction)).length;
    if (item.state.pipeType === 'signal') { const level = Math.max(0, Math.floor(Number(item.state.signalLevel) || 0)); return { label: level > 0 ? `SIGNAL ${level}` : 'NO SIGNAL', detail: level > 0 ? `Signal level ${level} is present in this segment.` : 'Signal level is zero in this segment.', tone: level > 0 ? 'active' : 'idle', connections }; }
    return { label: connections ? 'CONNECTED' : 'ISOLATED', detail: connections ? `${connections} port connection${connections === 1 ? '' : 's'} to matching pipes.` : 'No matching pipe is connected to this segment.', tone: connections ? 'active' : 'attention', connections };
  }
  if (item.itemType === 'energy-generator') {
    const energy = Math.max(0, Number(item.state.energy) || 0), capacity = Math.max(0, Number(item.state.capacity) || 0);
    const full = capacity > 0 && energy >= capacity, enabled = Number(item.state.generationSpeed ?? 30) > 0;
    return { label: full ? 'CAPACITY REACHED' : enabled ? 'GENERATING' : 'PAUSED', detail: `${Math.floor(energy)} / ${Math.floor(capacity)} energy stored.`, tone: full || !enabled ? 'idle' : 'active' };
  }
  if (item.itemType === 'battery') {
    const energy = Math.max(0, Number(item.state.energy) || 0);
    return { label: energy > 0 ? 'ENERGY STORED' : 'EMPTY', detail: energy > 0 ? `${Math.floor(energy)} energy available.` : 'No energy is currently stored.', tone: energy > 0 ? 'active' : 'idle' };
  }
  if (item.itemType === 'bit-generator') {
    const capacity = Math.max(0, Number(item.state.bitCapacity ?? 25) || 0), stored = Math.max(0, Number(item.state.bitBuffer) || 0);
    const adjacent = getAdjacentItems(item, index);
    const hasSwitch = adjacent.some(({ item: other }) => other.itemType === 'switch' && other.state.enabled === true);
    const hasSignalInput = adjacent.some(({ side, item: other }) =>
      other.itemType === 'pipe' && other.state.pipeType === 'signal' && Number(other.state.signalLevel) > 0 &&
      pipePorts(other).includes(((side + 2) % 4) as Direction));
    const hasEnergy = bitGeneratorHasEnergy(item, index);
    const hasOutput = getAdjacentItems(item, index).some(({ item: other }) => other.itemType === 'pipe' && other.state.pipeType === 'item');
    if (capacity > 0 && stored >= capacity) return { label: 'BUFFER FULL', detail: 'Production is paused until bits are transferred out.', tone: 'attention' };
    if (!hasSwitch && !hasSignalInput) return { label: 'WAITING FOR SIGNAL', detail: 'Connect an enabled Switch or a signal pipe carrying a level above zero.', tone: 'idle' };
    if (!hasEnergy) return { label: 'NO ENERGY', detail: 'Connect an energy source with available energy.', tone: 'attention' };
    return { label: 'PRODUCING', detail: hasOutput ? 'Signal and energy requirements are satisfied; bits can be exported.' : 'Producing into the internal buffer. Add an item pipe to export bits.', tone: 'active' };
  }
  if (item.itemType === 'byte-generator') {
    const bits = Math.max(0, Number(item.state.bitInput) || 0);
    const bytes = Math.max(0, Number(item.state.currency_bytes) || 0);
    const capacity = Math.max(0, Number(item.state.byteCapacity ?? 25) || 0);
    const energy = bitGeneratorHasEnergy(item, index);
    if (capacity > 0 && bytes >= capacity) return { label: 'OUTPUT FULL', detail: 'Byte output buffer is full; connect an item pipe to export bytes.', tone: 'attention' };
    if (bits <= 0) return { label: 'WAITING FOR BITS', detail: 'Connect an item pipe from a Bit Generator or Storage containing bits.', tone: 'idle' };
    if (!energy) return { label: 'NO ENERGY', detail: 'Connect an energy source with available energy.', tone: 'attention' };
    return { label: 'CONVERTING', detail: 'Converting 8 bits into 1 byte while consuming up to 40 energy per second.', tone: 'active' };
  }
  if (item.itemType === 'kb-generator') {
    const bytes = Math.max(0, Number(item.state.byteInput) || 0);
    const kb = Math.max(0, Number(item.state.currency_kb) || 0);
    const capacity = Math.max(0, Number(item.state.kbCapacity ?? 25) || 0);
    const energy = bitGeneratorHasEnergy(item, index);
    if (capacity > 0 && kb >= capacity) return { label: 'OUTPUT FULL', detail: 'KB output buffer is full; connect an item pipe to export kilobytes.', tone: 'attention' };
    if (bytes <= 0) return { label: 'WAITING FOR BYTES', detail: 'Connect an item pipe from a Byte Generator or Storage containing bytes.', tone: 'idle' };
    if (!energy) return { label: 'NO ENERGY', detail: 'Connect an energy source with available energy.', tone: 'attention' };
    return { label: 'CONVERTING', detail: 'Converting 1,024 bytes into 1 KB while consuming up to 40 energy per second.', tone: 'active' };
  }
  if (item.itemType === 'storage') {
    const total = currencyTotal(item);
    return { label: total > 0 ? 'STORING RESOURCES' : 'EMPTY', detail: total > 0 ? `${Math.floor(total)} resource units stored.` : 'Waiting for items on an input pipe.', tone: total > 0 ? 'active' : 'idle' };
  }
  if (item.itemType === 'collector') {
    const total = currencyTotal(item);
    return { label: total > 0 ? 'READY TO COLLECT' : 'AWAITING CURRENCY', detail: total > 0 ? `${Math.floor(total)} resource units available to collect.` : 'No currency has arrived yet.', tone: total > 0 ? 'active' : 'idle' };
  }
  return { label: 'READY', detail: 'Object is placed on the board.', tone: 'idle' };
}
