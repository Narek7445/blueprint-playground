import { registerItem } from '../registry';

registerItem({
  id: 'switch', name: 'Switch', description: 'A manually controlled signal source.', category: 'Logic',
  color: 0xe7a936, visual: { surface: 0xfff6e4, border: 0xd49a2e, accent: 0xe7a936 }, footprint: { width: 1, height: 1 }, defaults: { enabled: true, value: 1 },
});
registerItem({
  id: 'energy-generator', name: 'Energy Generator',
  description: 'Produces energy continuously and stores it up to its configured capacity.', category: 'Power',
  color: 0x16a36a, visual: { surface: 0xe1f6eb, border: 0x15945d, accent: 0x16a36a }, footprint: { width: 1, height: 1 },
  defaults: { generationSpeed: 30, capacity: 300, energy: 0 },
  behavior: {
    onTick: (item, { deltaSeconds }) => {
      const speed = Math.max(0, Number(item.state.generationSpeed ?? 30) || 0);
      const capacity = Math.max(0, Number(item.state.capacity) || 0);
      const energy = Math.min(capacity, Math.max(0, Number(item.state.energy) || 0) + speed * deltaSeconds);
      if (energy === item.state.energy) return false;
      item.state.energy = energy;
      return true;
    },
  },
});
registerItem({
  id: 'pipe', name: 'Pipe',
  description: 'A directional transport segment. Adjacent matching ports connect automatically.',
  category: 'Transport', color: 0x8b5cf6, visual: { surface: 0xf0eaff, border: 0x8b5cf6, accent: 0x8b5cf6 }, footprint: { width: 1, height: 1 },
  defaults: { pipeType: 'energy', pipeRoute: 'left-right', transferRate: 10 },
});

registerItem({
  id: 'battery', name: 'Battery',
  description: 'Stores energy from connected energy networks and supplies stored energy to connected consumers.',
  category: 'Power', color: 0x0e9f9a, visual: { surface: 0xe1f7f5, border: 0x0e9f9a, accent: 0x0e9f9a }, footprint: { width: 1, height: 1 },
  defaults: { capacity: 200, energy: 0, transferRate: 10 },
});

registerItem({
  id: 'bit-generator', name: 'Bit Generator',
  description: 'Generates 1 currency unit per second by consuming 30 energy per second while next to an enabled switch and an energy source.',
  category: 'Production', color: 0xd69a32, visual: { surface: 0xfff4dc, border: 0xc58a25, accent: 0xd69a32 }, footprint: { width: 1, height: 1 }, defaults: { bitCapacity: 25, bitBuffer: 0 },
});

registerItem({
  id: 'storage', name: 'Storage',
  description: 'Stores currency delivered through connected item pipes.',
  category: 'Storage', color: 0x3287c9, visual: { surface: 0xe7f3ff, border: 0x3287c9, accent: 0x3287c9 }, footprint: { width: 1, height: 1 },
  defaults: { capacity: 1000, currency_bits: 0 },
});
registerItem({
  id: 'collector', name: 'Collector',
  description: 'Collects currencies delivered through item pipes. Withdraw them into your balance from its interface.',
  category: 'Economy', color: 0xe05252, visual: { surface: 0xffeeee, border: 0xe05252, accent: 0xe05252 }, footprint: { width: 1, height: 1 },
  defaults: { currency_bits: 0 },
});
