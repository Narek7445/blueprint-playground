import { PIPE_TYPES, type PipeType } from '../engine/pipes';

export function PipeTypeTiles({ value, onChange }: { value: string; onChange: (value: PipeType) => void }) {
  return <div className="pipe-type-tiles" role="group" aria-label="Transport type">
    {PIPE_TYPES.map(type => <button key={type} type="button" className={`pipe-type-tile ${type} ${value === type ? 'selected' : ''}`} aria-pressed={value === type} onClick={() => onChange(type)}>
      <span className="pipe-type-swatch" /><strong>{type === 'item' ? 'Items' : type === 'signal' ? 'Signal' : 'Energy'}</strong>
    </button>)}
  </div>;
}
