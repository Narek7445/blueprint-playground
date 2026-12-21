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
          const enabled = item.state.enabled === true;
          graphic.roundRect(DESIGN.item.inset, DESIGN.item.inset, TILE_SIZE - DESIGN.item.inset * 2, TILE_SIZE - DESIGN.item.inset * 2, DESIGN.item.cornerRadius)
            .fill({ color: DESIGN.item.surface })
            .stroke({ color: selected ? DESIGN.canvas.selection : DESIGN.item.border, width: selected ? 2.5 : 1.25 });
          // Center the status indicator precisely on the tile's midpoint.
          graphic.circle(TILE_SIZE / 2, TILE_SIZE / 2, DESIGN.switch.radius)
            .fill({ color: enabled ? DESIGN.switch.enabled : DESIGN.switch.disabled });
          graphic.circle(TILE_SIZE / 2, TILE_SIZE / 2, DESIGN.switch.centerRadius)
            .fill({ color: DESIGN.switch.center });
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
