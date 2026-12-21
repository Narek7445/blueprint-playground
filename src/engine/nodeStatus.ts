import type { Direction, PlacedItem } from './types';
import { arePipePortsConnected, pipePorts } from './pipes';

export type NodeStatusTone = 'active' | 'idle' | 'attention';
export interface NodeStatus { label: string; detail: string; tone: NodeStatusTone; connections?: number }

const adjacent = (a: PlacedItem, b: PlacedItem) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
const currencyTotal = (item: PlacedItem) => Object.entries(item.state)
  .filter(([key, value]) => key.startsWith('currency_') && Number(value) > 0)
  .reduce((sum, [, value]) => sum + Number(value), Math.max(0, Number(item.state.bitAmount) || 0));

function bitGeneratorHasEnergy(generator: PlacedItem, items: PlacedItem[]) {
  const directSources = items.filter(item =>
    (item.itemType === 'energy-generator' || item.itemType === 'battery') &&
    adjacent(generator, item) && Number(item.state.energy) > 0);
  if (directSources.length) return true;
  const energyPipes = items.filter(item => item.itemType === 'pipe' && item.state.pipeType === 'energy');
  const visited = new Set<string>();
  for (const first of energyPipes.filter(pipe => adjacent(generator, pipe))) {
    if (visited.has(first.id)) continue;
    const queue = [first];
    visited.add(first.id);
    while (queue.length) {
      const current = queue.shift()!;
      if (items.some(device => (device.itemType === 'energy-generator' || device.itemType === 'battery') &&
        Number(device.state.energy) > 0 && adjacent(current, device) &&
        pipePorts(current).some(side => {
          const dx = device.x - current.x, dy = device.y - current.y;
          const deviceSide = (dx === 0 && dy === -1 ? 0 : dx === 1 && dy === 0 ? 1 : dx === 0 && dy === 1 ? 2 : dx === -1 && dy === 0 ? 3 : -1);
          return side === deviceSide;
        }))) return true;
      for (const candidate of energyPipes) {
        if (visited.has(candidate.id)) continue;
        const connected = pipePorts(current).some(side =>
          arePipePortsConnected(current, side, candidate, ((side + 2) % 4) as Direction));
        if (connected) { visited.add(candidate.id); queue.push(candidate); }
      }
    }
  }
  return false;
}

export function getNodeStatus(item: PlacedItem, items: PlacedItem[]): NodeStatus {
  if (item.itemType === 'switch') {
    const enabled = item.state.enabled === true;
    return { label: enabled ? 'ACTIVE' : 'DISABLED', detail: enabled ? 'Output signal is 1.' : 'Output signal is 0.', tone: enabled ? 'active' : 'idle' };
  }
  if (item.itemType === 'pipe') {
    const connections = pipePorts(item).filter(side => items.some(other =>
      other.id !== item.id && arePipePortsConnected(item, side, other, ((side + 2) % 4) as Direction))).length;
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
    const hasSwitch = items.some(other => other.itemType === 'switch' && other.state.enabled === true && adjacent(item, other));
    const hasEnergy = bitGeneratorHasEnergy(item, items);
    const hasOutput = items.some(other => other.itemType === 'pipe' && other.state.pipeType === 'item' && adjacent(item, other));
    if (capacity > 0 && stored >= capacity) return { label: 'BUFFER FULL', detail: 'Production is paused until bits are transferred out.', tone: 'attention' };
    if (!hasSwitch) return { label: 'WAITING FOR SIGNAL', detail: 'Connect an enabled Switch to provide signal 1.', tone: 'idle' };
    if (!hasEnergy) return { label: 'NO ENERGY', detail: 'Connect an energy source with available energy.', tone: 'attention' };
    return { label: 'PRODUCING', detail: hasOutput ? 'Signal and energy requirements are satisfied; bits can be exported.' : 'Producing into the internal buffer. Add an item pipe to export bits.', tone: 'active' };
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
