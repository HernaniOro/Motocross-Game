'use strict';

/* --------------------------------------------------------------------- chão */
// Subida com que a moto deixa a beirada: a velocidade vezes a inclinação da rampa
// (rateMax). O corpo para trás (rd.lean negativo) é a pré-carga, que dá mais altura.
// O teto só segura o que passa do maior salto da pista.
function impulsoNaBeirada(rd){
  const p=rd.perfil,v=Math.max(0,rd.rateMax)*LAUNCH;
  if(assistencia&&rd.human)return softCap(v);
  const comCorpo=v*Math.sqrt(1+p.preCarga*clamp(-rd.lean,0,1));
  const j=p.impulsoJoelho,t=p.impulsoTeto;
  return comCorpo<=j?comCorpo:t-(t-j)*Math.exp(-(comCorpo-j)/(t-j));
}

// moto com as rodas no chão: decide se decola na beirada; senão, assenta no terreno.
function fisicaNoChao(rd,dt,fwd,nrm,slope,slopeBack,onTrack,gH){
  rd.pos.y=gH;
  // decola quando o impulso vertical levaria a moto ACIMA do terreno logo à frente.
  // é o critério físico do desgrude — funciona em qualquer rampa e em qualquer ângulo.
  // sondagem curta, do tamanho da moto: a roda dianteira é que decide o desgrude.
  // sondar longe demais faz a moto decolar no meio da rampa e cair nela de volta.
  // desgruda quando o chão à frente cai claramente abaixo da inclinação que
  // a moto vinha subindo — a beirada da rampa, medida ao longo da direção real
  const LOOK_M=1.5;
  const hAhead=terrainH(rd.pos.x+fwd.x*LOOK_M,rd.pos.z+fwd.z*LOOK_M);
  const slopeAheadM=(hAhead-gH)/LOOK_M;
  const launchV=impulsoNaBeirada(rd);
  if(launchV>3.0&&(slopeBack-slopeAheadM)>0.21&&rd.speed>4){
    rd.vy=launchV;rd.grounded=false;rd.pos.y=gH+0.02;rd.rateMax=0;rd.airPeak=rd.pos.y;
    rd.squash=-0.10;
    rd.airTime=0;rd.airStart.copy(rd.pos);
    emitDust(rd.pos.x,rd.pos.y,rd.pos.z,fwd.x*rd.speed,fwd.z*rd.speed,7);
    return;
  }
  rd.vy=0;
  // alinha com o terreno
  const tp=Math.atan(slope);
  const wheelie=rd.throttle*clamp(1-rd.speed/14,0,1)*0.3;   // empina saindo da curva
  rd.pitch=lerp(rd.pitch,tp+wheelie,1-Math.exp(-dt/0.09));
  const rl=Math.atan((nrm.x*(-fwd.z)+nrm.z*fwd.x)/Math.max(nrm.y,0.2));
  const leanT=rd.steer*clamp(rd.speed/13,0,1)*0.62;
  rd.roll=lerp(rd.roll,rl+leanT,1-Math.exp(-dt/0.09));
  // solavancos: perde um pouco de velocidade em terreno irregular
  const rough=Math.abs(gH-rd.smoothG);
  if(rough>0.16){rd.speed=resistir(rd.speed,rough*2.6*dt);rd.shake=Math.max(rd.shake,clamp(rough*0.8,0,0.5));}
  // poeira e terra jogada pela roda traseira
  const share=rd.human?1:0.35;
  if(rd.speed>5&&Math.random()<clamp(rd.speed/26,0,1)*share)
    emitDust(rd.pos.x-fwd.x*0.7,rd.pos.y,rd.pos.z-fwd.z*0.7,fwd.x*rd.speed,fwd.z*rd.speed,1);
  const roostForce=rd.throttle*clamp(rd.speed/9,0,1)+Math.abs(rd.steer)*clamp(rd.speed/16,0,1);
  if(onTrack&&rd.speed>5&&Math.random()<roostForce*(rd.human?1:0.2)){
    emitRoost(rd.pos.x-fwd.x*0.85,rd.pos.y,rd.pos.z-fwd.z*0.85,fwd.x,fwd.z,rd.speed,rd.human?2:1);
    torroes(rd,roostForce*rd.speed/MAXSPD*2);
  }
}
