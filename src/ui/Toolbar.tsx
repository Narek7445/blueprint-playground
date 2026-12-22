import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { getItems } from '../engine/registry';
import { useEditorStore } from '../state/editorStore';
import NodeIcon from './NodeIcon';

export default function Toolbar() {
  const active = useEditorStore(s => s.activeItemId);
  const tool = useEditorStore(s => s.activeTool);
  const setItem = useEditorStore(s => s.setActiveItem);
  const setTool = useEditorStore(s => s.setTool);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [search, setSearch] = useState('');
  const items = getItems();
  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return items;
    return items.filter(item => [item.name, item.description, item.category, item.id].some(value => value.toLowerCase().includes(query)));
  }, [items, search]);
  useEffect(() => {
    if (!inventoryOpen) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setInventoryOpen(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inventoryOpen]);

  return <>
  <div className="hotbar" onPointerDown={e => e.stopPropagation()}>
    <button className={tool === 'select' ? 'hotbar-slot select-slot active' : 'hotbar-slot select-slot'} onClick={() => setTool('select')} title="Select" aria-label="Select" data-tooltip="Select"><span className="hotbar-select-icon" aria-hidden="true">↖</span></button>
    <div className="hotbar-separator" />
    {items.filter(item => ['switch', 'energy-generator', 'battery', 'bit-generator', 'byte-generator', 'kb-generator', 'storage', 'collector', 'pipe', 'signal-block'].includes(item.id)).map(item =>
      <button key={item.id} className={tool === 'place' && active === item.id ? 'hotbar-slot item-slot active' : 'hotbar-slot item-slot'} onClick={() => setItem(item.id)} title={item.name} aria-label={item.name} data-tooltip={item.name}>
        <span className="node-icon-frame" aria-hidden="true" style={{ color: '#' + (item.visual?.accent ?? item.color).toString(16).padStart(6, '0') }}><NodeIcon itemId={item.id} /></span>
      </button>
    )}
    <button className={inventoryOpen ? 'inventory-button active' : 'inventory-button'} onClick={() => setInventoryOpen(open => !open)} aria-expanded={inventoryOpen} aria-label="Inventory" title="Inventory" data-tooltip="Inventory"><span className="inventory-plus" aria-hidden="true">+</span></button>
  </div>
  {inventoryOpen && createPortal(<div className="inventory-overlay" role="presentation" onPointerDown={event => { if (event.target === event.currentTarget) setInventoryOpen(false); }}>
      <section className="inventory-dialog" role="dialog" aria-modal="true" aria-label="Inventory">
        <header className="inventory-dialog-header"><div><span className="inventory-eyebrow">BLUEPRINT PLAYGROUND</span><h2>Inventory</h2><p>Browse and select objects for your blueprint.</p></div><button className="inventory-close" onClick={() => setInventoryOpen(false)} aria-label="Close inventory">×</button></header>
        <label className="inventory-search"><span>⌕</span><input autoFocus value={search} onChange={event => setSearch(event.target.value)} placeholder="Search items..." aria-label="Search inventory" /><kbd>ESC</kbd></label>
        <div className="inventory-results-heading"><span>ALL ITEMS</span><span>{filteredItems.length} / {items.length}</span></div>
        <div className="inventory-grid">
          {filteredItems.map(item => <button key={item.id} className={active === item.id && tool === 'place' ? 'inventory-card selected' : 'inventory-card'} onClick={() => { setItem(item.id); setInventoryOpen(false); setSearch(''); }}>
            <span className="inventory-card-icon" style={{ color: '#' + (item.visual?.accent ?? item.color).toString(16).padStart(6, '0') }}><NodeIcon itemId={item.id} /></span><span className="inventory-card-copy"><strong>{item.name}</strong><small>{item.category}</small><p>{item.description}</p></span>{active === item.id && tool === 'place' ? <span className="inventory-check">SELECTED</span> : <span className="inventory-card-arrow">↗</span>}
          </button>)}
          {!filteredItems.length ? <div className="inventory-no-results">No items match “{search}”. Try another search.</div> : null}
        </div>
        <footer className="inventory-dialog-footer"><span>{items.length} registered objects</span><span>Choose an object to start placing it</span></footer>
      </section>
    </div>, document.body)}
  </>;
}
