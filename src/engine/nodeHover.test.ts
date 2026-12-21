import { describe, expect, it } from 'vitest';
import '../engine/items/registerDefaults';
import { getNodeHoverProperties } from './nodeHover';
import type { PlacedItem } from './types';

const node = (itemType: string, state: PlacedItem['state']): PlacedItem => ({
  id: 'node-1', itemType, x: 0, y: 0, rotation: 0, state,
});

describe('node hover properties', () => {
  it('exposes the switch signal as a live value', () => {
    expect(getNodeHoverProperties(node('switch', { enabled: true, value: 1 }), [])[0]).toMatchObject({ label: 'Signal', value: '1 · ON' });
    expect(getNodeHoverProperties(node('switch', { enabled: false, value: 0 }), [])[0]).toMatchObject({ label: 'Signal', value: '0 · OFF' });
  });
  it('exposes the configured signal-block output', () => {
    expect(getNodeHoverProperties(node('signal-block', { signalLevel: 7 }), [])[0]).toMatchObject({ label: 'Output signal', value: '7' });
  });
  it('exposes the main energy generator properties', () => {
    const properties = getNodeHoverProperties(node('energy-generator', { generationSpeed: 30, capacity: 300, energy: 125 }), []);
    expect(properties.map(property => property.label)).toEqual(['Generation', 'Stored energy']);
    expect(properties[1].value).toContain('125');
  });
  it('falls back to a small set of readable state properties for future block types', () => {
    const properties = getNodeHoverProperties(node('future-block', { outputRate: 12, enabled: true, hidden: 'x' }), []);
    expect(properties).toEqual([{ label: 'Output Rate', value: '12' }, { label: 'Enabled', value: 'On' }, { label: 'Hidden', value: 'x' }]);
  });
});
