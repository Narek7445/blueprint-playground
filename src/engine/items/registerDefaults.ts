import { registerItem } from '../registry';
import { formatNumber } from '../formatNumber';
import { getCurrencyTotal } from '../currency';
import { PIPE_ROUTE_OPTIONS } from '../pipes';

const amount = (value: unknown) => formatNumber(Math.max(0, Number(value) || 0));

registerItem({
  id: 'switch', name: 'Switch', description: 'A manually controlled signal source.', category: 'Logic',
  color: 0xe7a936, behavior: { getHoverProperties: item => [{ label: 'Signal', value: item.state.enabled === true ? '1 · ON' : '0 · OFF', tone: item.state.enabled === true ? 'active' : 'idle' }] }, visual: { surface: 0xfff6e4, border: 0xd49a2e, accent: 0xe7a936 }, footprint: { width: 1, height: 1 }, defaults: { enabled: true, value: 1 },
});
registerItem({
  id: 'energy-generator', name: 'Energy Generator',
  description: 'Produces energy continuously and stores it up to its configured capacity.', category: 'Power',
  color: 0x16a36a, visual: { surface: 0xe1f6eb, border: 0x15945d, accent: 0x16a36a }, footprint: { width: 1, height: 1 },
  defaults: { generationSpeed: 30, capacity: 300, energy: 0 },
  behavior: {
    getHoverProperties: item => [
      { label: 'Generation', value: `${amount(item.state.generationSpeed ?? 30)} E / sec` },
      { label: 'Stored energy', value: `${amount(item.state.energy)} / ${amount(item.state.capacity)} E` },
    ],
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
  behavior: { getHoverProperties: item => [
    { label: 'Transport', value: item.state.pipeType === 'item' ? 'Items' : 'Energy' },
    { label: 'Route', value: PIPE_ROUTE_OPTIONS.find(route => route.value === item.state.pipeRoute)?.label ?? String(item.state.pipeRoute ?? 'left-right') },
    { label: 'Transfer rate', value: `${amount(item.state.transferRate ?? 10)} ${item.state.pipeType === 'item' ? 'items' : 'E'} / sec` },
  ] },
});

registerItem({
  id: 'battery', name: 'Battery',
  description: 'Stores energy from connected energy networks and supplies stored energy to connected consumers.',
  category: 'Power', color: 0x0e9f9a, visual: { surface: 0xe1f7f5, border: 0x0e9f9a, accent: 0x0e9f9a }, footprint: { width: 1, height: 1 },
  defaults: { capacity: 200, energy: 0, transferRate: 10 },
  behavior: { getHoverProperties: item => [
    { label: 'Stored energy', value: `${amount(item.state.energy)} / ${amount(item.state.capacity)} E` },
    { label: 'Transfer rate', value: `${amount(item.state.transferRate ?? 10)} E / sec` },
  ] },
});

registerItem({
  id: 'bit-generator', name: 'Bit Generator',
  description: 'Generates 1 bit per second using 30 energy per second while receiving a signal from an enabled adjacent Switch or a signal pipe with a level above zero, and connected to an energy source.',
  category: 'Production', color: 0xd69a32, visual: { surface: 0xfff4dc, border: 0xc58a25, accent: 0xd69a32 }, footprint: { width: 1, height: 1 }, defaults: { bitCapacity: 25, bitBuffer: 0 },
  behavior: { getHoverProperties: item => [
    { label: 'Production', value: '1 bit / sec' },
    { label: 'Energy cost', value: '30 E / sec' },
    { label: 'Internal buffer', value: `${amount(item.state.bitBuffer)} / ${amount(item.state.bitCapacity ?? 25)} bits` },
  ] },
});

registerItem({
  id: 'byte-generator', name: 'Byte Generator',
  description: 'Converts incoming bits into bytes at up to 5 bytes per second. Requires 40 energy per second and 8 input bits for each byte.',
  category: 'Production', color: 0x7658d6, visual: { surface: 0xf0ebff, border: 0x7658d6, accent: 0x7658d6 }, footprint: { width: 1, height: 1 },
  defaults: { bitInput: 0, bitInputCapacity: 200, byteProgress: 0, byteCapacity: 25, currency_bytes: 0 },
  behavior: { getHoverProperties: item => [
    { label: 'Conversion', value: '8 bits → 1 byte' },
    { label: 'Energy cost', value: '40 E / sec' },
    { label: 'Input bits', value: `${amount(item.state.bitInput)} / ${amount(item.state.bitInputCapacity ?? 200)}` },
    { label: 'Output bytes', value: `${amount(item.state.currency_bytes)} / ${amount(item.state.byteCapacity ?? 25)}` },
  ] },
});

registerItem({
  id: 'kb-generator', name: 'KB Generator',
  description: 'Converts incoming bytes into kilobytes at up to 40 bytes per second. Requires 40 energy per second and 1,024 input bytes for each KB.',
  category: 'Production', color: 0x2684d9, visual: { surface: 0xe8f3ff, border: 0x2684d9, accent: 0x2684d9 }, footprint: { width: 1, height: 1 },
  defaults: { byteInput: 0, byteInputCapacity: 2048, kbProgress: 0, kbCapacity: 25, currency_kb: 0 },
  behavior: { getHoverProperties: item => [
    { label: 'Conversion', value: '1,024 bytes → 1 KB' },
    { label: 'Energy cost', value: '40 E / sec' },
    { label: 'Input bytes', value: `${amount(item.state.byteInput)} / ${amount(item.state.byteInputCapacity ?? 2048)}` },
    { label: 'Output KB', value: `${amount(item.state.currency_kb)} / ${amount(item.state.kbCapacity ?? 25)}` },
  ] },
});

registerItem({
  id: 'storage', name: 'Storage',
  description: 'Stores currency delivered through connected item pipes.',
  category: 'Storage', color: 0x3287c9, visual: { surface: 0xe7f3ff, border: 0x3287c9, accent: 0x3287c9 }, footprint: { width: 1, height: 1 },
  defaults: { capacity: 1000, currency_bits: 0 },
  behavior: { getHoverProperties: item => [
    { label: 'Stored', value: `${amount(getCurrencyTotal(item.state))} / ${amount(item.state.capacity ?? 1000)} units` },
  ] },
});
registerItem({
  id: 'collector', name: 'Collector',
  description: 'Collects currencies delivered through item pipes. Withdraw them into your balance from its interface.',
  category: 'Economy', color: 0xe05252, visual: { surface: 0xffeeee, border: 0xe05252, accent: 0xe05252 }, footprint: { width: 1, height: 1 },
  defaults: { currency_bits: 0 },
  behavior: { getHoverProperties: item => [
    { label: 'Available', value: `${amount(getCurrencyTotal(item.state))} units`, tone: getCurrencyTotal(item.state) > 0 ? 'active' : 'idle' },
  ] },
});


registerItem({
  id: 'signal-block', name: 'Signal Block',
  description: 'Outputs a configurable signal level into connected signal pipes. Signal strength decreases by one for every pipe tile.',
  category: 'Logic', color: 0x20a66a, visual: { surface: 0xe4f7ec, border: 0x20a66a, accent: 0x20a66a },
  footprint: { width: 1, height: 1 }, defaults: { signalLevel: 8 },
  behavior: { getHoverProperties: item => [{ label: 'Output signal', value: String(Math.max(0, Math.floor(Number(item.state.signalLevel) || 0))), tone: Number(item.state.signalLevel) > 0 ? 'active' : 'idle' }] },
});
