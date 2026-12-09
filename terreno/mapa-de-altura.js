'use strict';

function buildHeightmap(){
  for(let j=0;j<GRID;j++){
    const z=-HALF+j*CELL;
    for(let i=0;i<GRID;i++){
      const x=-HALF+i*CELL,idx=j*GRID+i;
      const bh=baseH(x,z);
      const ns=nearestSample(x,z,2);
      if(!ns||ns.d>HW+BLEND+2){H[idx]=bh;M[idx]=0;LAT[idx]=9;continue;}
      LAT[idx]=ns.lat;
      const top=baseLine[ns.i]+featH[ns.i]+bermExtra(ns.i,ns.lat);
      if(ns.d<=HW){H[idx]=top;M[idx]=1;}
      else{
        const t=smoothstep(HW,HW+BLEND,ns.d);
        H[idx]=lerp(top,bh,t);M[idx]=1-t;
      }
    }
  }
}

function sampleGrid(A,x,z){
  const fx=(x+HALF)/CELL,fz=(z+HALF)/CELL;
  let i=Math.floor(fx),j=Math.floor(fz);
  i=clamp(i,0,GRID-2);j=clamp(j,0,GRID-2);
  const tx=clamp(fx-i,0,1),tz=clamp(fz-j,0,1);
  const a=A[j*GRID+i],b=A[j*GRID+i+1],c=A[(j+1)*GRID+i],d=A[(j+1)*GRID+i+1];
  return lerp(lerp(a,b,tx),lerp(c,d,tx),tz);
}
const terrainH=(x,z)=>sampleGrid(H,x,z);
const maskAt=(x,z)=>sampleGrid(M,x,z);
const _n=new THREE.Vector3();
function terrainNormal(x,z){
  const e=CELL;
  const hx=terrainH(x+e,z)-terrainH(x-e,z);
  const hz=terrainH(x,z+e)-terrainH(x,z-e);
  return _n.set(-hx/(2*e),1,-hz/(2*e)).normalize();
}

