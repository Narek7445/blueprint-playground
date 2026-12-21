import { getItem } from '../engine/registry';
import { useEditorStore } from '../state/editorStore';
export default function Inspector() {
  const item = useEditorStore(s => s.items.find(i => i.id === s.selectedId));
  const update = useEditorStore(s => s.updateSelectedState), rotate = useEditorStore(s => s.rotateSelected), remove = useEditorStore(s => s.deleteSelected);
  if (!item) return <aside className="inspector"><div className="panel-title">INSPECTOR</div><div className="empty-inspector">Select an item to inspect its properties.</div></aside>;
  const def = getItem(item.itemType);
  return <aside className="inspector"><div className="panel-title">INSPECTOR</div><div className="inspector-name">{def?.name}</div><div className="inspector-description">{def?.description}</div>
    <div className="property"><span>Position</span><strong>{item.x}, {item.y}</strong></div><div className="property"><span>Rotation</span><strong>{item.rotation * 90}°</strong></div>
    {Object.entries(item.state).map(([key, value]) => <div className="property property-control" key={key}><label>{key}</label>
      {typeof value === 'boolean' ? <button className={value ? 'toggle on' : 'toggle'} onClick={() => update({ [key]: !value })}>{value ? 'ON' : 'OFF'}</button> : <strong>{String(value)}</strong>}
    </div>)}
    <div className="inspector-actions"><button onClick={rotate}>Rotate</button><button className="danger" onClick={remove}>Delete</button></div>
  </aside>;
}
