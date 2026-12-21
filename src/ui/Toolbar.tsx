import { getItems } from '../engine/registry';
import { useEditorStore } from '../state/editorStore';
export default function Toolbar() {
  const active = useEditorStore(s => s.activeItemId), tool = useEditorStore(s => s.activeTool);
  const setItem = useEditorStore(s => s.setActiveItem), setTool = useEditorStore(s => s.setTool);
  return <aside className="toolbar"><div className="toolbar-heading">TOOLS</div>
    <button className={tool === 'select' ? 'tool active' : 'tool'} onClick={() => setTool('select')}><span className="tool-symbol">↖</span><span>Select</span></button>
    <div className="toolbar-divider" /><div className="toolbar-heading">ITEMS</div>
    {getItems().map(item => <button key={item.id} className={active === item.id && tool === 'place' ? 'tool active' : 'tool'} onClick={() => setItem(item.id)} title={item.description}>
      <span className="item-dot" style={{ background: '#' + item.color.toString(16).padStart(6, '0') }} /><span>{item.name}</span>
    </button>)}
    <div className="toolbar-hint">Choose an item, then click the grid to place it.</div>
  </aside>;
}
