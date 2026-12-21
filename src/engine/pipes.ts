import type { Cell, Direction, PlacedItem } from './types';
import { buildSpatialIndex, getNeighbor } from './spatialIndex';

export type PipeRoute =
  | 'left-right' | 'right-left' | 'left-top' | 'top-left'
  | 'left-bottom' | 'bottom-left' | 'right-top' | 'top-right'
  | 'right-bottom' | 'bottom-right' | 'top-bottom' | 'bottom-top'
  | 'tee-top' | 'tee-right' | 'tee-bottom' | 'tee-left' | 'cross';

export const PIPE_TYPES = ['energy', 'item', 'signal'] as const;
export type PipeType = typeof PIPE_TYPES[number];

export const PIPE_ROUTE_OPTIONS: { value: PipeRoute; label: string }[] = [
  { value: 'left-right', label: 'Left → Right' },
  { value: 'right-left', label: 'Right → Left' },
  { value: 'left-top', label: 'Left → Top' },
  { value: 'top-left', label: 'Top → Left' },
  { value: 'left-bottom', label: 'Left → Bottom' },
  { value: 'bottom-left', label: 'Bottom → Left' },
  { value: 'right-top', label: 'Right → Top' },
  { value: 'top-right', label: 'Top → Right' },
  { value: 'right-bottom', label: 'Right → Bottom' },
  { value: 'bottom-right', label: 'Bottom → Right' },
  { value: 'top-bottom', label: 'Top → Bottom' },
  { value: 'bottom-top', label: 'Bottom → Top' },
  { value: 'tee-top', label: 'Three-way · Top closed' },
  { value: 'tee-right', label: 'Three-way · Right closed' },
  { value: 'tee-bottom', label: 'Three-way · Bottom closed' },
  { value: 'tee-left', label: 'Three-way · Left closed' },
  { value: 'cross', label: 'Four-way intersection' },
];

export const PIPE_SIDE: Record<string, Direction> = { top: 0, right: 1, bottom: 2, left: 3 };
export const PIPE_SIDE_NAMES = ['top', 'right', 'bottom', 'left'] as const;

export function pipeRouteSides(item: PlacedItem): { from: Direction; to: Direction } | null {
  const route = String(item.state.pipeRoute ?? 'left-right');
  if (route === 'cross' || route.startsWith('tee-')) return null;
  const [from, to] = route.split('-');
  if (!(from in PIPE_SIDE) || !(to in PIPE_SIDE)) return { from: 3, to: 1 };
  return {
    from: ((PIPE_SIDE[from] + item.rotation) % 4) as Direction,
    to: ((PIPE_SIDE[to] + item.rotation) % 4) as Direction,
  };
}

export function pipePorts(item: PlacedItem): Direction[] {
  const route = String(item.state.pipeRoute ?? 'left-right');
  if (route === 'cross') return [0, 1, 2, 3];
  if (route.startsWith('tee-')) {
    const closed = PIPE_SIDE[route.slice(4)];
    return ([0, 1, 2, 3] as Direction[])
      .filter(side => side !== ((closed + item.rotation) % 4));
  }
  const sides = pipeRouteSides(item);
  return sides ? [sides.from, sides.to] : [];
}

export function arePipePortsConnected(a: PlacedItem, aSide: Direction, b: PlacedItem, bSide: Direction): boolean {
  if (a.itemType !== 'pipe' || b.itemType !== 'pipe') return false;
  if (a.state.pipeType !== b.state.pipeType) return false;
  if (a.x + (aSide === 1 ? 1 : aSide === 3 ? -1 : 0) !== b.x ||
      a.y + (aSide === 2 ? 1 : aSide === 0 ? -1 : 0) !== b.y) return false;
  if (((aSide + 2) % 4) !== bSide) return false;
  return pipePorts(a).includes(aSide) && pipePorts(b).includes(bSide);
}


/** Returns legal exits when a resource enters a pipe through entrySide. */
export function pipeExitsFrom(item: PlacedItem, entrySide: Direction): Direction[] {
  const ports = pipePorts(item);
  if (!ports.includes(entrySide)) return [];
  const route = String(item.state.pipeRoute ?? 'left-right');
  if (route === 'cross' || route.startsWith('tee-')) return ports.filter(side => side !== entrySide);
  const sides = pipeRouteSides(item);
  return sides && sides.from === entrySide ? [sides.to] : [];
}

export interface PipeDestinationRoute {
  target: PlacedItem;
  segments: PlacedItem[];
}

