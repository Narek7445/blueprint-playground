import { getItem } from '../engine/registry';
import { PIPE_ROUTE_OPTIONS } from '../engine/pipes';
import { useEditorStore } from '../state/editorStore';

function NumberSetting({ label, value, suffix, onChange }: { label: string; value: number; suffix?: string; onChange: (value: number) => void }) {
  return <label className="setting-field"><span>{label}</span><div className="setting-input-wrap"><input type="number" min="0" step="any" value={Number.isFinite(value) ? value : 0} onChange={event => onChange(Math.max(0, Number(event.target.value) || 0))} /><small>{suffix}</small></div></label>;
}
export default function Inspector() {
  const item = useEditorStore(s => s.items.find(i => i.id === s.selectedId));
  const update = useEditorStore(s => s.updateSelectedState), rotate = useEditorStore(s => s.rotateSelected), remove = useEditorStore(s => s.deleteSelected);
  if (!item) return <aside className="inspector"><div className="panel-title">INSPECTOR</div><div className="empty-inspector">Select an item to inspect its properties.</div></aside>;
  const def = getItem(item.itemType), generator = item.itemType === 'energy-generator', pipe = item.itemType === 'pipe';
  const pipeColor = item.state.pipeType === 'item' ? '#2684d9' : '#8b5cf6';
  const energy = Math.max(0, Number(item.state.energy) || 0), capacity = Math.max(0, Number(item.state.capacity) || 0);
  const fill = capacity > 0 ? Math.min(100, energy / capacity * 100) : 0;
  const connected = useEditorStore.getState().items.filter(other => other.itemType === 'pipe' && other.id !== item.id && other.state.pipeType === item.state.pipeType).length;
  return <aside className="inspector"><div className="panel-title">INSPECTOR</div><div className="inspector-name">{def?.name}</div><div className="inspector-description">{def?.description}</div>
    <div className="property"><span>Position</span><strong>{item.x}, {item.y}</strong></div><div className="property"><span>Rotation</span><strong>{item.rotation * 90}°</strong></div>
    {pipe ? <>
      <div className="settings-heading">PIPE CONFIGURATION</div>
      <label className="setting-field"><span>Transport type</span><select className="pipe-type-select" value={String(item.state.pipeType ?? 'energy')} onChange={event => update({ pipeType: event.target.value })}><option value="energy">Energy</option><option value="item">Items</option></select></label>
      <label className="setting-field"><span>Flow route</span><select className="pipe-type-select" value={String(item.state.pipeRoute ?? 'left-right')} onChange={event => update({ pipeRoute: event.target.value })}>{PIPE_ROUTE_OPTIONS.map(route => <option key={route.value} value={route.value}>{route.label}</option>)}</select></label>
      <div className="pipe-type-preview"><span style={{ background: pipeColor }} />{item.state.pipeType === 'item' ? 'ITEM PIPE · BLUE' : 'ENERGY PIPE · PURPLE'}</div>
      <div className="property"><span>Matching pipe segments</span><strong>{connected}</strong></div>
      <div className="inspector-hint">Rotate with R to turn the route. Neighboring ports connect when they face each other and use the same transport type.</div>
    </> : generator ? <>
      <div className="settings-heading">GENERATOR SETTINGS</div>
      <NumberSetting label="Generation speed" value={Number(item.state.generationSpeed)} suffix="E / SEC" onChange={generationSpeed => update({ generationSpeed })} />
      <NumberSetting label="Energy capacity" value={capacity} suffix="ENERGY" onChange={capacity => update({ capacity })} />
      <div className="energy-readout"><div><span>STORED ENERGY</span><strong>{energy.toFixed(1)} <small>/ {capacity.toFixed(1)}</small></strong></div><div className="energy-track"><span style={{ width: fill + '%' }} /></div></div>
    </> : Object.entries(item.state).map(([key, value]) => <div className="property property-control" key={key}><label>{key}</label>{typeof value === 'boolean' ? <button className={value ? 'toggle on' : 'toggle'} onClick={() => update({ [key]: !value })}>{value ? 'ON' : 'OFF'}</button> : <strong>{String(value)}</strong>}</div>)}
    <div className="inspector-actions"><button onClick={rotate}>Rotate</button><button className="danger" onClick={remove}>Delete</button></div>
  </aside>;
}
