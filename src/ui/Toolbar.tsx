import { useState } from 'react';
import { getItems } from '../engine/registry';
import { useEditorStore } from '../state/editorStore';

export default function Toolbar() {
  const active = useEditorStore(s => s.activeItemId);
  const tool = useEditorStore(s => s.activeTool);
  const setItem = useEditorStore(s => s.setActiveItem);
  const setTool = useEditorStore(s => s.setTool);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const items = getItems();

  return <div className="hotbar" onPointerDown={e => e.stopPropagation()}>
    <button className={tool === 'select' ? 'hotbar-slot select-slot active' : 'hotbar-slot select-slot'} onClick={() => setTool('select')} title="Select tool">
      <span className="hotbar-select-icon">↖</span><span>Select</span>
    </button>
    <div className="hotbar-separator" />
    {items.filter(item => item.id === active).map(item =>
      <button key={item.id} className={tool === 'place' ? 'hotbar-slot item-slot active' : 'hotbar-slot item-slot'} onClick={() => setItem(item.id)} title={item.description}>
        <span className="item-dot" style={{ background: '#' + item.color.toString(16).padStart(6, '0') }} />
        <span>{item.name}</span>
      </button>
    )}
    <button className={inventoryOpen ? 'inventory-button active' : 'inventory-button'} onClick={() => setInventoryOpen(open => !open)} aria-expanded={inventoryOpen}>
      <span className="inventory-plus">+</span><span>Inventory</span>
    </button>
    {inventoryOpen && <div className="inventory-menu">
      <div className="inventory-heading"><span>ALL ITEMS</span><span>{items.length}</span></div>
      {items.length ? items.map(item =>
        <button key={item.id} className="inventory-item" onClick={() => { setItem(item.id); setInventoryOpen(false); }}>
          <span className="item-dot" style={{ background: '#' + item.color.toString(16).padStart(6, '0') }} />
          <span className="inventory-item-copy"><strong>{item.name}</strong><small>{item.description}</small></span>
          {active === item.id && tool === 'place' ? <span className="inventory-check">ACTIVE</span> : null}
        </button>
      ) : <div className="inventory-empty">No items registered yet.</div>}
    </div>}
  </div>;
}
