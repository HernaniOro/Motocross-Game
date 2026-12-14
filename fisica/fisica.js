'use strict';

/* ------------------------------------------------------------------ física */
// um passo de 1/120 s de uma moto: cada módulo cuida de uma parte do movimento
// (direcao, cambio, motor, chao, ar, contato, queda); este arquivo os ordena e guarda o
// portão de largada, o deslocamento, a subida da rampa (rateMax) e as voltas.
function physics(rd,dt){
  atualizarDirecao(rd,dt);
  cambio(rd,dt);
  const fwd=_fwd.set(Math.sin(rd.yaw),0,Math.cos(rd.yaw));
  if(rd.gated){                      // portão de largada: motor gira, moto não anda
    rd.speed=0;rd.vy=0;rd.grounded=true;
    rd.pos.y=terrainH(rd.pos.x,rd.pos.z);
    rd.smoothG=rd.prevSmoothG=rd.pos.y;
    rd.pitch=lerp(rd.pitch,rd.revs*0.10,1-Math.exp(-dt/0.2));
    return;
  }
  if(rd.crashed){fisicaQueda(rd,dt,fwd);return;}

  const nrm=terrainNormal(rd.pos.x,rd.pos.z);
  const slope=-(nrm.x*fwd.x+nrm.z*fwd.z)/Math.max(nrm.y,0.2);
  const onTrack=maskAt(rd.pos.x,rd.pos.z)>0.42;

  if(rd.grounded)motorNoChao(rd,dt,slope,onTrack);
  else motorNoAr(rd,dt);
  guiar(rd,dt);

  // deslocamento
  rd.pos.x+=fwd.x*rd.speed*dt;rd.pos.z+=fwd.z*rd.speed*dt;
  if(contatoComABorda(rd))return;

  const gH=terrainH(rd.pos.x,rd.pos.z);
  const k=1-Math.exp(-dt/0.085);
  rd.prevSmoothG=rd.smoothG;
  rd.smoothG+=(gH-rd.smoothG)*k;
  // subida da rampa medida no próprio terreno (2 m atrás), sem atraso de filtro.
  // o filtro temporal atrasava 2,6 m a 110 km/h e fazia a moto decolar antes da beirada.
  const hBack=terrainH(rd.pos.x-fwd.x*2,rd.pos.z-fwd.z*2);
  const slopeBack=(gH-hBack)/2;
  rd.rateMax=Math.max(slopeBack*Math.max(0,rd.speed),rd.rateMax*Math.exp(-dt/0.28));

  if(rd.grounded)fisicaNoChao(rd,dt,fwd,nrm,slope,slopeBack,onTrack,gH);
  else if(fisicaNoAr(rd,dt,fwd,gH))return;

  contatoComALadeira(rd,onTrack,slope);

  // progresso / voltas
  const ns=nearestSample(rd.pos.x,rd.pos.z,2);
  if(ns){
    rd.lastIdx=ns.i;
    rd.prevProgress=rd.progress;
    rd.progress=ns.i/SAMP;
    if(rd.prevProgress>0.85&&rd.progress<0.15)onCrossLine(rd);
    else if(rd.prevProgress<0.15&&rd.progress>0.85){rd.crossings=Math.max(0,rd.crossings-1);rd.lapNula=true;} // voltou de ré
  }
  rd.raceProgress=rd.crossings+rd.progress;
  if(rd.crossings>0&&!rd.finished)rd.lapT+=dt;
}
