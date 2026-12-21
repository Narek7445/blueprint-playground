import { registerItem } from '../registry';

registerItem({
  id: 'switch', name: 'Switch', description: 'A manually controlled signal source.', category: 'Logic',
  color: 0xe7a936, footprint: { width: 1, height: 1 }, defaults: { enabled: true, value: 1 },
});
registerItem({
  id: 'energy-generator', name: 'Energy Generator',
  description: 'Produces energy continuously and stores it up to its configured capacity.', category: 'Power',
  color: 0x16a36a, footprint: { width: 1, height: 1 },
  defaults: { generationSpeed: 30, capacity: 300, energy: 0 },
});
registerItem({
  id: 'pipe', name: 'Pipe',
  description: 'A directional transport segment. Adjacent matching ports connect automatically.',
  category: 'Transport', color: 0x8b5cf6, footprint: { width: 1, height: 1 },
  defaults: { pipeType: 'energy', pipeRoute: 'left-right', transferRate: 10 },
});

registerItem({
  id: 'battery', name: 'Battery',
  description: 'Stores energy from connected energy networks and supplies stored energy to connected consumers.',
  category: 'Power', color: 0x0e9f9a, footprint: { width: 1, height: 1 },
  defaults: { capacity: 200, energy: 0, transferRate: 10 },
});

registerItem({
  id: 'bit-generator', name: 'Bit Generator',
  description: 'Generates 1 currency unit per second by consuming 30 energy per second while next to an enabled switch and an energy source.',
  category: 'Production', color: 0xd69a32, footprint: { width: 1, height: 1 }, defaults: { bitCapacity: 25, bitBuffer: 0 },
});

registerItem({
  id: 'storage', name: 'Storage',
  description: 'Stores currency delivered through connected item pipes.',
  category: 'Storage', color: 0x3287c9, footprint: { width: 1, height: 1 },
  defaults: { capacity: 1000, currency_bits: 0 },
});
registerItem({
  id: 'collector', name: 'Collector',
  description: 'Collects currencies delivered through item pipes. Withdraw them into your balance from its interface.',
  category: 'Economy', color: 0xe05252, footprint: { width: 1, height: 1 },
  defaults: { currency_bits: 0 },
});
