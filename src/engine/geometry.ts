import type {Cell,Direction,PlacedItem} from './types';
import {getItem} from './registry';
export const TILE_SIZE=48;
export function worldToCell(worldX:number,worldY:number):Cell{return{x:Math.floor(worldX/TILE_SIZE),y:Math.floor(worldY/TILE_SIZE)}}
export function rotateFootprint(width:number,height:number,rotation:Direction){return rotation%2===0?{width,height}:{width:height,height:width}}
export function itemOccupiesCell(item:PlacedItem,cell:Cell){const fp=getItem(item.itemType)?.footprint??{width:1,height:1};const size=rotateFootprint(fp.width,fp.height,item.rotation);return cell.x>=item.x&&cell.y>=item.y&&cell.x<item.x+size.width&&cell.y<item.y+size.height}
