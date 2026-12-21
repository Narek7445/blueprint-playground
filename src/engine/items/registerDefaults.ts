import {registerItem} from '../registry';

registerItem({
  id: 'switch',
  name: 'Switch',
  description: 'A manually controlled signal source.',
  category: 'Logic',
  color: 0xe7a936,
  footprint: { width: 1, height: 1 },
  defaults: { enabled: true, value: 1 },
});
