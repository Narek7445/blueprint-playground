import {registerItem} from '../registry';
registerItem({id:'switch',name:'Switch',description:'A manually controlled signal source.',category:'Logic',color:0xf0b84b,footprint:{width:1,height:1},defaults:{enabled:true,value:1}});
registerItem({id:'node',name:'Node',description:'A basic logic cell that can be grouped with other nodes.',category:'Logic',color:0x60a5fa,footprint:{width:1,height:1},defaults:{value:0}});
registerItem({id:'signal-pipe',name:'Signal Pipe',description:'Directional signal conduit. Rotation sets its output direction.',category:'Connections',color:0x5dd6b0,footprint:{width:1,height:1},defaults:{signal:0,direction:'right'}});