/**
 * Finds reachable Storage / Collector destinations using directed pipe flow.
 * Tee and cross junctions may branch from the entry port to every other open port.
 */
export function findPipeRoutes(source: PlacedItem, items: PlacedItem[], pipeType: string, index = buildSpatialIndex(items)): PipeDestinationRoute[] {
  const queue: Array<{ pipe: PlacedItem; entry: Direction; key: string }> = [];
  const discovered = new Set<string>();
  const previous = new Map<string, string | null>();
  const pipesByKey = new Map<string, PlacedItem>();
  const destinations = new Map<string, PipeDestinationRoute>();

  const enqueue = (pipe: PlacedItem, entry: Direction, parent: string | null) => {
    const key = pipe.id + ':' + entry;
    if (discovered.has(key)) return;
    discovered.add(key);
    previous.set(key, parent);
    pipesByKey.set(key, pipe);
    queue.push({ pipe, entry, key });
  };
  const buildSegments = (key: string) => {
    const segments: PlacedItem[] = [];
    let cursor: string | null = key;
    while (cursor) {
      const pipe = pipesByKey.get(cursor);
      if (pipe) segments.push(pipe);
      cursor = previous.get(cursor) ?? null;
    }
    segments.reverse();
    return segments;
  };

  for (const side of [0, 1, 2, 3] as Direction[]) {
    const neighbor = getNeighbor(source, side, index);
    const entry = ((side + 2) % 4) as Direction;
    if (neighbor?.itemType === 'pipe' && neighbor.state.pipeType === pipeType && pipePorts(neighbor).includes(entry)) {
      enqueue(neighbor, entry, null);
    }
  }

  let cursor = 0;
  while (cursor < queue.length) {
    const current = queue[cursor++];

    for (const exit of pipeExitsFrom(current.pipe, current.entry)) {
      const neighbor = getNeighbor(current.pipe, exit, index);
      if (!neighbor) continue;
      if (neighbor.itemType === 'storage' || neighbor.itemType === 'collector' || neighbor.itemType === 'byte-generator') {
        if (!destinations.has(neighbor.id)) {
          destinations.set(neighbor.id, { target: neighbor, segments: buildSegments(current.key) });
        }
        continue;
      }
      if (neighbor.itemType !== 'pipe' || neighbor.state.pipeType !== pipeType) continue;
      const nextEntry = ((exit + 2) % 4) as Direction;
      if (!pipePorts(neighbor).includes(nextEntry)) continue;
      enqueue(neighbor, nextEntry, current.key);
    }
  }
  return [...destinations.values()];
}


export interface PipePlacementPlanEntry extends Cell {
  pipeType: string;
  pipeRoute: PipeRoute;
}

