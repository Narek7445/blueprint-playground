import { useEffect, useMemo, useState } from 'react';
import { getItems } from '../engine/registry';
import { useEditorStore } from '../state/editorStore';

function NodeIcon({ itemId }: { itemId: string }) {
  if (itemId === 'switch') {
    return <svg viewBox="0 0 32 32" aria-hidden="true">
      <rect x="3.5" y="8" width="25" height="16" rx="8" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="21" cy="16" r="5.2" fill="currentColor" />
    </svg>;
  }
  if (itemId === 'pipe') {
    return <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 3v26M3 16h26" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
      <circle cx="16" cy="16" r="5" fill="currentColor" stroke="white" strokeWidth="1.5" />
    </svg>;
  }
  if (itemId === 'bit-generator') {
    return <svg viewBox="0 0 32 32" aria-hidden="true">
      <rect x="7" y="7" width="18" height="18" rx="4" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="M12 3v4M20 3v4M12 25v4M20 25v4M3 12h4M3 20h4M25 12h4M25 20h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 12h3v3h-3zM17 17h3v3h-3zM17 12h3v3h-3zM12 17h3v3h-3z" fill="currentColor" />
    </svg>;
  }
  if (itemId === 'storage') return <svg viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="5" width="22" height="22" rx="4" fill="none" stroke="currentColor" strokeWidth="2.2"/><path d="M9 12h14M9 17h14M9 22h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>;
  if (itemId === 'collector') return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 9h22l-3 16H8L5 9Z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round"/><path d="M11 16h10M16 12v8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/></svg>;
  if (itemId === 'battery') {
    return <svg viewBox="0 0 32 32" aria-hidden="true"><rect x="6" y="8" width="20" height="18" rx="3" fill="none" stroke="currentColor" strokeWidth="2.2" /><path d="M12 8V5h8v3M16 12v10M11 17h10" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>;
  }
  if (itemId === 'energy-generator') {
    return <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M17.5 2.8 7.2 17h7.2l-1.8 12.2L25 13.8h-7.4l-.1-11Z" fill="currentColor" stroke="currentColor" strokeLinejoin="round" strokeWidth="1" />
    </svg>;
  }
  return <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M16 3.5 27.5 10v12L16 28.5 4.5 22V10L16 3.5Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    <circle cx="16" cy="16" r="4" fill="currentColor" />
  </svg>;
}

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
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setInventoryOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inventoryOpen]);

  return <div className="hotbar" onPointerDown={e => e.stopPropagation()}>
    <button className={tool === 'select' ? 'hotbar-slot select-slot active' : 'hotbar-slot select-slot'} onClick={() => setTool('select')} title="Select tool">
      <span className="hotbar-select-icon">↖</span><span>Select</span>
    </button>
    <div className="hotbar-separator" />
    {items.filter(item => ['switch', 'energy-generator', 'battery', 'bit-generator', 'storage', 'collector', 'pipe'].includes(item.id)).map(item =>
      <button key={item.id} className={tool === 'place' && active === item.id ? 'hotbar-slot item-slot active' : 'hotbar-slot item-slot'} onClick={() => setItem(item.id)} title={item.description}>
        <span className="node-icon-frame" style={{ color: '#' + item.color.toString(16).padStart(6, '0') }}><NodeIcon itemId={item.id} /></span>
        <span>{item.name}</span>
      </button>
    )}
    <button className={inventoryOpen ? 'inventory-button active' : 'inventory-button'} onClick={() => setInventoryOpen(open => !open)} aria-expanded={inventoryOpen}>
      <span className="inventory-plus">+</span><span>Inventory</span>
    </button>
    {inventoryOpen && <div className="inventory-overlay" role="presentation" onPointerDown={event => { if (event.target === event.currentTarget) setInventoryOpen(false); }}>
      <section className="inventory-dialog" role="dialog" aria-modal="true" aria-label="Inventory">
        <header className="inventory-dialog-header">
          <div><span className="inventory-eyebrow">BLUEPRINT PLAYGROUND</span><h2>Inventory</h2><p>Browse and select objects for your blueprint.</p></div>
          <button className="inventory-close" onClick={() => setInventoryOpen(false)} aria-label="Close inventory">×</button>
        </header>
        <label className="inventory-search"><span>⌕</span><input autoFocus value={search} onChange={event => setSearch(event.target.value)} placeholder="Search items..." aria-label="Search inventory" /><kbd>ESC</kbd></label>
        <div className="inventory-results-heading"><span>ALL ITEMS</span><span>{filteredItems.length} / {items.length}</span></div>
        <div className="inventory-grid">
          {filteredItems.map(item =>
            <button key={item.id} className={active === item.id && tool === 'place' ? 'inventory-card selected' : 'inventory-card'} onClick={() => { setItem(item.id); setInventoryOpen(false); setSearch(''); }}>
              <span className="inventory-card-icon" style={{ color: '#' + item.color.toString(16).padStart(6, '0') }}><NodeIcon itemId={item.id} /></span>
              <span className="inventory-card-copy"><strong>{item.name}</strong><small>{item.category}</small><p>{item.description}</p></span>
              {active === item.id && tool === 'place' ? <span className="inventory-check">SELECTED</span> : <span className="inventory-card-arrow">↗</span>}
            </button>
          )}
          {!filteredItems.length ? <div className="inventory-no-results">No items match “{search}”. Try another search.</div> : null}
        </div>
        <footer className="inventory-dialog-footer"><span>{items.length} registered objects</span><span>Choose an object to start placing it</span></footer>
      </section>
    </div>}
  </div>;
}
