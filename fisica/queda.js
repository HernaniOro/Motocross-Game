'use strict';

/* ------------------------------------------------------------------- queda */
function respawn(rd){
  if(rd.fora)return;
  const i=rd.lastIdx;
  rd.pos.set(P[i].x,terrainH(P[i].x,P[i].z),P[i].z);
  rd.yaw=Math.atan2(T[i].x,T[i].z);
  rd.speed=6;rd.vy=0;rd.pitch=0;rd.roll=0;rd.grounded=true;
  rd.smoothG=rd.prevSmoothG=rd.pos.y;rd.rateMax=0;rd.pitchVel=0;rd.squash=0;
  rd.crashed=false;rd.crashT=0;rd.airTime=0;
  rd.semContato=CONTATO.foraDoContato;
  rd.mesh.root.rotation.set(0,rd.yaw,0);
}
function crash(rd,msg){
  if(rd.crashed)return;
  rd.crashed=true;rd.crashT=0;
  rd.crashSpin.set((Math.random()-0.5)*7,(Math.random()-0.5)*5,(Math.random()-0.5)*9);
  rd.speed*=0.15;rd.shake=1;
  if(rd.human)flash(msg||'CAIU!','#D23B22');
  thud(16,rd);
  emitDust(rd.pos.x,rd.pos.y,rd.pos.z,0,0,40);
  emitRoost(rd.pos.x,rd.pos.y,rd.pos.z,0,0,10,16);
}

// moto caída: desliza, quica e volta à pista depois de 1,7 s
function fisicaQueda(rd,dt,fwd){
  rd.crashT+=dt;
  rd.pos.x+=fwd.x*rd.speed*dt;rd.pos.z+=fwd.z*rd.speed*dt;
  rd.speed*=Math.pow(0.05,dt);
  const g=terrainH(rd.pos.x,rd.pos.z);
  rd.vy-=GRAV*dt;rd.pos.y+=rd.vy*dt;
  if(rd.pos.y<g){rd.pos.y=g;rd.vy*=-0.25;rd.crashSpin.multiplyScalar(0.7);}
  const mr=rd.mesh.root;
  mr.rotation.x+=rd.crashSpin.x*dt;mr.rotation.y+=rd.crashSpin.y*dt;mr.rotation.z+=rd.crashSpin.z*dt;
  mr.position.copy(rd.pos);
  if(rd.crashT>1.7)respawn(rd);
}
