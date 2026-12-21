import { describe, expect, it } from 'vitest';
import { buildPipePlacementPlan, calculateSignalLevels, findPipeRoutes, pipeExitsFrom, pipePorts } from './pipes';
import type { Direction, PlacedItem } from './types';

const node = (id: string, itemType: string, x: number, y: number, pipeRoute = 'left-right'): PlacedItem => ({
  id, itemType, x, y, rotation: 0,
  state: itemType === 'pipe' ? { pipeType: 'item', pipeRoute, transferRate: 10 } : {},
});

describe('pipe topology', () => {
  it('exposes all open ports on a tee and cross junction', () => {
    const tee = node('tee', 'pipe', 0, 0, 'tee-top');
    const cross = node('cross', 'pipe', 0, 0, 'cross');
    expect(pipePorts(tee).sort()).toEqual([1, 2, 3]);
    expect(pipePorts(cross).sort()).toEqual([0, 1, 2, 3]);
  });
  it('routes incoming flow through every other open tee port', () => {
    const tee = node('tee', 'pipe', 0, 0, 'tee-top');
    expect(pipeExitsFrom(tee, 3 as Direction).sort()).toEqual([1, 2]);
    expect(pipeExitsFrom(tee, 0 as Direction)).toEqual([]);
  });
  it('finds a destination through a branching junction', () => {
    const source = node('source', 'bit-generator', -1, 0);
    const tee = node('tee', 'pipe', 0, 0, 'tee-top');
    const storage = node('storage', 'storage', 1, 0);
    const collector = node('collector', 'collector', 0, 1);
    const routes = findPipeRoutes(source, [source, tee, storage, collector], 'item');
    expect(routes.map(route => route.target.id).sort()).toEqual(['collector', 'storage']);
    expect(routes.every(route => route.segments[0].id === 'tee')).toBe(true);
    expect(routes.find(route => route.target.id === 'storage')?.segments.map(segment => segment.id)).toEqual(['tee']);
    expect(routes.find(route => route.target.id === 'collector')?.segments.map(segment => segment.id)).toEqual(['tee']);
  });
  it('uses the same automatic junction plan for preview and placement', () => {
    const existing = node('existing', 'pipe', 1, 0, 'left-right');
    const plan = buildPipePlacementPlan([{ x: 0, y: 0 }, { x: 0, y: 1 }], [existing]);
    expect(plan).toHaveLength(2);
    expect(plan[0].pipeType).toBe('item');
    expect(plan[0].pipeRoute).toBe('tee-left');
  });

  it('returns an empty plan when a drag starts and ends on occupied cells', () => {
    const occupied = node('occupied', 'switch', 0, 0);
    expect(buildPipePlacementPlan([{ x: 0, y: 0 }], [occupied])).toEqual([]);
  });
  it('skips occupied starting cells and still plans the remaining drag path', () => {
    const source = node('source', 'bit-generator', -1, 0);
    const occupied = node('occupied', 'switch', 0, 0);
    const plan = buildPipePlacementPlan([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }], [source, occupied]);
    expect(plan.map(cell => [cell.x, cell.y])).toEqual([[1, 0], [2, 0]]);
    // The occupied switch blocks the connection to the generator, so the
    // remaining disconnected stroke correctly keeps the default transport type.
    expect(plan.every(cell => cell.pipeType === 'energy')).toBe(true);
  });

  it('detects item and energy pipe types from the block the route starts at', () => {
    const itemSource = node('item-source', 'bit-generator', -1, 0);
    const energySource = node('energy-source', 'energy-generator', -1, 2);
    const itemPlan = buildPipePlacementPlan([{ x: 0, y: 0 }], [itemSource]);
    const energyPlan = buildPipePlacementPlan([{ x: 0, y: 2 }], [energySource]);
    expect(itemPlan[0].pipeType).toBe('item');
    expect(energyPlan[0].pipeType).toBe('energy');
  });
  it('prefers a connected source block over a neighboring pipe default', () => {
    const itemSource = node('item-source', 'storage', -1, 0);
    const energyPipe = node('energy-pipe', 'pipe', 1, 0);
    energyPipe.state.pipeType = 'energy';
    const plan = buildPipePlacementPlan([{ x: 0, y: 0 }], [itemSource, energyPipe]);
    expect(plan[0].pipeType).toBe('item');
  });

  it('applies source-based type detection to every segment of a drawn stroke', () => {
    const itemSource = node('item-source', 'bit-generator', -1, 0);
    const itemStroke = buildPipePlacementPlan(
      [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }],
      [itemSource],
    );
    expect(itemStroke.map(segment => segment.pipeType)).toEqual(['item', 'item', 'item', 'item']);

    const energySource = node('energy-source', 'energy-generator', -1, 3);
    const energyStroke = buildPipePlacementPlan(
      [{ x: 0, y: 3 }, { x: 1, y: 3 }, { x: 2, y: 3 }, { x: 2, y: 4 }],
      [energySource],
    );
    expect(energyStroke.map(segment => segment.pipeType)).toEqual(['energy', 'energy', 'energy', 'energy']);
  });
  it('does not route through a pipe with a different transport type', () => {
    const source = node('source', 'bit-generator', -1, 0);
    const pipe = node('pipe', 'pipe', 0, 0);
    pipe.state.pipeType = 'energy';
    const storage = node('storage', 'storage', 1, 0);
    expect(findPipeRoutes(source, [source, pipe, storage], 'item')).toHaveLength(0);
  });
});



describe('signal pipe propagation', () => {
  const signalPipe = (id: string, x: number, level = 0, route = 'left-right'): PlacedItem => ({
    id, itemType: 'pipe', x, y: 0, rotation: 0, state: { pipeType: 'signal', pipeRoute: route, signalLevel: level },
  });
  it('reduces signal by one for every pipe tile and stops at zero', () => {
    const source: PlacedItem = { id: 'source', itemType: 'signal-block', x: -1, y: 0, rotation: 0, state: { signalLevel: 3 } };
    const pipes = [signalPipe('p1', 0), signalPipe('p2', 1), signalPipe('p3', 2), signalPipe('p4', 3)];
    const levels = calculateSignalLevels([source, ...pipes]);
    expect(pipes.map(pipe => levels.get(pipe.id) ?? 0)).toEqual([2, 1, 0, 0]);
  });
  it('uses switch output level one, so its first adjacent segment is zero', () => {
    const source: PlacedItem = { id: 'switch', itemType: 'switch', x: -1, y: 0, rotation: 0, state: { enabled: true, value: 1 } };
    const pipe = signalPipe('p1', 0);
    expect(calculateSignalLevels([source, pipe]).get(pipe.id)).toBe(0);
  });
  it('supports stronger signals from multiple sources and respects pipe directions', () => {
    const source: PlacedItem = { id: 'source', itemType: 'signal-block', x: -1, y: 0, rotation: 0, state: { signalLevel: 5 } };
    const first = signalPipe('p1', 0);
    const second = signalPipe('p2', 1);
    const blocked = signalPipe('p3', 2, 0, 'right-left');
    const levels = calculateSignalLevels([source, first, second, blocked]);
    expect(levels.get('p1')).toBe(4);
    expect(levels.get('p2')).toBe(3);
    expect(levels.get('p3') ?? 0).toBe(0);
  });
});
