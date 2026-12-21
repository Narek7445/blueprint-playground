import { getItem } from '../engine/registry';
import { PIPE_ROUTE_OPTIONS } from '../engine/pipes';
import { useEditorStore } from '../state/editorStore';
import { formatNumber } from '../engine/formatNumber';
import CurrencyIcon from './CurrencyIcon';

function NumberSetting({ label, value, suffix, onChange }: { label: string; value: number; suffix?: string; onChange: (value: number) => void }) {
  return <label className="setting-field"><span>{label}</span><div className="setting-input-wrap"><input type="number" min="0" step="any" value={Number.isFinite(value) ? value : 0} onChange={event => onChange(Math.max(0, Number(event.target.value) || 0))} /><small>{suffix}</small></div></label>;
}
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="inspector-section"><div className="settings-heading">{title}</div>{children}</section>;
}
export default function Inspector() {
  const items = useEditorStore(s => s.items);
  const selectedIds = useEditorStore(s => s.selectedIds);
  const selected = items.filter(item => selectedIds.includes(item.id));
  const item = selected[0];
  const update = useEditorStore(s => s.updateSelectedState), rotate = useEditorStore(s => s.rotateSelected), remove = useEditorStore(s => s.deleteSelected), clear = useEditorStore(s => s.clearSelection);
  if (!item) return <aside className="inspector"><div className="inspector-topline"><span className="panel-title">PROPERTIES</span><span className="inspector-count">0 SELECTED</span></div><div className="empty-inspector"><div className="empty-inspector-icon">↖</div><strong>Nothing selected</strong><span>Select an object on the board to edit its properties. Hold Shift to select multiple objects.</span></div><div className="inspector-shortcuts"><span>SHIFT + CLICK <b>Multi-select</b></span><span>CTRL + A <b>Select all</b></span><span>ESC <b>Clear selection</b></span></div></aside>;
  if (selected.length > 1) {
    const sharedKeys = Object.keys(item.state).filter(key => selected.every(entry => Object.prototype.hasOwnProperty.call(entry.state, key)));
    const commonTypes = selected.every(entry => entry.itemType === item.itemType);
    return <aside className="inspector"><div className="inspector-topline"><span className="panel-title">PROPERTIES</span><span className="inspector-count">{selected.length} SELECTED</span></div>
      <div className="multi-selection-card"><div className="multi-selection-icon">▦</div><div><strong>{selected.length} objects selected</strong><span>{commonTypes ? getItem(item.itemType)?.name + ' objects' : 'Mixed object types'}</span></div></div>
      <Section title="BULK CONFIGURATION">
        {commonTypes && item.itemType === 'pipe' ? <>
          <label className="setting-field"><span>Transport type</span><select className="pipe-type-select" value={String(item.state.pipeType ?? 'energy')} onChange={event => update({ pipeType: event.target.value })}><option value="energy">Energy</option><option value="item">Items</option></select></label>
          <label className="setting-field"><span>Flow route</span><select className="pipe-type-select" value={String(item.state.pipeRoute ?? 'left-right')} onChange={event => update({ pipeRoute: event.target.value })}>{PIPE_ROUTE_OPTIONS.map(route => <option key={route.value} value={route.value}>{route.label}</option>)}</select></label>
          <NumberSetting label="Transfer speed" value={Number(item.state.transferRate ?? 10)} suffix="E / SEC" onChange={transferRate => update({ transferRate })} />
        </> : null}
        {commonTypes && item.itemType === 'energy-generator' ? <>
          <NumberSetting label="Generation speed" value={Number(item.state.generationSpeed)} suffix="E / SEC" onChange={generationSpeed => update({ generationSpeed })} />
          <NumberSetting label="Energy capacity" value={Number(item.state.capacity)} suffix="ENERGY" onChange={capacity => update({ capacity })} />
        </> : null}
        {commonTypes && item.itemType === 'battery' ? <NumberSetting label="Energy capacity" value={Number(item.state.capacity)} suffix="ENERGY" onChange={capacity => update({ capacity })} /> : null}
        {commonTypes && item.itemType === 'switch' ? <label className="setting-field"><span>Default state</span><button className={item.state.enabled ? 'toggle on' : 'toggle'} onClick={() => update({ enabled: !item.state.enabled })}>{item.state.enabled ? 'ON' : 'OFF'}</button></label> : null}
        {!commonTypes ? <p className="inspector-note">Select objects of the same type to edit their settings together.</p> : null}
        {sharedKeys.filter(key => !['enabled','value','pipeType','pipeRoute','transferRate','generationSpeed','capacity','energy'].includes(key)).map(key => {
          const values = selected.map(entry => entry.state[key]);
          const same = values.every(value => value === values[0]);
          return <div className="property property-control" key={key}><label>{key}</label><strong>{same ? String(values[0]) : 'Mixed values'}</strong></div>;
        })}
      </Section>
      <Section title="SELECTION"><div className="property"><span>Object types</span><strong>{new Set(selected.map(entry => entry.itemType)).size}</strong></div><div className="property"><span>Average position</span><strong>{formatNumber(selected.reduce((n,e)=>n+e.x,0)/selected.length)}, {formatNumber(selected.reduce((n,e)=>n+e.y,0)/selected.length)}</strong></div></Section>
      <div className="inspector-actions"><button onClick={rotate}>Rotate all</button><button onClick={clear}>Clear</button><button className="danger" onClick={remove}>Delete all</button></div>
    </aside>;
  }
  const def = getItem(item.itemType), generator = item.itemType === 'energy-generator', battery = item.itemType === 'battery', pipe = item.itemType === 'pipe', bitGenerator = item.itemType === 'bit-generator';
  const pipeColor = item.state.pipeType === 'item' ? '#2684d9' : '#8b5cf6';
  const energy = Math.max(0, Number(item.state.energy) || 0), capacity = Math.max(0, Number(item.state.capacity) || 0);
  const fill = capacity > 0 ? Math.min(100, energy / capacity * 100) : 0;
  const connected = items.filter(other => other.itemType === 'pipe' && other.id !== item.id && other.state.pipeType === item.state.pipeType).length;
  return <aside className="inspector"><div className="inspector-topline"><span className="panel-title">PROPERTIES</span><span className="inspector-count">1 SELECTED</span></div>
    <div className="inspector-object"><span className="object-color" style={{background:'#'+(def?.color ?? 0x8793a4).toString(16).padStart(6,'0')}}/><div><strong>{def?.name}</strong><span>{def?.category ?? 'Object'}</span></div><button className="icon-button" onClick={clear} title="Deselect">×</button></div>
    <div className="inspector-description">{def?.description}</div>
    <Section title="TRANSFORM"><div className="property"><span>Position</span><strong>{item.x}, {item.y}</strong></div><div className="property"><span>Rotation</span><strong>{item.rotation * 90}°</strong></div><button className="wide-action" onClick={rotate}>Rotate 90° <kbd>R</kbd></button></Section>
    {pipe ? <Section title="PIPE CONFIGURATION">
      <label className="setting-field"><span>Transport type</span><select className="pipe-type-select" value={String(item.state.pipeType ?? 'energy')} onChange={event => update({ pipeType: event.target.value })}><option value="energy">Energy</option><option value="item">Items</option></select></label>
      <label className="setting-field"><span>Flow route</span><select className="pipe-type-select" value={String(item.state.pipeRoute ?? 'left-right')} onChange={event => update({ pipeRoute: event.target.value })}>{PIPE_ROUTE_OPTIONS.map(route => <option key={route.value} value={route.value}>{route.label}</option>)}</select></label>
          <NumberSetting label="Transfer speed" value={Number(item.state.transferRate ?? 10)} suffix="E / SEC" onChange={transferRate => update({ transferRate })} />
      <div className="pipe-type-preview"><span style={{ background: pipeColor }} />{item.state.pipeType === 'item' ? 'ITEM PIPE · BLUE' : 'ENERGY PIPE · PURPLE'}</div>
      <div className="property"><span>Matching pipe segments</span><strong>{connected}</strong></div><div className="inspector-note">Rotate with R to turn the route. Matching ports connect automatically.</div>
    </Section> : null}
    {generator ? <Section title="GENERATOR SETTINGS">
      <NumberSetting label="Generation speed" value={Number(item.state.generationSpeed)} suffix="E / SEC" onChange={generationSpeed => update({ generationSpeed })} />
      <NumberSetting label="Energy capacity" value={capacity} suffix="ENERGY" onChange={capacity => update({ capacity })} />
      <div className="energy-readout"><div><span>STORED ENERGY</span><strong>{formatNumber(energy)} <small>/ {formatNumber(capacity)}</small></strong></div><div className="energy-track"><span style={{ width: fill + '%' }} /></div></div>
    </Section> : null}
    {battery ? <Section title="BATTERY SETTINGS"><NumberSetting label="Energy capacity" value={capacity} suffix="ENERGY" onChange={capacity => update({ capacity })} /><div className="energy-readout"><div><span>STORED ENERGY</span><strong>{formatNumber(energy)} <small>/ {formatNumber(capacity)}</small></strong></div><div className="energy-track"><span style={{ width: fill + '%', background: '#0e9f9a' }} /></div></div><div className="inspector-note">Accepts energy from connected energy pipes and supplies stored energy to connected devices.</div></Section> : null}
    {bitGenerator ? <Section title="BIT GENERATOR">
      {(() => {
        const adjacent = (candidate: typeof item) => Math.abs(candidate.x - item.x) + Math.abs(candidate.y - item.y) === 1;
        const switchReady = items.some(candidate => candidate.itemType === 'switch' && candidate.state.enabled === true && adjacent(candidate));
        const sources = items.filter(candidate => (candidate.itemType === 'energy-generator' || candidate.itemType === 'battery') && adjacent(candidate));
        const available = sources.reduce((sum, source) => sum + Math.max(0, Number(source.state.energy) || 0), 0);
        const active = switchReady && sources.length > 0 && available > 0;
        return <>
          <div className="property"><span>Production</span><strong className="currency-production">1 <CurrencyIcon /> / SEC</strong></div>
          <div className="property"><span>Energy cost</span><strong>30 E / SEC</strong></div>
          <div className="property"><span>Switch</span><strong>{switchReady ? 'ENABLED' : 'NOT CONNECTED'}</strong></div>
          <div className="property"><span>Energy available</span><strong>{formatNumber(available)}</strong></div>
          <div className="property"><span>Status</span><strong className={active ? 'production-active' : ''}>{active ? 'PRODUCING' : 'IDLE'}</strong></div>
          <div className="inspector-note">Place an enabled Switch and an Energy Generator or charged Battery in adjacent tiles, or connect the generator through an energy pipe. The source must supply at least 30 energy per second.</div>
        </>;
      })()}
    </Section> : null}
    {item.itemType === 'switch' ? <Section title="SWITCH SETTINGS"><label className="setting-field setting-inline"><span>Enabled</span><button className={item.state.enabled ? 'toggle on' : 'toggle'} onClick={() => update({enabled: !item.state.enabled})}>{item.state.enabled ? 'ON · 1' : 'OFF · 0'}</button></label></Section> : null}
    <div className="inspector-actions"><button className="danger" onClick={remove}>Delete object <kbd>DEL</kbd></button></div>
  </aside>;
}
