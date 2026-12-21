import { PIPE_ROUTE_OPTIONS, type PipeRoute } from '../engine/pipes';

export function PipeRouteTilePreview({ route, color }: { route: PipeRoute; color: string }) {
  const sides = ['top', 'right', 'bottom', 'left'] as const;
  const points = [{ x: 20, y: 3 }, { x: 37, y: 20 }, { x: 20, y: 37 }, { x: 3, y: 20 }];
  const isJunction = route === 'cross' || route.startsWith('tee-');
  const closed = route.startsWith('tee-') ? sides.indexOf(route.slice(4) as typeof sides[number]) : -1;
  const [fromName, toName] = route.split('-');
  const from = sides.indexOf(fromName as typeof sides[number]);
  const to = sides.indexOf(toName as typeof sides[number]);
  const open = route === 'cross' ? [0, 1, 2, 3] : route.startsWith('tee-') ? [0, 1, 2, 3].filter(side => side !== closed) : [from, to];
  const arrow = (side: number) => {
    const p = points[side], angle = Math.atan2(p.y - 20, p.x - 20);
    const tip = { x: 20 + Math.cos(angle) * 15, y: 20 + Math.sin(angle) * 15 };
    const base = { x: 20 + Math.cos(angle) * 8, y: 20 + Math.sin(angle) * 8 };
    return <polygon key={side} points={`${tip.x},${tip.y} ${base.x - Math.sin(angle) * 3.5},${base.y + Math.cos(angle) * 3.5} ${base.x + Math.sin(angle) * 3.5},${base.y - Math.cos(angle) * 3.5}`} fill={color} />;
  };
  return <svg className="pipe-route-glyph" viewBox="0 0 40 40" aria-hidden="true">
    {open.map(side => <line key={side} x1={points[side].x} y1={points[side].y} x2="20" y2="20" stroke={color} strokeWidth="5" strokeLinecap="round" />)}
    {(isJunction ? open : [to]).map(arrow)}
    <circle cx="20" cy="20" r="3" fill={color} />
  </svg>;
}
export function PipeRouteGrid({ value, pipeType, onChange }: { value: string; pipeType: string; onChange: (value: PipeRoute) => void }) {
  const color = pipeType === 'item' ? '#2684d9' : '#8b5cf6';
  return <div className="pipe-route-tiles" role="group" aria-label="Flow route">
    {PIPE_ROUTE_OPTIONS.map(route => <button key={route.value} type="button" className={`pipe-route-tile ${value === route.value ? 'selected' : ''}`} title={route.label} aria-label={route.label} aria-pressed={value === route.value} onClick={() => onChange(route.value)}>
      <PipeRouteTilePreview route={route.value} color={color} />
    </button>)}
  </div>;
}
