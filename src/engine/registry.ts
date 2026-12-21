import type {ItemDefinition,ItemId} from './types';
const definitions=new Map<ItemId,ItemDefinition>();
export function registerItem(definition:ItemDefinition){if(definitions.has(definition.id))throw new Error(`Item "${definition.id}" is already registered.`);if(definition.footprint.width<1||definition.footprint.height<1)throw new Error('Item footprints must be at least 1×1.');definitions.set(definition.id,definition)}
export function getItem(id:ItemId){return definitions.get(id)}
export function getItems(){return [...definitions.values()]}
export function clearRegistry(){definitions.clear()}
