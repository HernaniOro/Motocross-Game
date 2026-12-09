'use strict';

/* ------------------------------------------------- heightmap + buckets */
const BS=13, BN=Math.ceil(WORLD/BS);
let buckets=null;
function buildBuckets(){
  buckets=new Array(BN*BN);
  for(let i=0;i<SAMP;i++){
    const bx=clamp(Math.floor((P[i].x+HALF)/BS),0,BN-1);
    const bz=clamp(Math.floor((P[i].z+HALF)/BS),0,BN-1);
    const k=bz*BN+bx;
    (buckets[k]||(buckets[k]=[])).push(i);
  }
}
function nearestSample(x,z,radius){
  const bx=clamp(Math.floor((x+HALF)/BS),0,BN-1);
  const bz=clamp(Math.floor((z+HALF)/BS),0,BN-1);
  let best=-1,bd=1e9;
  const R=radius||1;
  for(let dz=-R;dz<=R;dz++)for(let dx=-R;dx<=R;dx++){
    const cx=bx+dx,cz=bz+dz;
    if(cx<0||cz<0||cx>=BN||cz>=BN)continue;
    const arr=buckets[cz*BN+cx];if(!arr)continue;
    for(let n=0;n<arr.length;n++){
      const i=arr[n],ddx=x-P[i].x,ddz=z-P[i].z,d=ddx*ddx+ddz*ddz;
      if(d<bd){bd=d;best=i;}
    }
  }
  if(best<0)return null;
  const i=best;
  const lat=(x-P[i].x)*T[i].rx+(z-P[i].z)*T[i].rz;
  return {i:i,d:Math.sqrt(bd),lat:lat};
}
function bermExtra(i,lat){
  if(bank[i]<=0.001)return 0;
  if(lat*bankSide[i]<=0)return 0;
  const t=clamp(Math.abs(lat)/(HW+2.2),0,1.32);
  return bank[i]*2.5*t*t;
}

