import { useEffect, useRef } from 'react';
import { Application, Container, Graphics } from 'pixi.js';
import { getItems } from '../engine/registry';
import { TILE_SIZE } from '../engine/geometry';
import { DESIGN } from '../engine/designSystem';
import { pipePorts, arePipePortsConnected, pipeRouteSides, buildPipePlacementPlan } from '../engine/pipes';
import type { Direction, PlacedItem } from '../engine/types';
import { useEditorStore } from '../state/editorStore';
import { getNodeStatus } from '../engine/nodeStatus';
import { buildSpatialIndex, getCachedSpatialIndex, getNeighbor, querySpatialBounds } from '../engine/spatialIndex';
import { getNodeVisualStateSignature } from './visualSignature';
import type { SpatialIndex } from '../engine/spatialIndex';
import { getCurrencyTotal } from '../engine/currency';

const SIDE_VECTOR: Record<Direction, { x: number; y: number }> = {
  0: { x: 0, y: -1 }, 1: { x: 1, y: 0 }, 2: { x: 0, y: 1 }, 3: { x: -1, y: 0 },
};
function drawPipe(graphic: Graphics, item: PlacedItem, allItems: PlacedItem[], selected: boolean, phase = 0, flowing = false, index: SpatialIndex = buildSpatialIndex(allItems), status = getNodeStatus(item, allItems)) {
  const itemPipe = item.state.pipeType === 'item', signalPipe = item.state.pipeType === 'signal';
  const signalActive = Number(item.state.signalLevel ?? 0) > 0;
  const color = signalPipe ? (signalActive ? 0x20a66a : 0x9aa4b2) : itemPipe ? 0x2684d9 : 0x8b5cf6;
  const pale = signalPipe ? (signalActive ? 0xe3f7eb : 0xedf0f3) : itemPipe ? 0xe6f2ff : 0xf0eaff;
  const center = TILE_SIZE / 2, edge = 2, ports = pipePorts(item);
  const sides = pipeRouteSides(item);
  const connected = (side: Direction) => {
    const other = getNeighbor(item, side, index);
    return !!other && arePipePortsConnected(item, side, other, ((side + 2) % 4) as Direction);
  };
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
  if (flowing) {
    if (sides) {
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
    } else {
      for (let index = 0; index < ports.length; index++) {
        const t = (phase + index / ports.length) % 1;
        const vector = SIDE_VECTOR[ports[index]];
        const point = { x: center + vector.x * (center - edge) * t, y: center + vector.y * (center - edge) * t };
        graphic.circle(point.x, point.y, 3.2).fill({ color: 0xffffff, alpha: 0.95 });
        graphic.circle(point.x, point.y, 5.2).stroke({ color: itemPipe ? 0x8fcaff : 0xc4a7ff, alpha: 0.55, width: 1.2 });
      }
    }
  }
  const statusColor = status.tone === 'active' ? 0x22a06b : status.tone === 'attention' ? 0xd97706 : 0x98a2b3;
  graphic.circle(TILE_SIZE - 7, 7, 4).fill({ color: 0xffffff });
  graphic.circle(TILE_SIZE - 7, 7, 2.7).fill({ color: statusColor });
  graphic.position.set(item.x * TILE_SIZE, item.y * TILE_SIZE);
}

function drawPipeFlow(graphic: Graphics, item: PlacedItem, phase: number) {
  const center = TILE_SIZE / 2, edge = 2;
  const ports = pipePorts(item), sides = pipeRouteSides(item);
  const itemPipe = item.state.pipeType === 'item';
  const point = (x: number, y: number) => {
    graphic.circle(x, y, 3.2).fill({ color: 0xffffff, alpha: 0.96 });
    graphic.circle(x, y, 5.2).stroke({ color: itemPipe ? 0x8fcaff : 0xc4a7ff, alpha: 0.55, width: 1.2 });
  };
  if (sides) {
    const from = SIDE_VECTOR[sides.from], to = SIDE_VECTOR[sides.to];
    const pointAt = (t: number) => {
      if (t < 0.5) {
        const k = t * 2;
        return { x: center + from.x * (center - edge) * (1 - k), y: center + from.y * (center - edge) * (1 - k) };
      }
      const k = (t - 0.5) * 2;
      return { x: center + to.x * (center - edge) * k, y: center + to.y * (center - edge) * k };
    };
    for (let i = 0; i < 3; i++) {
      const p = pointAt((phase + i / 3) % 1);
      point(p.x, p.y);
    }
  } else {
    for (let i = 0; i < ports.length; i++) {
      const t = (phase + i / ports.length) % 1;
      const vector = SIDE_VECTOR[ports[i]];
      point(center + vector.x * (center - edge) * t, center + vector.y * (center - edge) * t);
    }
  }
  graphic.position.set(item.x * TILE_SIZE, item.y * TILE_SIZE);
}

