import { getItem } from '../engine/registry';
import { PipeRouteGrid } from './PipeRouteGrid';
import { PipeTypeTiles } from './PipeTypeTiles';
import { useEditorStore } from '../state/editorStore';
import { formatNumber } from '../engine/formatNumber';
import CurrencyIcon from './CurrencyIcon';
import ByteIcon from './ByteIcon';
import NodeIcon from './NodeIcon';
import { getNodeStatus } from '../engine/nodeStatus';
import { getCurrencyAmounts } from '../engine/currency';

function NumberSetting({ label, value, suffix, onChange }: { label: string; value: number; suffix?: string; onChange: (value: number) => void }) {
  return <label className="setting-field"><span>{label}</span><div className="setting-input-wrap"><input type="number" min="0" step="any" value={Number.isFinite(value) ? value : 0} onChange={event => onChange(Math.max(0, Number(event.target.value) || 0))} /><small>{suffix}</small></div></label>;
}
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="inspector-section"><div className="settings-heading">{title}</div>{children}</section>;
}
export default function Inspector({ onClose }: { onClose: () => void }) {
  const items = useEditorStore(s => s.items);
  const selectedIds = useEditorStore(s => s.selectedIds);
  const selectedIdSet = new Set(selectedIds);
  const selected = items.filter(item => selectedIdSet.has(item.id));
  const item = selected[0];
  const update = useEditorStore(s => s.updateSelectedState), rotate = useEditorStore(s => s.rotateSelected), remove = useEditorStore(s => s.deleteSelected), clear = useEditorStore(s => s.clearSelection), collectFromNode = useEditorStore(s => s.collectFromNode);
  if (!item) return <aside className="inspector"><div className="inspector-topline"><span className="panel-title">CONTEXT</span><span className="inspector-count">0 SELECTED</span><button className="context-close" onClick={onClose} aria-label="Close context">×</button></div><div className="empty-inspector"><div className="empty-inspector-icon"><NodeIcon itemId="switch" /></div><strong>No node selected</strong><span>Select a node on the board to inspect its status and configure its behavior.</span></div><div className="inspector-shortcuts"><span>SHIFT + CLICK <b>Multi-select</b></span><span>CTRL + A <b>Select all</b></span><span>ESC <b>Clear selection</b></span></div></aside>;
  if (selected.length > 1) {
    const sharedKeys = Object.keys(item.state).filter(key => selected.every(entry => Object.prototype.hasOwnProperty.call(entry.state, key)));
    const commonTypes = selected.every(entry => entry.itemType === item.itemType);
    return <aside className="inspector"><div className="inspector-topline"><span className="panel-title">CONTEXT</span><span className="inspector-count">{selected.length} SELECTED</span><button className="context-close" onClick={onClose} aria-label="Close context">×</button></div>
      <div className="multi-selection-card"><div className="multi-selection-icons">{[...new Set(selected.map(entry => entry.itemType))].slice(0,4).map(type => { const node = getItem(type); return <span key={type} style={{ color: `#${(node?.color ?? 0x8793a4).toString(16).padStart(6, "0")}` }}><NodeIcon itemId={type} /></span>; })}</div><div><strong>{selected.length} objects selected</strong><span>{commonTypes ? getItem(item.itemType)?.name + ' objects' : 'Mixed object types'}</span></div></div>
      <Section title="BULK CONFIGURATION">
        {commonTypes && item.itemType === 'pipe' ? <>
          <div className="setting-field pipe-setting-field"><span>Transport type</span><PipeTypeTiles value={String(item.state.pipeType ?? 'energy')} onChange={pipeType => update({ pipeType })} /></div>
          <div className="setting-field pipe-setting-field"><span>Flow route</span><PipeRouteGrid value={String(item.state.pipeRoute ?? 'left-right')} pipeType={String(item.state.pipeType ?? 'energy')} onChange={pipeRoute => update({ pipeRoute })} /></div>
          <NumberSetting label="Transfer speed" value={Number(item.state.transferRate ?? 10)} suffix={item.state.pipeType === "item" ? "ITEMS / SEC" : "E / SEC"} onChange={transferRate => update({ transferRate })} />
        </> : null}
        {commonTypes && item.itemType === 'energy-generator' ? <>
          <NumberSetting label="Generation speed" value={Number(item.state.generationSpeed)} suffix="E / SEC" onChange={generationSpeed => update({ generationSpeed })} />
          <NumberSetting label="Energy capacity" value={Number(item.state.capacity)} suffix="ENERGY" onChange={capacity => update({ capacity })} />
        </> : null}
        {commonTypes && item.itemType === 'battery' ? <NumberSetting label="Energy capacity" value={Number(item.state.capacity)} suffix="ENERGY" onChange={capacity => update({ capacity })} /> : null}
        {commonTypes && item.itemType === 'signal-block' ? <NumberSetting label="Signal output level" value={Number(item.state.signalLevel ?? 8)} suffix="LEVELS" onChange={signalLevel => update({ signalLevel: Math.floor(signalLevel) })} /> : null}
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
  const def = getItem(item.itemType), generator = item.itemType === 'energy-generator', battery = item.itemType === 'battery', pipe = item.itemType === 'pipe', bitGenerator = item.itemType === 'bit-generator', byteGenerator = item.itemType === 'byte-generator', kbGenerator = item.itemType === 'kb-generator', signalBlock = item.itemType === 'signal-block';
  const pipeColor = item.state.pipeType === 'item' ? '#2684d9' : item.state.pipeType === 'signal' ? '#20a66a' : '#8b5cf6';
  const accentColor = pipe ? pipeColor : `#${(def?.visual?.accent ?? def?.color ?? 0x3972aa).toString(16).padStart(6, '0')}`;
  const nodeStatus = getNodeStatus(item, items);
  const currencyAmounts = Object.entries(getCurrencyAmounts(item.state))
    .filter(([, amount]) => amount > 0)
    .map(([id, amount]) => ({ id, amount: Math.floor(amount) }));
  const storedTotal = currencyAmounts.reduce((sum, entry) => sum + entry.amount, 0);
  const currencyLabel = (id: string) => id === 'bits' ? 'Bits' : id.charAt(0).toUpperCase() + id.slice(1);
  const energy = Math.max(0, Number(item.state.energy) || 0), capacity = Math.max(0, Number(item.state.capacity) || 0);
  const fill = capacity > 0 ? Math.min(100, energy / capacity * 100) : 0;
  const connected = nodeStatus.connections ?? 0;
  return <aside className="inspector" style={{ "--node-accent": accentColor } as React.CSSProperties}><div className="inspector-topline"><span className="panel-title">NODE CONTEXT</span><span className="inspector-count">1 SELECTED</span><button className="context-close" onClick={onClose} aria-label="Close context">×</button></div>
    <div className="inspector-object"><span className="context-node-icon" style={{ color: `#${(def?.visual?.accent ?? def?.color ?? 0x8793a4).toString(16).padStart(6, "0")}` }}><NodeIcon itemId={item.itemType} /></span><div className="inspector-object-copy"><strong>{def?.name}</strong><span className="inspector-category">{def?.category ?? 'Object'}</span></div><button className="icon-button" onClick={onClose} title="Close context">×</button></div>
    <div className="inspector-description">{def?.description}</div>
    <Section title="LIVE STATUS"><div className="node-status-row"><span className={`node-status-indicator ${nodeStatus.tone}`} /><strong className={`node-status-label ${nodeStatus.tone}`}>{nodeStatus.label}</strong></div><p className="node-status-detail">{nodeStatus.detail}</p></Section>
    <Section title="TRANSFORM"><div className="property"><span>Position</span><strong>{item.x}, {item.y}</strong></div><div className="property"><span>Rotation</span><strong>{item.rotation * 90}°</strong></div><button className="wide-action" onClick={rotate} aria-label="Rotate selected node 90 degrees">Rotate node 90° <span>↻</span></button></Section>
    {pipe ? <Section title="PIPE CONFIGURATION">
      <div className="setting-field pipe-setting-field"><span>Transport type</span><PipeTypeTiles value={String(item.state.pipeType ?? 'energy')} onChange={pipeType => update({ pipeType })} /></div>
      <div className="setting-field pipe-setting-field"><span>Flow route</span><PipeRouteGrid value={String(item.state.pipeRoute ?? 'left-right')} pipeType={String(item.state.pipeType ?? 'energy')} onChange={pipeRoute => update({ pipeRoute })} /></div>
          <NumberSetting label="Transfer speed" value={Number(item.state.transferRate ?? 10)} suffix={item.state.pipeType === 'item' ? 'ITEMS / SEC' : item.state.pipeType === 'signal' ? 'SIGNAL / TILE' : 'E / SEC'} onChange={transferRate => update({ transferRate })} />
      <div className="pipe-type-preview"><span style={{ background: pipeColor }} />{item.state.pipeType === 'item' ? 'ITEM PIPE · BLUE' : item.state.pipeType === 'signal' ? `SIGNAL PIPE · ${Number(item.state.signalLevel ?? 0)} LEVEL` : 'ENERGY PIPE · PURPLE'}</div>
      <div className="property"><span>Matching pipe segments</span><strong>{connected}</strong></div><div className="inspector-note">Press E to cycle transport types. Matching ports connect automatically.</div>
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
        const bitBuffer = Math.max(0, Number(item.state.bitBuffer) || 0);
        const bitCapacity = Math.max(0, Number(item.state.bitCapacity ?? 25) || 0);
        const outputConnected = items.some(candidate => candidate.itemType === 'pipe' && candidate.state.pipeType === 'item' && adjacent(candidate));
        const active = nodeStatus.tone === 'active';
        const fillPercent = bitCapacity > 0 ? Math.min(100, bitBuffer / bitCapacity * 100) : 0;
        return <>
          <div className="property"><span>Production</span><strong className="currency-production">1 <CurrencyIcon /> / SEC</strong></div>
          <div className="property"><span>Energy cost</span><strong>30 E / SEC</strong></div>
          <div className="energy-readout"><div><span>INTERNAL CURRENCY BUFFER</span><strong>{formatNumber(Math.floor(bitBuffer))} <small>/ {formatNumber(Math.floor(bitCapacity))}</small></strong></div><div className="energy-track"><span style={{ width: fillPercent + '%', background: '#d69a32' }} /></div></div>
          <div className="property"><span>Switch</span><strong>{switchReady ? 'ENABLED' : 'NOT CONNECTED'}</strong></div>
          <div className="property"><span>Output</span><strong>{outputConnected ? 'ITEM PIPE READY' : 'NO ITEM PIPE'}</strong></div>
          <div className="property"><span>Status</span><strong className={active ? 'production-active' : ''}>{nodeStatus.label}</strong></div>
          <div className="inspector-note">Production pauses at capacity. Connect an item pipe to move whole bits into Storage or a Collector.</div>
        </>;
      })()}
    </Section> : null}
    {byteGenerator ? <Section title="BYTE GENERATOR">
      {(() => {
        const inputBits = Math.max(0, Number(item.state.bitInput) || 0);
        const inputCapacity = Math.max(0, Number(item.state.bitInputCapacity ?? 200) || 0);
        const outputBytes = Math.max(0, Number(item.state.currency_bytes) || 0);
        const outputCapacity = Math.max(0, Number(item.state.byteCapacity ?? 25) || 0);
        const inputPercent = inputCapacity > 0 ? Math.min(100, inputBits / inputCapacity * 100) : 0;
        const outputPercent = outputCapacity > 0 ? Math.min(100, outputBytes / outputCapacity * 100) : 0;
        return <>
          <div className="property"><span>Conversion ratio</span><strong>8 bits → 1 byte</strong></div>
          <div className="property"><span>Energy consumption</span><strong>40 E / SEC</strong></div>
          <div className="energy-readout"><div><span>INPUT BITS</span><strong>{formatNumber(Math.floor(inputBits))} <small>/ {formatNumber(inputCapacity)}</small></strong></div><div className="energy-track"><span style={{ width: inputPercent + '%', background: '#d69a32' }} /></div></div>
          <div className="energy-readout"><div><span>OUTPUT BYTES</span><strong>{formatNumber(Math.floor(outputBytes))} <small>/ {formatNumber(outputCapacity)}</small></strong></div><div className="energy-track"><span style={{ width: outputPercent + '%', background: '#7658d6' }} /></div></div>
          <div className="inspector-note">Converts up to 40 bits per second (5 bytes/sec). Connect an item pipe from a Bit Generator for input and another item pipe to export bytes.</div>
        </>;
      })()}
    </Section> : null}
    {kbGenerator ? <Section title="KB GENERATOR">
      {(() => {
        const inputBytes = Math.max(0, Number(item.state.byteInput) || 0);
        const inputCapacity = Math.max(0, Number(item.state.byteInputCapacity ?? 2048) || 0);
        const outputKb = Math.max(0, Number(item.state.currency_kb) || 0);
        const outputCapacity = Math.max(0, Number(item.state.kbCapacity ?? 25) || 0);
        const inputPercent = inputCapacity > 0 ? Math.min(100, inputBytes / inputCapacity * 100) : 0;
        const outputPercent = outputCapacity > 0 ? Math.min(100, outputKb / outputCapacity * 100) : 0;
        return <>
          <div className="property"><span>Conversion ratio</span><strong>1,024 bytes → 1 KB</strong></div>
          <div className="property"><span>Energy consumption</span><strong>40 E / SEC</strong></div>
          <div className="energy-readout"><div><span>INPUT BYTES</span><strong>{formatNumber(Math.floor(inputBytes))} <small>/ {formatNumber(inputCapacity)}</small></strong></div><div className="energy-track"><span style={{ width: inputPercent + '%', background: '#2684d9' }} /></div></div>
          <div className="energy-readout"><div><span>OUTPUT KB</span><strong>{formatNumber(Math.floor(outputKb))} <small>/ {formatNumber(outputCapacity)}</small></strong></div><div className="energy-track"><span style={{ width: outputPercent + '%', background: '#2684d9' }} /></div></div>
          <div className="inspector-note">Converts up to 40 bytes per second. Connect an item pipe from a Byte Generator for input and another item pipe to export kilobytes.</div>
        </>;
      })()}
    </Section> : null}
    {item.itemType === 'storage' ? <Section title="STORAGE">
      <NumberSetting label="Storage capacity" value={capacity || 1000} suffix="UNITS" onChange={nextCapacity => update({ capacity: nextCapacity })} />
      <div className="energy-readout"><div><span>TOTAL STORED</span><strong>{formatNumber(storedTotal)} <small>/ {formatNumber(Math.floor(capacity || 1000))}</small></strong></div><div className="energy-track"><span style={{ width: Math.min(100, storedTotal / Math.max(1, capacity || 1000) * 100) + '%', background: '#3287c9' }} /></div></div>
      {currencyAmounts.length ? currencyAmounts.map(entry => <div className="property currency-row" key={entry.id}><span>{currencyLabel(entry.id)}</span><strong>{formatNumber(entry.amount)} {entry.id === 'bits' ? <CurrencyIcon /> : entry.id === 'bytes' ? <ByteIcon /> : entry.id === 'kb' ? 'KB' : ''}</strong></div>) : <div className="inspector-note">Storage is empty. Connect an item pipe to receive currencies.</div>}
      <div className="inspector-note">Stores multiple currency types independently. Item pipes can move any stored currency to another Storage or Collector.</div>
    </Section> : null}
    {item.itemType === 'collector' ? <Section title="COLLECTOR">
      <div className="energy-readout"><div><span>AVAILABLE TO COLLECT</span><strong>{formatNumber(storedTotal)}</strong></div></div>
      {currencyAmounts.length ? currencyAmounts.map(entry => <div className="property currency-row" key={entry.id}><span>{currencyLabel(entry.id)}</span><strong>{formatNumber(entry.amount)} {entry.id === 'bits' ? <CurrencyIcon /> : entry.id === 'bytes' ? <ByteIcon /> : ''}</strong></div>) : <div className="inspector-note">No currency has arrived yet. Connect an item pipe from a producer or Storage.</div>}
      <button className="wide-action" disabled={storedTotal <= 0} onClick={() => collectFromNode(item.id)}>Collect all currencies <span>→</span></button>
      <div className="inspector-note">Collect transfers every available currency into its matching balance.</div>
    </Section> : null}
    {signalBlock ? <Section title="SIGNAL OUTPUT"><NumberSetting label="Signal output level" value={Number(item.state.signalLevel ?? 8)} suffix="LEVELS" onChange={signalLevel => update({ signalLevel: Math.floor(signalLevel) })} /><div className="inspector-note">Each signal-pipe tile reduces the signal by 1. Tiles with a signal above 0 glow green; zero-signal tiles remain gray.</div></Section> : null}
    {item.itemType === 'switch' ? <Section title="SWITCH SETTINGS"><label className="setting-field setting-inline"><span>Enabled</span><button className={item.state.enabled ? 'toggle on' : 'toggle'} onClick={() => update({enabled: !item.state.enabled})}>{item.state.enabled ? 'ON · 1' : 'OFF · 0'}</button></label></Section> : null}
    <div className="inspector-actions"><button className="danger" onClick={remove}>Delete object <kbd>DEL</kbd></button></div>
  </aside>;
}
