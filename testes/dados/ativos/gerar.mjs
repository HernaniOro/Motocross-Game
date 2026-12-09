// Gera os arquivos de teste desta pasta (a saída vai para ./saida/). Roda fora do repositório: numa pasta vazia, `npm i ktx2-encoder` e `node gerar.mjs`.
import { encodeToKTX2 } from 'ktx2-encoder';
import fs from 'fs';
async function tex(W){const px=new Uint8Array(W*W*4);for(let y=0;y<W;y++)for(let x=0;x<W;x++)px.set(x<W/2?[220,40,30,255]:[30,60,220,255],(y*W+x)*4);
 return Buffer.from(await encodeToKTX2(new Uint8Array(4),{imageDecoder:async()=>({width:W,height:W,data:px}),isUASTC:true,generateMipmap:true,isSetKTX2SRGBTransferFunc:true}));}
const out='./saida/';
fs.mkdirSync(out,{recursive:true});
const t=[64,32,16];
for(let i=0;i<3;i++)fs.writeFileSync(out+'textura.'+i+'.ktx2',await tex(t[i]));
// GLB: um quadrado com UV e a textura 64 como KHR_texture_basisu
const k=await tex(64);
const pos=new Float32Array([-1,0,0, 1,0,0, 1,2,0, -1,2,0]),uv=new Float32Array([0,1, 1,1, 1,0, 0,0]),idx=new Uint16Array([0,1,2,0,2,3]);
const pad=b=>Buffer.concat([b,Buffer.alloc((4-b.length%4)%4)]);
const bufs=[pad(Buffer.from(pos.buffer)),pad(Buffer.from(uv.buffer)),pad(Buffer.from(idx.buffer)),pad(k)];
let off=0;const views=bufs.map(b=>{const v={buffer:0,byteOffset:off,byteLength:b.length};off+=b.length;return v;});
views[3].byteLength=k.length;
const json={asset:{version:'2.0'},extensionsUsed:['KHR_texture_basisu'],extensionsRequired:['KHR_texture_basisu'],
 scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name:'quadro'}],
 meshes:[{primitives:[{attributes:{POSITION:0,TEXCOORD_0:1},indices:2,material:0}]}],
 materials:[{pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0}}],
 textures:[{extensions:{KHR_texture_basisu:{source:0}}}],images:[{mimeType:'image/ktx2',bufferView:3}],
 samplers:[],accessors:[{bufferView:0,componentType:5126,count:4,type:'VEC3',min:[-1,0,0],max:[1,2,0]},{bufferView:1,componentType:5126,count:4,type:'VEC2'},{bufferView:2,componentType:5123,count:6,type:'SCALAR'}],
 bufferViews:views,buffers:[{byteLength:off}]};
delete json.samplers;
const js=pad2(Buffer.from(JSON.stringify(json)));function pad2(b){return Buffer.concat([b,Buffer.alloc((4-b.length%4)%4,0x20)]);}
const bin=Buffer.concat(bufs);
const h=Buffer.alloc(12);h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(12+8+js.length+8+bin.length,8);
const c1=Buffer.alloc(8);c1.writeUInt32LE(js.length);c1.write('JSON',4);const c2=Buffer.alloc(8);c2.writeUInt32LE(bin.length);c2.write('BIN\0',4);
fs.writeFileSync(out+'quadro.glb',Buffer.concat([h,c1,js,c2,bin]));
