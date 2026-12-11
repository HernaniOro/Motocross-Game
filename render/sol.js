'use strict';

function sunTrack(){
  if(!humans.length)return;
  let cx=0,cy=0,cz=0,sp=0;
  const vistos=humans.map(alvoDaCamera);
  vistos.forEach(r=>{cx+=r.pos.x;cy+=r.pos.y;cz+=r.pos.z;});
  cx/=humans.length;cy/=humans.length;cz/=humans.length;
  vistos.forEach(r=>{sp=Math.max(sp,Math.hypot(r.pos.x-cx,r.pos.z-cz));});
  const size=clamp(34+sp*0.95,34,150);
  const c=sun.shadow.camera;
  if(Math.abs(c.right-size)>3){c.left=-size;c.right=size;c.top=size;c.bottom=-size;c.updateProjectionMatrix();}
  const CS=CLIMAS[climaAtual].sol;
  sun.position.set(cx+CS[0],cy+CS[1],cz+CS[2]);
  sun.target.position.set(cx,cy,cz);
}

