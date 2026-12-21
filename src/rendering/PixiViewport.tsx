import { useEffect, useRef } from 'react';
import { Application, Container, Graphics } from 'pixi.js';
import { getItems } from '../engine/registry';
import { TILE_SIZE } from '../engine/geometry';
import { DESIGN } from '../engine/designSystem';
import { pipePorts, arePipePortsConnected, pipeRouteSides } from '../engine/pipes';
import type { Cell, Direction, PlacedItem } from '../engine/types';
import { useEditorStore } from '../state/editorStore';
import { getNodeStatus } from '../engine/nodeStatus';

const SIDE_VECTOR: Record<Direction, { x: number; y: number }> = {
  0: { x: 0, y: -1 }, 1: { x: 1, y: 0 }, 2: { x: 0, y: 1 }, 3: { x: -1, y: 0 },
};
function drawPipe(graphic: Graphics, item: PlacedItem, allItems: PlacedItem[], selected: boolean, phase = 0, flowing = false) {
  const itemPipe = item.state.pipeType === 'item';
  const color = itemPipe ? 0x2684d9 : 0x8b5cf6, pale = itemPipe ? 0xe6f2ff : 0xf0eaff;
  const center = TILE_SIZE / 2, edge = 2, ports = pipePorts(item);
  const sides = pipeRouteSides(item);
  const connected = (side: Direction) => allItems.some(other =>
    other.id !== item.id && arePipePortsConnected(item, side, other, ((side + 2) % 4) as Direction));
  graphic.circle(center, center, 11).fill({ color: pale }).stroke({ color: selected ? DESIGN.canvas.selection : color, width: selected ? 2.5 : 1.5 });
  for (const side of ports) {
    const vector = SIDE_VECTOR[side], endX = center + vector.x * (center - edge), endY = center + vector.y * (center - edge);
    graphic.moveTo(center, center).lineTo(endX, endY).stroke({ color, width: 13, cap: 'round' });
    graphic.circle(endX, endY, connected(side) ? 5 : 4).fill({ color: connected(side) ? 0xffffff : color })
      .stroke({ color, width: connected(side) ? 2 : 1 });
  }
  if (sides) {
    const v = SIDE_VECTOR[sides.to], tipX = center + v.x * 13, tipY = center + v.y * 13;
    const backX = tipX - v.x * 7, backY = tipY - v.y * 7;
    const perpX = -v.y * 4, perpY = v.x * 4;
    graphic.moveTo(tipX, tipY).lineTo(backX + perpX, backY + perpY).lineTo(backX - perpX, backY - perpY).closePath().fill({ color: 0xffffff });
  } else {
    graphic.circle(center, center, 5).fill({ color: 0xffffff }).stroke({ color, width: 2 });
  }
  if (flowing && sides) {
    const from = SIDE_VECTOR[sides.from], to = SIDE_VECTOR[sides.to];
    const pointAt = (t: number) => {
      if (t < 0.5) {
        const k = t * 2;
        return { x: center + from.x * (center - edge) * (1 - k), y: center + from.y * (center - edge) * (1 - k) };
      }
      const k = (t - 0.5) * 2;
      return { x: center + to.x * (center - edge) * k, y: center + to.y * (center - edge) * k };
    };
    for (let index = 0; index < 3; index++) {
      const point = pointAt((phase + index / 3) % 1);
      graphic.circle(point.x, point.y, 3.2).fill({ color: 0xffffff, alpha: 0.95 });
      graphic.circle(point.x, point.y, 5.2).stroke({ color: itemPipe ? 0x8fcaff : 0xc4a7ff, alpha: 0.55, width: 1.2 });
    }
  }
  const status = getNodeStatus(item, allItems);
  const statusColor = status.tone === 'active' ? 0x22a06b : status.tone === 'attention' ? 0xd97706 : 0x98a2b3;
  graphic.circle(TILE_SIZE - 7, 7, 4).fill({ color: 0xffffff });
  graphic.circle(TILE_SIZE - 7, 7, 2.7).fill({ color: statusColor });
  graphic.position.set(item.x * TILE_SIZE, item.y * TILE_SIZE);
}
export default function PixiViewport() {
  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = hostRef.current; if (!host) return;
    let disposed = false, app: Application | undefined, unsubscribe: (() => void) | undefined, animationPhase = 0;
    void (async () => {
      const instance = new Application(); app = instance;
      await instance.init({ background: '#f7f9fc', antialias: true, resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true, resizeTo: host });
      if (disposed) { instance.destroy(true); return; }
      host.appendChild(instance.canvas);
      const world = new Container(); instance.stage.addChild(world);
      const grid = new Graphics();
      for (let x = -80; x <= 80; x++) grid.moveTo(x * TILE_SIZE, -80 * TILE_SIZE).lineTo(x * TILE_SIZE, 80 * TILE_SIZE);
      for (let y = -80; y <= 80; y++) grid.moveTo(-80 * TILE_SIZE, y * TILE_SIZE).lineTo(80 * TILE_SIZE, y * TILE_SIZE);
      grid.stroke({ color: DESIGN.canvas.grid, alpha: 1, width: 1 }); world.addChild(grid);
      const layer = new Container(); world.addChild(layer);
      const draw = () => {
        if (disposed) return;
        const state = useEditorStore.getState();
        world.position.set(host.clientWidth / 2 + state.camera.x, host.clientHeight / 2 + state.camera.y);
        world.scale.set(state.camera.zoom);
        layer.removeChildren().forEach(child => child.destroy());
        const flowingPipeIds = new Set<string>();
        const energyPipes = state.items.filter(item => item.itemType === 'pipe' && item.state.pipeType === 'energy');
        const visitedPipes = new Set<string>();
        for (const firstPipe of energyPipes) {
          if (visitedPipes.has(firstPipe.id)) continue;
          const queue = [firstPipe], network: PlacedItem[] = [];
          visitedPipes.add(firstPipe.id);
          while (queue.length) {
            const current = queue.shift()!;
            network.push(current);
            for (const candidate of energyPipes) {
              if (visitedPipes.has(candidate.id)) continue;
              if (pipePorts(current).some(side => arePipePortsConnected(current, side, candidate, ((side + 2) % 4) as Direction))) {
                visitedPipes.add(candidate.id);
                queue.push(candidate);
              }
            }
          }
          const hasPower = state.items.some(device => {
            if (device.itemType !== 'energy-generator' && device.itemType !== 'battery') return false;
            if (Math.max(0, Number(device.state.energy) || 0) <= 0) return false;
            return network.some(pipe => {
              const dx = device.x - pipe.x, dy = device.y - pipe.y;
              const side = dx === 0 && dy === -1 ? 0 : dx === 1 && dy === 0 ? 1 : dx === 0 && dy === 1 ? 2 : dx === -1 && dy === 0 ? 3 : -1;
              return side >= 0 && pipePorts(pipe).includes(side as Direction);
            });
          });
          if (hasPower) network.forEach(pipe => flowingPipeIds.add(pipe.id));
        }
        const itemPipes = state.items.filter(item => item.itemType === 'pipe' && item.state.pipeType === 'item');
        const visitedItems = new Set<string>();
        for (const firstPipe of itemPipes) {
          if (visitedItems.has(firstPipe.id)) continue;
          const queue = [firstPipe], network: PlacedItem[] = [];
          visitedItems.add(firstPipe.id);
          while (queue.length) {
            const current = queue.shift()!;
            network.push(current);
            for (const candidate of itemPipes) {
              if (visitedItems.has(candidate.id)) continue;
              if (pipePorts(current).some(side => arePipePortsConnected(current, side, candidate, ((side + 2) % 4) as Direction))) {
                visitedItems.add(candidate.id); queue.push(candidate);
              }
            }
          }
          const hasCurrency = state.items.some(device => device.itemType === 'bit-generator' && Number(device.state.bitBuffer) > 0 &&
            network.some(pipe => Math.abs(device.x - pipe.x) + Math.abs(device.y - pipe.y) === 1));
          if (hasCurrency) network.forEach(pipe => flowingPipeIds.add(pipe.id));
        }
        for (const item of state.items) {
          const def = getItems().find(entry => entry.id === item.itemType); if (!def) continue;
          const graphic = new Graphics(), selected = state.selectedIds.includes(item.id) || state.selectedId === item.id;
          if (item.itemType === 'pipe') {
            drawPipe(graphic, item, state.items, selected, animationPhase, flowingPipeIds.has(item.id)); layer.addChild(graphic); continue;
          }
          if (item.itemType === 'storage') {
            const amount = Math.max(0, Number(item.state.bitAmount) || 0), capacity = Math.max(1, Number(item.state.capacity) || 1000);
            const ratio = Math.min(1, amount / capacity);
            graphic.roundRect(4, 4, TILE_SIZE - 8, TILE_SIZE - 8, 7).fill({ color: 0xe7f3ff }).stroke({ color: selected ? DESIGN.canvas.selection : 0x3287c9, width: selected ? 2.5 : 1.5 });
            for (let row = 0; row < 3; row++) graphic.roundRect(12, 10 + row * 11, TILE_SIZE - 24, 7, 2).fill({ color: 0x3287c9, alpha: 0.28 + ratio * 0.65 });
          } else if (item.itemType === 'collector') {
            const color = 0xe05252;
            graphic.roundRect(4, 4, TILE_SIZE - 8, TILE_SIZE - 8, 8)
              .fill({ color: 0xffeeee })
              .stroke({ color: selected ? DESIGN.canvas.selection : color, width: selected ? 2.5 : 1.5 });
            // Match the bucket-and-plus Collector icon used by the hotbar and inventory.
            graphic.moveTo(11, 14)
              .lineTo(TILE_SIZE - 11, 14)
              .lineTo(TILE_SIZE - 14, TILE_SIZE - 10)
              .lineTo(14, TILE_SIZE - 10)
              .closePath()
              .stroke({ color, width: 2.2, join: 'round' });
            graphic.moveTo(TILE_SIZE / 2 - 4, TILE_SIZE / 2 + 1)
              .lineTo(TILE_SIZE / 2 + 4, TILE_SIZE / 2 + 1)
              .moveTo(TILE_SIZE / 2, TILE_SIZE / 2 - 3)
              .lineTo(TILE_SIZE / 2, TILE_SIZE / 2 + 5)
              .stroke({ color, width: 2.2, cap: 'round' });
          } else if (item.itemType === 'battery') {
            const capacity = Math.max(0, Number(item.state.capacity) || 0), energy = Math.max(0, Number(item.state.energy) || 0);
            const ratio = capacity > 0 ? Math.min(1, energy / capacity) : 0;
            graphic.roundRect(8, 9, TILE_SIZE - 16, TILE_SIZE - 18, 6).fill({ color: 0xe1f7f5 }).stroke({ color: selected ? DESIGN.canvas.selection : 0x0e9f9a, width: selected ? 2.5 : 1.5 });
            graphic.roundRect(TILE_SIZE / 2 - 6, 5, 12, 5, 2).fill({ color: 0x0e9f9a });
            if (ratio > 0) graphic.roundRect(11, TILE_SIZE - 12 - ratio * (TILE_SIZE - 26), TILE_SIZE - 22, ratio * (TILE_SIZE - 26), 3).fill({ color: 0x0e9f9a });
            graphic.moveTo(TILE_SIZE / 2, 15).lineTo(TILE_SIZE / 2, 25).stroke({ color: 0xffffff, width: 2.5, cap: 'round' });
          } else if (item.itemType === 'bit-generator') {
            graphic.roundRect(4, 4, TILE_SIZE - 8, TILE_SIZE - 8, 8).fill({ color: 0xfff4dc }).stroke({ color: selected ? DESIGN.canvas.selection : 0xc58a25, width: selected ? 2.5 : 1.5 });
            graphic.roundRect(TILE_SIZE / 2 - 10, TILE_SIZE / 2 - 10, 20, 20, 4).fill({ color: 0xd69a32 });
            for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) {
              graphic.rect(TILE_SIZE / 2 - 6 + col * 7, TILE_SIZE / 2 - 6 + row * 7, 4, 4).fill({ color: 0xffffff });
            }
            for (let pin = 0; pin < 2; pin++) {
              const offset = TILE_SIZE / 2 - 5 + pin * 10;
              graphic.moveTo(offset, 4).lineTo(offset, 1).stroke({ color: 0xc58a25, width: 2 });
              graphic.moveTo(offset, TILE_SIZE - 4).lineTo(offset, TILE_SIZE - 1).stroke({ color: 0xc58a25, width: 2 });
              graphic.moveTo(4, offset).lineTo(1, offset).stroke({ color: 0xc58a25, width: 2 });
              graphic.moveTo(TILE_SIZE - 4, offset).lineTo(TILE_SIZE - 1, offset).stroke({ color: 0xc58a25, width: 2 });
            }
          } else if (item.itemType === 'energy-generator') {
            const palette = { surface: 0xe1f6eb, border: 0x15945d, core: 0x16a36a, detail: 0xffffff };
            graphic.roundRect(3, 3, TILE_SIZE - 6, TILE_SIZE - 6, 10).fill(palette.surface).stroke({ color: selected ? DESIGN.canvas.selection : palette.border, width: selected ? 2.5 : 1.5 });
            graphic.circle(TILE_SIZE / 2, TILE_SIZE / 2, 11).fill(palette.core);
            graphic.moveTo(TILE_SIZE / 2, 12).lineTo(TILE_SIZE / 2, TILE_SIZE / 2 - 4).lineTo(TILE_SIZE / 2 + 9, TILE_SIZE / 2 + 7).stroke({ color: palette.detail, width: 2.5, cap: 'round', join: 'round' });
          } else {
            const enabled = item.state.enabled === true, palette = enabled ? DESIGN.switch.enabled : DESIGN.switch.disabled;
            graphic.roundRect(DESIGN.switch.inset, DESIGN.switch.inset, TILE_SIZE - DESIGN.switch.inset * 2, TILE_SIZE - DESIGN.switch.inset * 2, DESIGN.switch.cornerRadius).fill({ color: palette.surface }).stroke({ color: selected ? DESIGN.canvas.selection : palette.border, width: selected ? 2.5 : 1.25 });
            graphic.circle(TILE_SIZE / 2, TILE_SIZE / 2, DESIGN.switch.radius).fill({ color: palette.indicator });
            graphic.circle(TILE_SIZE / 2, TILE_SIZE / 2, DESIGN.switch.centerRadius).fill({ color: palette.center });
          }
          const nodeStatus = getNodeStatus(item, state.items);
          const statusColor = nodeStatus.tone === 'active' ? 0x22a06b : nodeStatus.tone === 'attention' ? 0xd97706 : 0x98a2b3;
          graphic.circle(TILE_SIZE - 7, 7, 4).fill({ color: 0xffffff });
          graphic.circle(TILE_SIZE - 7, 7, 2.7).fill({ color: statusColor });
          graphic.position.set(item.x * TILE_SIZE, item.y * TILE_SIZE);
          graphic.rotation = item.rotation * Math.PI / 2; layer.addChild(graphic);
        }
        if (state.activeTool === 'place' && state.activeItemId === 'pipe' && state.pipePreview.length) {
          const occupied = new Set(state.items.map(item => `${item.x},${item.y}`));
          const cells = state.pipePreview.filter(cell => !occupied.has(`${cell.x},${cell.y}`));
          const sideNames = ['top', 'right', 'bottom', 'left'];
          const directionBetween = (a: Cell, b: Cell): Direction => {
            if (b.x > a.x) return 1;
            if (b.x < a.x) return 3;
            if (b.y > a.y) return 2;
            return 0;
          };
          const previewItems = cells.map((cell, index): PlacedItem => {
            const previous = cells[index - 1], next = cells[index + 1];
            const incoming = previous ? directionBetween(cell, previous) : null;
            const outgoing = next ? directionBetween(cell, next) : null;
            const from = incoming ?? (outgoing === null ? 3 : ((outgoing + 2) % 4) as Direction);
            const to = outgoing ?? (incoming === null ? 1 : ((incoming + 2) % 4) as Direction);
            return {
              id: `preview-${index}`, itemType: 'pipe', x: cell.x, y: cell.y, rotation: 0,
              state: { pipeType: 'energy', pipeRoute: `${sideNames[from]}-${sideNames[to]}` },
            };
          });
          for (const item of previewItems) {
            const ghost = new Graphics();
            ghost.roundRect(2, 2, TILE_SIZE - 4, TILE_SIZE - 4, 7)
              .fill({ color: 0x8b5cf6, alpha: 0.12 })
              .stroke({ color: 0x8b5cf6, alpha: 0.35, width: 1.5 });
            drawPipe(ghost, item, [...state.items, ...previewItems], false);
            ghost.alpha = 0.42;
            layer.addChild(ghost);
          }
        }
      };
      draw(); unsubscribe = useEditorStore.subscribe(draw);
      instance.ticker.add(() => {
        if (!useEditorStore.getState().items.some(item => item.itemType === 'pipe')) return;
        animationPhase = (animationPhase + 0.012) % 1;
        draw();
      });
    })();
    return () => { disposed = true; unsubscribe?.(); if (app) app.destroy({ removeView: true }, { children: true }); host.replaceChildren(); };
  }, []);
  return <div className="pixi-host" ref={hostRef} aria-label="Blueprint Playground canvas" />;
}
