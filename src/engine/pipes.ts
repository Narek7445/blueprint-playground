import type { Direction, PlacedItem } from './types';

export type PipeRoute =
  | 'left-right' | 'right-left' | 'left-top' | 'top-left'
  | 'left-bottom' | 'bottom-left' | 'right-top' | 'top-right'
  | 'right-bottom' | 'bottom-right' | 'top-bottom' | 'bottom-top'
  | 'tee-top' | 'tee-right' | 'tee-bottom' | 'tee-left' | 'cross';

export const PIPE_TYPES = ['energy', 'item'] as const;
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
