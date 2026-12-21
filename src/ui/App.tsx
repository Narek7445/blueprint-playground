import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { MouseEvent, PointerEvent, WheelEvent } from 'react';
import { getItems } from '../engine/registry';
import '../engine/items/registerDefaults';
import { TILE_SIZE, worldToCell } from '../engine/geometry';
import type { Cell } from '../engine/types';
import { useEditorStore } from '../state/editorStore';
import PixiViewport from '../rendering/PixiViewport';
import Toolbar from './Toolbar';
import Inspector from './Inspector';
import { formatNumber } from '../engine/formatNumber';
import CurrencyIcon from './CurrencyIcon';
import ByteIcon from './ByteIcon';
import NodeHoverCard from './NodeHoverCard';
import { getAt, getCachedSpatialIndex } from '../engine/spatialIndex';

export default function App() {
  const camera = useEditorStore(s => s.camera);
  const setCamera = useEditorStore(s => s.setCamera);
  const activeTool = useEditorStore(s => s.activeTool);
  const canUndo = useEditorStore(s => s.canUndo);
  const canRedo = useEditorStore(s => s.canRedo);
  const undo = useEditorStore(s => s.undo);
  const redo = useEditorStore(s => s.redo);
  const placeItem = useEditorStore(s => s.placeItem);
  const toggleSelectionAt = useEditorStore(s => s.toggleSelectionAt);
  const selectAt = useEditorStore(s => s.selectAt);
  const clearSelection = useEditorStore(s => s.clearSelection);
  const selectInRect = useEditorStore(s => s.selectInRect);
  const itemsCount = useEditorStore(s => s.items.length);
  const currencyBalances = useEditorStore(s => s.currencyBalances);
  const selectedCount = useEditorStore(s => s.selectedIds.length);
  const activeItemId = useEditorStore(s => s.activeItemId);
  const placePipePath = useEditorStore(s => s.placePipePath);
  const setPipePreview = useEditorStore(s => s.setPipePreview);
  const pipePath = useRef<Cell[] | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  const marqueeRef = useRef<{ x: number; y: number; worldX: number; worldY: number } | null>(null);
  const [marquee, setMarquee] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [contextOpen, setContextOpen] = useState(false);
  const [hoveredNode, setHoveredNode] = useState<{ id: string; x: number; y: number } | null>(null);
  const getCell = useCallback((cx: number, cy: number) => {
    const r = hostRef.current?.getBoundingClientRect();
    if (!r) return { x: 0, y: 0 };
    return worldToCell((cx - r.left - r.width / 2 - camera.x) / camera.zoom, (cy - r.top - r.height / 2 - camera.y) / camera.zoom);
  }, [camera]);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'KeyE' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const state = useEditorStore.getState();
        const selected = state.items.filter(item => state.selectedIds.includes(item.id) || (!state.selectedIds.length && item.id === state.selectedId));
        if (selected.some(item => item.itemType === 'pipe')) {
          e.preventDefault();
          e.stopPropagation();
          state.cycleSelectedPipeType();
          return;
        }
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement || (e.target instanceof HTMLElement && e.target.isContentEditable)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
      if (e.code === 'Digit1' || e.code === 'Numpad1') useEditorStore.getState().setTool('select');
      if (e.key === 'Delete' || e.key === 'Backspace') useEditorStore.getState().deleteSelected();
      if (e.key === 'Escape') clearSelection();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); useEditorStore.getState().selectAll(); }
      if (e.code === 'Space') document.body.classList.add('space-pan');
    };
    const up = (e: KeyboardEvent) => { if (e.code === 'Space') document.body.classList.remove('space-pan'); };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); document.body.classList.remove('space-pan'); };
  }, [clearSelection, redo, undo]);
  useEffect(() => {
    const fixedStep = 0.1;
    const maxCatchUpSteps = 5;
    let previous = performance.now();
    let accumulator = 0;
    let frame = 0;
    const tick = (now: number) => {
      if (document.hidden) {
        previous = now;
        accumulator = 0;
      } else {
        accumulator += Math.min(0.25, Math.max(0, (now - previous) / 1000));
        previous = now;
        let steps = 0;
        while (accumulator >= fixedStep && steps < maxCatchUpSteps) {
          useEditorStore.getState().advanceEnergy(fixedStep);
          accumulator -= fixedStep;
          steps++;
        }
        if (steps === maxCatchUpSteps) accumulator = Math.min(accumulator, fixedStep);
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, []);
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button === 1 || e.button === 2 || document.body.classList.contains('space-pan')) {
      drag.current = { x: e.clientX, y: e.clientY, cx: camera.x, cy: camera.y };
      e.currentTarget.setPointerCapture(e.pointerId); return;
    }
    const c = getCell(e.clientX, e.clientY);
    if (activeTool === 'select' && e.shiftKey) {
      const bounds = e.currentTarget.getBoundingClientRect();
      marqueeRef.current = { x: e.clientX - bounds.left, y: e.clientY - bounds.top, worldX: c.x, worldY: c.y };
      setMarquee({ left: e.clientX - bounds.left, top: e.clientY - bounds.top, width: 0, height: 0 });
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    if (activeTool === 'select') { setHoveredNode(null); setContextOpen(false); toggleSelectionAt(c.x, c.y); return; }
    if (activeItemId === 'pipe') {
      pipePath.current = [{ x: c.x, y: c.y }];
      setPipePreview(pipePath.current);
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    placeItem(c.x, c.y);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (marqueeRef.current) {
      const bounds = e.currentTarget.getBoundingClientRect(), start = marqueeRef.current;
      const x = e.clientX - bounds.left, y = e.clientY - bounds.top;
      setMarquee({ left: Math.min(start.x, x), top: Math.min(start.y, y), width: Math.abs(x - start.x), height: Math.abs(y - start.y) });
      return;
    }
    if (drag.current) { const d = drag.current; setCamera({ x: d.cx + e.clientX - d.x, y: d.cy + e.clientY - d.y }); return; }
    const path = pipePath.current;
    if (!path) {
      if (activeTool === 'select' && !contextOpen) {
        const cell = getCell(e.clientX, e.clientY);
        const found = getAt(getCachedSpatialIndex(useEditorStore.getState().items), cell.x, cell.y);
        setHoveredNode(current => current?.id === found?.id ? current : found ? { id: found.id, x: found.x, y: found.y } : null);
      } else setHoveredNode(null);
      return;
    }
    const target = getCell(e.clientX, e.clientY);
    let current = path[path.length - 1];
    const visited = new Set(path.map(cell => `${cell.x},${cell.y}`));
    const append = (x: number, y: number) => {
      const key = `${x},${y}`;
      if (visited.has(key)) return;
      visited.add(key);
      path.push({ x, y }); current = { x, y };
    };
    const dx = target.x - current.x, dy = target.y - current.y;
    const sx = Math.sign(dx), sy = Math.sign(dy);
    for (let i = 0; i < Math.abs(dx); i++) append(current.x + sx, current.y);
    for (let i = 0; i < Math.abs(dy); i++) append(current.x, current.y + sy);
    setPipePreview([...path]);
  };
  const finishPipePath = (e?: PointerEvent<HTMLDivElement>) => {
    if (marqueeRef.current && e) {
      const start = marqueeRef.current, end = getCell(e.clientX, e.clientY);
      selectInRect(start.worldX, start.worldY, end.x, end.y, true);
      marqueeRef.current = null; setMarquee(null); return;
    }
    if (pipePath.current?.length) placePipePath(pipePath.current);
    pipePath.current = null;
    setPipePreview([]);
    drag.current = null;
  };
  const onNodeDoubleClick = (e: MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const cell = getCell(e.clientX, e.clientY);
    const found = [...useEditorStore.getState().items].reverse().find(item => item.x === cell.x && item.y === cell.y);
    if (!found) return;
    selectAt(cell.x, cell.y);
    setContextOpen(true);
  };
  useEffect(() => {
    if (!contextOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setContextOpen(false); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [contextOpen]);
  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const r = hostRef.current?.getBoundingClientRect(); if (!r) return;
    const px = e.clientX - r.left - r.width / 2, py = e.clientY - r.top - r.height / 2;
    const wx = (px - camera.x) / camera.zoom, wy = (py - camera.y) / camera.zoom;
    const zoom = Math.min(3, Math.max(0.25, camera.zoom * Math.exp(-e.deltaY * 0.001)));
    setCamera({ zoom, x: px - wx * zoom, y: py - wy * zoom });
  };
  const activeName = getItems().find(i => i.id === activeItemId)?.name ?? 'Item';
  return <main className="app-shell">
    <header className="topbar"><div className="brand-mark">BP</div><div className="brand-copy"><strong>Blueprint Playground</strong><span>LOGIC SANDBOX</span></div><div className="topbar-spacer" /><div className="currency-balances" aria-label="Currency balances">{Object.entries(currencyBalances).filter(([, amount]) => amount > 0 || true).map(([currency, amount]) => <div className="currency-chip" title={currency} key={currency}>{currency === 'bits' ? <CurrencyIcon className="currency-icon" /> : currency === 'bytes' ? <ByteIcon className="currency-icon" /> : <span className="currency-code">{currency.slice(0, 3).toUpperCase()}</span>}<strong>{formatNumber(Math.floor(amount))}</strong></div>)}</div><div className="status-chip"><span />{formatNumber(itemsCount)} OBJECTS</div><div className="history-actions" aria-label="Edit history"><button className="top-action history-action" onClick={undo} disabled={!canUndo} title="Undo (Ctrl+Z)" aria-label="Undo"><span aria-hidden="true">↶</span> Undo <kbd>Ctrl Z</kbd></button><button className="top-action history-action" onClick={redo} disabled={!canRedo} title="Redo (Ctrl+Y or Ctrl+Shift+Z)" aria-label="Redo"><span aria-hidden="true">↷</span> Redo <kbd>Ctrl Y</kbd></button></div><button className="top-action" onClick={() => setCamera({ x: 0, y: 0, zoom: 1 })}>Reset view</button></header>
    <div className="workspace"><section className="canvas-area">
      <div className="canvas-toolbar"><span>{activeTool === 'place' ? activeItemId === 'pipe' ? 'PIPE · HOLD + DRAG TO DRAW' : 'PLACE · ' + activeName : 'SELECT · SHIFT + DRAG TO MULTI-SELECT'}</span><span>{Math.round(camera.zoom * 100)}% ZOOM</span></div>
      <div className="canvas-interaction" ref={hostRef} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={finishPipePath} onPointerLeave={() => setHoveredNode(null)} onPointerCancel={() => { setHoveredNode(null); pipePath.current = null; setPipePreview([]); drag.current = null; marqueeRef.current = null; setMarquee(null); }} onDoubleClick={onNodeDoubleClick} onWheel={onWheel}
        onContextMenu={e => { e.preventDefault(); setHoveredNode(null); const c = getCell(e.clientX, e.clientY); selectAt(c.x, c.y); }}>
        <PixiViewport />{hoveredNode && activeTool === 'select' && !contextOpen ? <NodeHoverCard itemId={hoveredNode.id} left={hostRef.current ? Math.min(Math.max(120, hostRef.current.clientWidth / 2 + camera.x + (hoveredNode.x * TILE_SIZE + TILE_SIZE / 2) * camera.zoom), Math.max(120, hostRef.current.clientWidth - 120)) : 0} top={hostRef.current ? hostRef.current.clientHeight / 2 + camera.y + hoveredNode.y * TILE_SIZE * camera.zoom + (hostRef.current.clientHeight / 2 + camera.y + hoveredNode.y * TILE_SIZE * camera.zoom < 150 ? TILE_SIZE * camera.zoom + 12 : -10) : 0} below={!!hostRef.current && hostRef.current.clientHeight / 2 + camera.y + hoveredNode.y * TILE_SIZE * camera.zoom < 150} /> : null}{marquee ? <div className="selection-marquee" style={marquee} /> : null}<div className="canvas-crosshair" />
      </div>
      <div className="canvas-footer"><span>SCROLL TO ZOOM</span><span>SPACE + DRAG TO PAN</span><span>SHIFT + DRAG SELECT</span><span>E PIPE TYPE</span><span>DEL DELETE</span></div>
      <Toolbar />
    </section></div>
    {contextOpen && createPortal(<div className="context-overlay" role="presentation" onPointerDown={event => { if (event.target === event.currentTarget) setContextOpen(false); }}><div className="context-dialog" role="dialog" aria-modal="true" aria-label="Node context"><Inspector onClose={() => setContextOpen(false)} /></div></div>, document.body)}
    <footer className="bottom-bar"><span>ENGINE <b>ONLINE</b></span><span>GRID {TILE_SIZE} × {TILE_SIZE}</span><span>{selectedCount ? selectedCount + ' SELECTED' : 'NO SELECTION'}</span><span className="version">FOUNDATION BUILD 0.3.0</span></footer>
  </main>;
}
