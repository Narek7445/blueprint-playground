import { useEffect, useRef } from 'react';
import { Application, Container, Graphics, Text } from 'pixi.js';
import { getItems } from '../engine/registry';
import { TILE_SIZE } from '../engine/geometry';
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
      await instance.init({ background: '#0b0e14', antialias: true, resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true, resizeTo: host });
      if (disposed) { instance.destroy(true); return; }
      host.appendChild(instance.canvas);
      const world = new Container();
      instance.stage.addChild(world);
      const grid = new Graphics();
      for (let x = -80; x <= 80; x++) grid.moveTo(x * TILE_SIZE, -80 * TILE_SIZE).lineTo(x * TILE_SIZE, 80 * TILE_SIZE);
      for (let y = -80; y <= 80; y++) grid.moveTo(-80 * TILE_SIZE, y * TILE_SIZE).lineTo(80 * TILE_SIZE, y * TILE_SIZE);
      grid.stroke({ color: 0x222936, alpha: 0.72, width: 1 });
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
          const g = new Graphics();
          const selected = state.selectedId === item.id;
          g.roundRect(4, 4, TILE_SIZE - 8, TILE_SIZE - 8, 9).fill({ color: def.color, alpha: 0.16 }).stroke({ color: selected ? 0xffffff : def.color, width: selected ? 2.5 : 1.5 });
          if (item.itemType === 'switch') g.circle(24, 22, 8).fill({ color: item.state.enabled ? 0xf0b84b : 0x5c6472 });
          else if (item.itemType === 'node') g.circle(24, 22, 5).fill({ color: 0x60a5fa });
          else g.moveTo(12, 24).lineTo(36, 24).stroke({ color: def.color, width: 3 }).moveTo(30, 18).lineTo(38, 24).lineTo(30, 30).stroke({ color: def.color, width: 3 });
          g.position.set(item.x * TILE_SIZE, item.y * TILE_SIZE);
          g.rotation = item.rotation * Math.PI / 2;
          layer.addChild(g);
          const label = new Text({ text: def.name, style: { fontFamily: 'Arial', fontSize: 9, fill: '#d8e0ec' } });
          label.anchor.set(0.5, 0);
          label.position.set(item.x * TILE_SIZE + 24, item.y * TILE_SIZE + 38);
          layer.addChild(label);
        }
      };
      draw();
      unsubscribe = useEditorStore.subscribe(draw);
    })();
    return () => { disposed = true; unsubscribe?.(); if (app) app.destroy({ removeView: true }, { children: true }); host.replaceChildren(); };
  }, []);
  return <div className="pixi-host" ref={hostRef} aria-label="Blueprint Playground canvas" />;
}
