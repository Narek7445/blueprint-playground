import { useEffect, useRef } from 'react';
import { Application, Container, Graphics } from 'pixi.js';
import { getItems } from '../engine/registry';
import { TILE_SIZE } from '../engine/geometry';
import { DESIGN } from '../engine/designSystem';
import { useEditorStore } from '../state/editorStore';

export default function PixiViewport() {
  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let app: Application | undefined;
    let unsubscribe: (() => void) | undefined;
    void (async () => {
      const instance = new Application();
      app = instance;
      await instance.init({ background: '#f7f9fc', antialias: true, resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true, resizeTo: host });
      if (disposed) { instance.destroy(true); return; }
      host.appendChild(instance.canvas);
      const world = new Container();
      instance.stage.addChild(world);
      const grid = new Graphics();
      for (let x = -80; x <= 80; x++) grid.moveTo(x * TILE_SIZE, -80 * TILE_SIZE).lineTo(x * TILE_SIZE, 80 * TILE_SIZE);
      for (let y = -80; y <= 80; y++) grid.moveTo(-80 * TILE_SIZE, y * TILE_SIZE).lineTo(80 * TILE_SIZE, y * TILE_SIZE);
      grid.stroke({ color: DESIGN.canvas.grid, alpha: 1, width: 1 });
      world.addChild(grid);
      const layer = new Container();
      world.addChild(layer);
      const draw = () => {
        if (disposed) return;
        const state = useEditorStore.getState();
        world.position.set(host.clientWidth / 2 + state.camera.x, host.clientHeight / 2 + state.camera.y);
        world.scale.set(state.camera.zoom);
        layer.removeChildren().forEach(child => child.destroy());
        for (const item of state.items) {
          const def = getItems().find(entry => entry.id === item.itemType);
          if (!def) continue;
          const graphic = new Graphics();
          const selected = state.selectedId === item.id;
          if (item.itemType === 'pipe') {
            const color = item.state.pipeType === 'item' ? 0x2684d9 : 0x8b5cf6;
            const pale = item.state.pipeType === 'item' ? 0xe6f2ff : 0xf0eaff;
            const center = TILE_SIZE / 2;
            graphic.roundRect(center - 8, 5, 16, TILE_SIZE - 10, 7).fill({ color: pale })
              .stroke({ color: selected ? DESIGN.canvas.selection : color, width: selected ? 2.5 : 1.5 });
            graphic.roundRect(5, center - 8, TILE_SIZE - 10, 16, 7).fill({ color: pale })
              .stroke({ color: selected ? DESIGN.canvas.selection : color, width: selected ? 2.5 : 1.5 });
            graphic.circle(center, center, 8).fill({ color }).stroke({ color: 0xffffff, width: 2 });
            graphic.position.set(item.x * TILE_SIZE, item.y * TILE_SIZE);
            graphic.rotation = item.rotation * Math.PI / 2;
            layer.addChild(graphic);
            continue;
          }
          if (item.itemType === 'energy-generator') {
            const palette = { surface: 0xe1f6eb, border: 0x15945d, core: 0x16a36a, detail: 0xffffff };
            graphic.roundRect(3, 3, TILE_SIZE - 6, TILE_SIZE - 6, 10).fill(palette.surface)
              .stroke({ color: selected ? DESIGN.canvas.selection : palette.border, width: selected ? 2.5 : 1.5 });
            graphic.circle(TILE_SIZE / 2, TILE_SIZE / 2, 11).fill(palette.core);
            graphic.moveTo(TILE_SIZE / 2, 12).lineTo(TILE_SIZE / 2, TILE_SIZE / 2 - 4).lineTo(TILE_SIZE / 2 + 9, TILE_SIZE / 2 + 7).stroke({ color: palette.detail, width: 2.5, cap: 'round', join: 'round' });
          } else {
            const enabled = item.state.enabled === true;
            const palette = enabled ? DESIGN.switch.enabled : DESIGN.switch.disabled;
            graphic.roundRect(DESIGN.switch.inset, DESIGN.switch.inset, TILE_SIZE - DESIGN.switch.inset * 2, TILE_SIZE - DESIGN.switch.inset * 2, DESIGN.switch.cornerRadius)
              .fill({ color: palette.surface })
              .stroke({ color: selected ? DESIGN.canvas.selection : palette.border, width: selected ? 2.5 : 1.25 });
            graphic.circle(TILE_SIZE / 2, TILE_SIZE / 2, DESIGN.switch.radius).fill({ color: palette.indicator });
            graphic.circle(TILE_SIZE / 2, TILE_SIZE / 2, DESIGN.switch.centerRadius).fill({ color: palette.center });
          }
          graphic.position.set(item.x * TILE_SIZE, item.y * TILE_SIZE);
          graphic.rotation = item.rotation * Math.PI / 2;
          layer.addChild(graphic);
        }
      };
      draw();
      unsubscribe = useEditorStore.subscribe(draw);
    })();
    return () => { disposed = true; unsubscribe?.(); if (app) app.destroy({ removeView: true }, { children: true }); host.replaceChildren(); };
  }, []);
  return <div className="pixi-host" ref={hostRef} aria-label="Blueprint Playground canvas" />;
}