export default function PixiViewport() {
  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = hostRef.current; if (!host) return;
    let disposed = false, app: Application | undefined, unsubscribe: (() => void) | undefined, animationPhase = 0;
    const graphicsById = new Map<string, { graphic: Graphics; signature: string }>();
    const flowGraphicsById = new Map<string, Graphics>();
    let visibleFlowingPipes: PlacedItem[] = [];
    let indexedItems: PlacedItem[] | null = null;
    let liveIds = new Set<string>();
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
      const animationLayer = new Container(); world.addChild(animationLayer);
      const previewLayer = new Container(); world.addChild(previewLayer);
      const definitions = new Map(getItems().map(entry => [entry.id, entry]));
      const drawAnimation = () => {
        for (const item of visibleFlowingPipes) {
          let graphic = flowGraphicsById.get(item.id);
          if (!graphic) {
            graphic = new Graphics();
            flowGraphicsById.set(item.id, graphic);
            animationLayer.addChild(graphic);
          }
          graphic.clear();
          drawPipeFlow(graphic, item, animationPhase);
        }
      };
      const draw = () => {
        if (disposed) return;
        const state = useEditorStore.getState();
        world.position.set(host.clientWidth / 2 + state.camera.x, host.clientHeight / 2 + state.camera.y);
        world.scale.set(state.camera.zoom);
        for (const entry of graphicsById.values()) entry.graphic.visible = false;
        for (const child of previewLayer.removeChildren()) child.destroy();
        const index = getCachedSpatialIndex(state.items);
        if (indexedItems !== state.items) {
          indexedItems = state.items;
          liveIds = new Set(state.items.map(item => item.id));
        }
        const visibleMinX = Math.floor((-host.clientWidth / 2 - state.camera.x) / state.camera.zoom / TILE_SIZE) - 2;
        const visibleMaxX = Math.ceil((host.clientWidth / 2 - state.camera.x) / state.camera.zoom / TILE_SIZE) + 2;
        const visibleMinY = Math.floor((-host.clientHeight / 2 - state.camera.y) / state.camera.zoom / TILE_SIZE) - 2;
        const visibleMaxY = Math.ceil((host.clientHeight / 2 - state.camera.y) / state.camera.zoom / TILE_SIZE) + 2;
        const visibleItems = querySpatialBounds(index, visibleMinX, visibleMinY, visibleMaxX, visibleMaxY);
        for (const [id, entry] of graphicsById) if (!liveIds.has(id)) { entry.graphic.destroy(); graphicsById.delete(id); }
        visibleFlowingPipes = visibleItems.filter(item => item.itemType === 'pipe' && item.state.flowing === true);
        const activeFlowIds = new Set(visibleFlowingPipes.map(item => item.id));
        for (const [id, graphic] of flowGraphicsById) {
          if (!activeFlowIds.has(id)) { graphic.destroy(); flowGraphicsById.delete(id); }
        }
        const selectedIds = new Set(state.selectedIds);
        for (const item of visibleItems) {
          const def = definitions.get(item.itemType); if (!def) continue;
          const selected = selectedIds.has(item.id) || state.selectedId === item.id;
          const status = getNodeStatus(item, state.items, index);
          const localTopology = item.itemType === 'pipe' ? pipePorts(item).map(side => {
            const neighbor = getNeighbor(item, side, index);
            return neighbor ? `${side}:${neighbor.id}:${neighbor.state.pipeType}:${neighbor.state.pipeRoute}:${neighbor.rotation}` : `${side}:empty`;
          }).join(',') : '';
          const signature = getNodeVisualStateSignature(item) + '|' + item.x + '|' + item.y + '|' + item.rotation + '|' + Number(selected) + '|' + status.tone + '|' + status.label + '|' + status.detail + '|' + localTopology;
          const cached = graphicsById.get(item.id);
          const graphic = cached?.graphic ?? new Graphics();
          if (cached?.signature === signature) { graphic.visible = true; continue; }
          graphic.clear();
          if (item.itemType === 'pipe') {
            drawPipe(graphic, item, state.items, selected, 0, false, index, status);
            graphic.visible = true;
            if (!cached) layer.addChild(graphic);
            graphicsById.set(item.id, { graphic, signature });
            continue;
          }
          if (item.itemType === 'storage') {
            const amount = getCurrencyTotal(item.state), capacity = Math.max(1, Number(item.state.capacity) || 1000);
            const ratio = Math.min(1, amount / capacity);
            graphic.roundRect(4, 4, TILE_SIZE - 8, TILE_SIZE - 8, 7).fill({ color: def.visual?.surface ?? 0xe7f3ff }).stroke({ color: selected ? DESIGN.canvas.selection : def.visual?.border ?? 0x3287c9, width: selected ? 2.5 : 1.5 });
            for (let row = 0; row < 3; row++) graphic.roundRect(12, 10 + row * 11, TILE_SIZE - 24, 7, 2).fill({ color: def.visual?.accent ?? 0x3287c9, alpha: 0.28 + ratio * 0.65 });
          } else if (item.itemType === 'collector') {
            const color = def.visual?.accent ?? 0xe05252;
            graphic.roundRect(4, 4, TILE_SIZE - 8, TILE_SIZE - 8, 8)
              .fill({ color: def.visual?.surface ?? 0xffeeee })
              .stroke({ color: selected ? DESIGN.canvas.selection : def.visual?.border ?? color, width: selected ? 2.5 : 1.5 });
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
            graphic.roundRect(8, 9, TILE_SIZE - 16, TILE_SIZE - 18, 6).fill({ color: def.visual?.surface ?? 0xe1f7f5 }).stroke({ color: selected ? DESIGN.canvas.selection : def.visual?.border ?? 0x0e9f9a, width: selected ? 2.5 : 1.5 });
            graphic.roundRect(TILE_SIZE / 2 - 6, 5, 12, 5, 2).fill({ color: def.visual?.accent ?? 0x0e9f9a });
            if (ratio > 0) graphic.roundRect(11, TILE_SIZE - 12 - ratio * (TILE_SIZE - 26), TILE_SIZE - 22, ratio * (TILE_SIZE - 26), 3).fill({ color: def.visual?.accent ?? 0x0e9f9a });
            graphic.moveTo(TILE_SIZE / 2, 15).lineTo(TILE_SIZE / 2, 25).stroke({ color: 0xffffff, width: 2.5, cap: 'round' });
          } else if (item.itemType === 'bit-generator') {
            graphic.roundRect(4, 4, TILE_SIZE - 8, TILE_SIZE - 8, 8).fill({ color: def.visual?.surface ?? 0xfff4dc }).stroke({ color: selected ? DESIGN.canvas.selection : def.visual?.border ?? 0xc58a25, width: selected ? 2.5 : 1.5 });
            graphic.roundRect(TILE_SIZE / 2 - 10, TILE_SIZE / 2 - 10, 20, 20, 4).fill({ color: def.visual?.accent ?? 0xd69a32 });
            for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) {
              graphic.rect(TILE_SIZE / 2 - 6 + col * 7, TILE_SIZE / 2 - 6 + row * 7, 4, 4).fill({ color: 0xffffff });
            }
            for (let pin = 0; pin < 2; pin++) {
              const offset = TILE_SIZE / 2 - 5 + pin * 10;
              graphic.moveTo(offset, 4).lineTo(offset, 1).stroke({ color: def.visual?.accent ?? 0xc58a25, width: 2 });
              graphic.moveTo(offset, TILE_SIZE - 4).lineTo(offset, TILE_SIZE - 1).stroke({ color: 0xc58a25, width: 2 });
              graphic.moveTo(4, offset).lineTo(1, offset).stroke({ color: 0xc58a25, width: 2 });
              graphic.moveTo(TILE_SIZE - 4, offset).lineTo(TILE_SIZE - 1, offset).stroke({ color: 0xc58a25, width: 2 });
            }
          } else if (item.itemType === 'byte-generator') {
            const color = def.visual?.accent ?? 0x7658d6;
            const ratio = Math.min(1, Math.max(0, Number(item.state.currency_bytes) || 0) / Math.max(1, Number(item.state.byteCapacity ?? 25) || 25));
            graphic.roundRect(4, 4, TILE_SIZE - 8, TILE_SIZE - 8, 8).fill({ color: def.visual?.surface ?? 0xf0ebff }).stroke({ color: selected ? DESIGN.canvas.selection : def.visual?.border ?? color, width: selected ? 2.5 : 1.5 });
            graphic.roundRect(10, 10, TILE_SIZE - 20, TILE_SIZE - 20, 5).fill({ color, alpha: 0.12 + ratio * 0.12 }).stroke({ color, width: 1.8 });
            for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) graphic.roundRect(14 + col * 11, 14 + row * 11, 7, 7, 1.5).fill({ color });
            graphic.moveTo(12, 39).lineTo(39, 12).stroke({ color, width: 1.5, alpha: 0.35 });
          } else if (item.itemType === 'kb-generator') {
            const color = def.visual?.accent ?? 0x2684d9;
            const capacity = Math.max(1, Number(item.state.kbCapacity ?? 25) || 25);
            const outputRatio = Math.min(1, Math.max(0, Number(item.state.currency_kb) || 0) / capacity);
            const inputRatio = Math.min(1, Math.max(0, Number(item.state.byteInput) || 0) / Math.max(1, Number(item.state.byteInputCapacity ?? 2048) || 2048));
            graphic.roundRect(4, 4, TILE_SIZE - 8, TILE_SIZE - 8, 8)
              .fill({ color: def.visual?.surface ?? 0xe8f3ff })
              .stroke({ color: selected ? DESIGN.canvas.selection : def.visual?.border ?? color, width: selected ? 2.5 : 1.5 });
            graphic.roundRect(10, 10, TILE_SIZE - 20, TILE_SIZE - 20, 5)
              .fill({ color, alpha: 0.10 + outputRatio * 0.12 })
              .stroke({ color, width: 1.8 });
            // Draw the same KB monogram used by the inventory icon, with a small
            // output meter so the board representation reflects stored kilobytes.
            graphic.moveTo(15, 15).lineTo(15, 34)
              .moveTo(15, 24).lineTo(25, 15)
              .moveTo(15, 24).lineTo(25, 34)
              .stroke({ color, width: 2.8, cap: 'round', join: 'round' });
            graphic.moveTo(29, 15).lineTo(29, 34)
              .moveTo(29, 15).lineTo(34, 15).lineTo(37, 18).lineTo(37, 21).lineTo(34, 24).lineTo(29, 24)
              .moveTo(29, 24).lineTo(35, 24).lineTo(38, 27).lineTo(38, 31).lineTo(35, 34).lineTo(29, 34)
              .stroke({ color, width: 2.2, cap: 'round', join: 'round' });
            graphic.roundRect(10, TILE_SIZE - 8, TILE_SIZE - 20, 3, 1.5).fill({ color, alpha: 0.16 });
            if (inputRatio > 0) graphic.roundRect(10, TILE_SIZE - 8, (TILE_SIZE - 20) * inputRatio, 3, 1.5).fill({ color, alpha: 0.55 });
            if (outputRatio > 0) graphic.roundRect(10, TILE_SIZE - 5, (TILE_SIZE - 20) * outputRatio, 2, 1).fill({ color });
          } else if (item.itemType === 'signal-block') {
            const color = def.visual?.accent ?? 0x20a66a;
            graphic.roundRect(4, 4, TILE_SIZE - 8, TILE_SIZE - 8, 8).fill({ color: def.visual?.surface ?? 0xe4f7ec }).stroke({ color: selected ? DESIGN.canvas.selection : def.visual?.border ?? color, width: selected ? 2.5 : 1.5 });
            graphic.moveTo(10, 34).lineTo(17, 18).lineTo(23, 42).lineTo(29, 27).lineTo(36, 27).stroke({ color, width: 3, cap: 'round', join: 'round' });
            graphic.circle(TILE_SIZE - 7, 7, 4).fill({ color: 0xffffff });
            graphic.circle(TILE_SIZE - 7, 7, 2.7).fill({ color: Number(item.state.signalLevel) > 0 ? 0x22a06b : 0x98a2b3 });
          } else if (item.itemType === 'energy-generator') {
            const palette = { surface: def.visual?.surface ?? 0xe1f6eb, border: def.visual?.border ?? 0x15945d, core: def.visual?.accent ?? 0x16a36a, detail: 0xffffff };
            graphic.roundRect(3, 3, TILE_SIZE - 6, TILE_SIZE - 6, 10).fill(palette.surface).stroke({ color: selected ? DESIGN.canvas.selection : palette.border, width: selected ? 2.5 : 1.5 });
            graphic.circle(TILE_SIZE / 2, TILE_SIZE / 2, 11).fill(palette.core);
            graphic.moveTo(TILE_SIZE / 2, 12).lineTo(TILE_SIZE / 2, TILE_SIZE / 2 - 4).lineTo(TILE_SIZE / 2 + 9, TILE_SIZE / 2 + 7).stroke({ color: palette.detail, width: 2.5, cap: 'round', join: 'round' });
          } else {
            const enabled = item.state.enabled === true, palette = enabled ? DESIGN.switch.enabled : DESIGN.switch.disabled;
            graphic.roundRect(DESIGN.switch.inset, DESIGN.switch.inset, TILE_SIZE - DESIGN.switch.inset * 2, TILE_SIZE - DESIGN.switch.inset * 2, DESIGN.switch.cornerRadius).fill({ color: palette.surface }).stroke({ color: selected ? DESIGN.canvas.selection : palette.border, width: selected ? 2.5 : 1.25 });
            graphic.circle(TILE_SIZE / 2, TILE_SIZE / 2, DESIGN.switch.radius).fill({ color: palette.indicator });
            graphic.circle(TILE_SIZE / 2, TILE_SIZE / 2, DESIGN.switch.centerRadius).fill({ color: palette.center });
          }
          const statusColor = status.tone === 'active' ? 0x22a06b : status.tone === 'attention' ? 0xd97706 : 0x98a2b3;
          graphic.circle(TILE_SIZE - 7, 7, 4).fill({ color: 0xffffff });
          graphic.circle(TILE_SIZE - 7, 7, 2.7).fill({ color: statusColor });
          graphic.position.set(item.x * TILE_SIZE, item.y * TILE_SIZE);
          graphic.rotation = item.rotation * Math.PI / 2;
          graphic.visible = true;
          if (!cached) layer.addChild(graphic);
          graphicsById.set(item.id, { graphic, signature });
        }
        if (state.activeTool === 'place' && state.activeItemId === 'pipe' && state.pipePreview.length) {
          const previewPlan = buildPipePlacementPlan(state.pipePreview, state.items, 'energy');
          const previewItems = previewPlan.map((entry, index): PlacedItem => ({
            id: `preview-${index}`, itemType: 'pipe', x: entry.x, y: entry.y, rotation: 0,
            state: { pipeType: entry.pipeType, pipeRoute: entry.pipeRoute },
          }));
          const previewItemsWithState = [...state.items, ...previewItems];
          const previewIndex = buildSpatialIndex(previewItemsWithState);
          for (const item of previewItems) {
            const ghost = new Graphics();
            const previewColor = item.state.pipeType === 'item' ? 0x2684d9 : item.state.pipeType === 'signal' ? 0x9aa4b2 : 0x8b5cf6;
            ghost.roundRect(2, 2, TILE_SIZE - 4, TILE_SIZE - 4, 7)
              .fill({ color: previewColor, alpha: 0.12 })
              .stroke({ color: previewColor, alpha: 0.35, width: 1.5 });
            drawPipe(ghost, item, previewItemsWithState, false, animationPhase, false, previewIndex);
            ghost.alpha = 0.42;
            previewLayer.addChild(ghost);
          }
        }
        drawAnimation();
      };
      draw(); unsubscribe = useEditorStore.subscribe(draw);
      instance.ticker.add(() => {
        if (!visibleFlowingPipes.length) return;
        animationPhase = (animationPhase + 0.012) % 1;
        drawAnimation();
      });
    })();
    return () => { disposed = true; unsubscribe?.(); if (app) app.destroy({ removeView: true }, { children: true }); host.replaceChildren(); };
  }, []);
  return <div className="pixi-host" ref={hostRef} aria-label="Blueprint Playground canvas" />;
}
