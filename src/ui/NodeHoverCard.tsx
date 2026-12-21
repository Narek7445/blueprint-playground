import { getItem } from '../engine/registry';
import { getNodeStatus } from '../engine/nodeStatus';
import { getNodeHoverProperties } from '../engine/nodeHover';
import { getCachedSpatialIndex } from '../engine/spatialIndex';
import { useEditorStore } from '../state/editorStore';
import NodeIcon from './NodeIcon';

export default function NodeHoverCard({ itemId, left, top, below = false }: { itemId: string; left: number; top: number; below?: boolean }) {
  const items = useEditorStore(state => state.items);
  const item = items.find(entry => entry.id === itemId);
  if (!item) return null;
  const definition = getItem(item.itemType);
  const accent = `#${(definition?.visual?.accent ?? definition?.color ?? 0x3972aa).toString(16).padStart(6, '0')}`;
  const status = getNodeStatus(item, items, getCachedSpatialIndex(items));
  const properties = getNodeHoverProperties(item, items);
  return <div className={below ? "node-hover-card below" : "node-hover-card"} role="tooltip" style={{ left, top, '--hover-accent': accent } as React.CSSProperties}>
    <div className="node-hover-heading">
      <span className="node-hover-icon"><NodeIcon itemId={item.itemType} /></span>
      <span className="node-hover-title"><strong>{definition?.name ?? item.itemType}</strong><small>{definition?.category ?? 'BLOCK'}</small></span>
      <span className={`node-hover-status ${status.tone}`}><i />{status.label}</span>
    </div>
    {properties.length ? <div className="node-hover-properties">{properties.map((property, index) => <div className="node-hover-property" key={property.label + index}><span>{property.label}</span><strong className={property.tone}>{property.value}</strong></div>)}</div> : null}
  </div>;
}
