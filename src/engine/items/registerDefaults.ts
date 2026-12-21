import { registerItem } from '../registry';

registerItem({
  id: 'switch', name: 'Switch', description: 'A manually controlled signal source.', category: 'Logic',
  color: 0xe7a936, footprint: { width: 1, height: 1 }, defaults: { enabled: true, value: 1 },
});
registerItem({
  id: 'energy-generator', name: 'Energy Generator',
  description: 'Produces energy continuously and stores it up to its configured capacity.', category: 'Power',
  color: 0x16a36a, footprint: { width: 1, height: 1 },
  defaults: { generationSpeed: 5, capacity: 100, energy: 0 },
});
registerItem({
  id: 'pipe', name: 'Pipe',
  description: 'A directional transport segment. Adjacent matching ports connect automatically.',
  category: 'Transport', color: 0x8b5cf6, footprint: { width: 1, height: 1 },
  defaults: { pipeType: 'energy', pipeRoute: 'left-right' },
});