/** Shared route planner used by both the live placement preview and final placement. */
export function buildPipePlacementPlan(cells: Cell[], existingItems: PlacedItem[], defaultPipeType = 'energy'): PipePlacementPlanEntry[] {
  const occupied = new Set(existingItems.map(item => `${item.x},${item.y}`));
  const path: Cell[] = [];
  const visited = new Set<string>();
  for (const cell of cells) {
    const key = `${cell.x},${cell.y}`;
    if (occupied.has(key) || visited.has(key)) continue;
    visited.add(key);
    path.push(cell);
  }
  if (!path.length) return [];
  const index = buildSpatialIndex(existingItems);
  const directionBetween = (a: Cell, b: Cell): Direction => {
    if (b.x > a.x) return 1;
    if (b.x < a.x) return 3;
    if (b.y > a.y) return 2;
    return 0;
  };
  // Detect the transport type once at the beginning of a drawn stroke, then
  // keep it consistent across every segment, including turns.
  const firstNext = path[1];
  const firstFrom = firstNext ? ((directionBetween(path[0], firstNext) + 2) % 4) as Direction : 3;
  const firstAnchor: PlacedItem = { id: 'pipe-preview-anchor', itemType: 'pipe', x: path[0].x, y: path[0].y, rotation: 0, state: {} };
  const firstSource = getNeighbor(firstAnchor, firstFrom, index);
  const detectedPathType = firstSource?.itemType === 'energy-generator' || firstSource?.itemType === 'battery'
    ? 'energy'
    : firstSource?.itemType === 'bit-generator' || firstSource?.itemType === 'byte-generator' || firstSource?.itemType === 'storage' || firstSource?.itemType === 'collector'
      ? 'item'
      : firstSource?.itemType === 'switch' || firstSource?.itemType === 'signal-block'
        ? 'signal'
        : undefined;
  return path.map((cell, position) => {
    const previous = path[position - 1];
    const next = path[position + 1];
    const incoming = previous ? directionBetween(cell, previous) : null;
    const outgoing = next ? directionBetween(cell, next) : null;
    const from = incoming ?? (outgoing === null ? 3 : ((outgoing + 2) % 4) as Direction);
    const to = outgoing ?? (incoming === null ? 1 : ((incoming + 2) % 4) as Direction);
    const anchor: PlacedItem = { id: 'pipe-preview-anchor', itemType: 'pipe', x: cell.x, y: cell.y, rotation: 0, state: {} };
    const adjacentPipes = ([0, 1, 2, 3] as Direction[]).map(side => {
      const neighbor = getNeighbor(anchor, side, index);
      return neighbor?.itemType === 'pipe' && pipePorts(neighbor).includes(((side + 2) % 4) as Direction) ? neighbor : undefined;
    });
    const fromNeighbor = getNeighbor(anchor, from, index);
    const sourceType = fromNeighbor?.itemType === 'energy-generator' || fromNeighbor?.itemType === 'battery'
      ? 'energy'
      : fromNeighbor?.itemType === 'bit-generator' || fromNeighbor?.itemType === 'byte-generator' || fromNeighbor?.itemType === 'storage' || fromNeighbor?.itemType === 'collector'
        ? 'item'
        : fromNeighbor?.itemType === 'switch' || fromNeighbor?.itemType === 'signal-block'
          ? 'signal'
          : undefined;
    const pipeType = String(detectedPathType ?? sourceType ?? adjacentPipes.find(Boolean)?.state.pipeType ?? defaultPipeType);
    const ports = new Set<Direction>([from, to]);
    for (const side of [0, 1, 2, 3] as Direction[]) {
      if (ports.has(side)) continue;
      const neighbor = adjacentPipes[side];
      if (neighbor?.state.pipeType === pipeType) ports.add(side);
    }
    const pipeRoute = ports.size === 4 ? 'cross' : ports.size === 3
      ? `tee-${(['top', 'right', 'bottom', 'left'] as const).find((_, side) => !ports.has(side as Direction))}`
      : `${['top', 'right', 'bottom', 'left'][from]}-${['top', 'right', 'bottom', 'left'][to]}`;
    return { x: cell.x, y: cell.y, pipeType, pipeRoute: pipeRoute as PipeRoute };
  });
}


/** Computes the strongest signal reaching each signal-pipe tile. Every pipe tile attenuates the signal by one. */
export function calculateSignalLevels(items: PlacedItem[], index = buildSpatialIndex(items)): Map<string, number> {
  const levels = new Map<string, number>();
  const bestAtEntry = new Map<string, number>();
  const queue: Array<{ pipe: PlacedItem; entry: Direction; level: number }> = [];
  const enqueue = (pipe: PlacedItem, entry: Direction, level: number) => {
    const key = pipe.id + ':' + entry;
    if (level <= (bestAtEntry.get(key) ?? -1)) return;
    bestAtEntry.set(key, level);
    levels.set(pipe.id, Math.max(levels.get(pipe.id) ?? 0, level));
    if (level > 0) queue.push({ pipe, entry, level });
  };
  for (const source of items) {
    const output = source.itemType === 'switch'
      ? (source.state.enabled === true ? 1 : 0)
      : source.itemType === 'signal-block'
        ? Math.max(0, Math.floor(Number(source.state.signalLevel) || 0))
        : 0;
    if (output <= 0) continue;
    for (const side of [0, 1, 2, 3] as Direction[]) {
      const pipe = getNeighbor(source, side, index);
      const entry = ((side + 2) % 4) as Direction;
      if (pipe?.itemType === 'pipe' && pipe.state.pipeType === 'signal' && pipeExitsFrom(pipe, entry).length > 0) {
        enqueue(pipe, entry, Math.max(0, output - 1));
      }
    }
  }
  let cursor = 0;
  while (cursor < queue.length) {
    const current = queue[cursor++];
    if (bestAtEntry.get(current.pipe.id + ':' + current.entry) !== current.level) continue;
    const nextLevel = current.level - 1;
    if (nextLevel < 0) continue;
    for (const exit of pipeExitsFrom(current.pipe, current.entry)) {
      const next = getNeighbor(current.pipe, exit, index);
      const nextEntry = ((exit + 2) % 4) as Direction;
      if (next?.itemType === 'pipe' && next.state.pipeType === 'signal' && pipeExitsFrom(next, nextEntry).length > 0) {
        enqueue(next, nextEntry, nextLevel);
      }
    }
  }
  return levels;
}
