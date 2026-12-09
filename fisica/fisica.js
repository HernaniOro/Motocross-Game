'use strict';

/* ------------------------------------------------------------------ física */
function respawn(rd){
  const i=rd.lastIdx;
  rd.pos.set(P[i].x,terrainH(P[i].x,P[i].z),P[i].z);
  rd.yaw=Math.atan2(T[i].x,T[i].z);
  rd.speed=6;rd.vy=0;rd.pitch=0;rd.roll=0;rd.grounded=true;
  rd.smoothG=rd.prevSmoothG=rd.pos.y;rd.rateMax=0;rd.pitchVel=0;rd.squash=0;
  rd.crashed=false;rd.crashT=0;rd.airTime=0;
  rd.mesh.root.rotation.set(0,rd.yaw,0);
}
function crash(rd,msg){
  if(rd.crashed)return;
  rd.crashed=true;rd.crashT=0;
  rd.crashSpin.set((Math.random()-0.5)*7,(Math.random()-0.5)*5,(Math.random()-0.5)*9);
  rd.speed*=0.15;rd.shake=1;
  if(rd.human)flash(msg||'CAIU!','#D23B22');
  thud(16,rd===S?null:rd);
  emitDust(rd.pos.x,rd.pos.y,rd.pos.z,0,0,40);
  emitRoost(rd.pos.x,rd.pos.y,rd.pos.z,0,0,10,16);
}

function physics(rd,dt){
  const fwd=_fwd.set(Math.sin(rd.yaw),0,Math.cos(rd.yaw));
  if(rd.gated){                      // portão de largada: motor gira, moto não anda
    rd.speed=0;rd.vy=0;rd.grounded=true;
    rd.pos.y=terrainH(rd.pos.x,rd.pos.z);
    rd.smoothG=rd.prevSmoothG=rd.pos.y;
    rd.pitch=lerp(rd.pitch,rd.revs*0.10,1-Math.exp(-dt/0.2));
    return;
  }
  if(rd.crashed){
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
    return;
  }

  const nrm=terrainNormal(rd.pos.x,rd.pos.z);
  const slope=-(nrm.x*fwd.x+nrm.z*fwd.z)/Math.max(nrm.y,0.2);
  const onTrack=maskAt(rd.pos.x,rd.pos.z)>0.42;

  // motor / frenagem
  if(rd.grounded){
    rd.speed+=rd.throttle*24*(1-clamp(rd.speed/MAXSPD,0,1)*0.86)*dt;
    rd.speed-=rd.brake*(rd.speed>0.5?19:-7)*dt;
    rd.speed-=slope*GRAV*0.92*dt;
    rd.speed-=(onTrack?0.5:4.2)*dt;
    rd.speed-=0.0021*rd.speed*rd.speed*dt;
    const hardTurn=Math.abs(rd.steer)*clamp(rd.speed/22,0,1);
    rd.speed-=hardTurn*hardTurn*8*dt;
    rd.speed=clamp(rd.speed,-6,MAXSPD*(onTrack?1:0.66));
  } else {
    rd.speed-=0.0012*rd.speed*rd.speed*dt;
  }

  // direção
  const turnR=6.2+Math.abs(rd.speed)*0.78;
  const yawRate=rd.steer*(rd.speed/turnR)*(rd.grounded?1:0.28);
  rd.yaw-=yawRate*dt;
  rd.wheelSpin+=rd.speed/rd.mesh.wheelRad*dt;

  // deslocamento
  rd.pos.x+=fwd.x*rd.speed*dt;rd.pos.z+=fwd.z*rd.speed*dt;
  if(Math.hypot(rd.pos.x,rd.pos.z)>HALF-10){if(rd.human)flash('VOLTOU PRA PISTA','#F2D024');respawn(rd);return;}

  const gH=terrainH(rd.pos.x,rd.pos.z);
  const k=1-Math.exp(-dt/0.085);
  rd.prevSmoothG=rd.smoothG;
  rd.smoothG+=(gH-rd.smoothG)*k;
  const rate=(rd.smoothG-rd.prevSmoothG)/Math.max(dt,1e-4);
  // subida da rampa medida no próprio terreno (2 m atrás), sem atraso de filtro.
  // o filtro temporal atrasava 2,6 m a 110 km/h e fazia a moto decolar antes da beirada.
  const hBack=terrainH(rd.pos.x-fwd.x*2,rd.pos.z-fwd.z*2);
  const slopeBack=(gH-hBack)/2;
  rd.rateMax=Math.max(slopeBack*Math.max(0,rd.speed),rd.rateMax*Math.exp(-dt/0.28));

  if(rd.grounded){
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
    const launchV=softCap(Math.max(0,rd.rateMax)*LAUNCH);
    if(launchV>3.0&&(slopeBack-slopeAheadM)>0.21&&rd.speed>4){
      rd.vy=launchV;rd.grounded=false;rd.pos.y=gH+0.02;rd.rateMax=0;
      rd.squash=-0.10;
      rd.airTime=0;rd.airStart.copy(rd.pos);
      emitDust(rd.pos.x,rd.pos.y,rd.pos.z,fwd.x*rd.speed,fwd.z*rd.speed,7);
    } else {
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
      if(rough>0.16){rd.speed-=rough*2.6*dt;rd.shake=Math.max(rd.shake,clamp(rough*0.8,0,0.5));}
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
  } else {
    rd.vy-=GRAV*dt;rd.pos.y+=rd.vy*dt;rd.airTime+=dt;
    // controle de nariz no ar
    // a tecla define a ATITUDE ALVO da moto, não um torque que acumula.
    // com torque, segurar o acelerador (que ninguém solta) cravava o nariz no chão.
    const nose=(rd.throttle>0.5?1:0)-(rd.brake>0.5?1:0);
    const tgtPitch=nose>0?-0.26:(nose<0?0.5:0);
    rd.pitch=lerp(rd.pitch,tgtPitch,1-Math.exp(-dt/0.36));
    rd.roll=lerp(rd.roll,rd.steer*0.72,1-Math.exp(-dt/0.22));
    if(rd.pos.y<=gH){
      // pouso
      const ah=terrainH(rd.pos.x+fwd.x*3.2,rd.pos.z+fwd.z*3.2);
      const gp=Math.atan((ah-gH)/3.2);
      const mis=Math.abs(rd.pitch-gp);
      const impact=Math.max(0,-rd.vy);
      rd.pos.y=gH;rd.grounded=false;
      const dist=rd.pos.distanceTo(rd.airStart);
      rd.airDist=dist;
      if(rd.airTime>0.35)rd.bestAir=Math.max(rd.bestAir,rd.airTime);
      if(impact>1.5){thud(impact,rd===S?null:rd);torroes(rd,impact/14);}
      emitDust(rd.pos.x,gH,rd.pos.z,fwd.x*rd.speed,fwd.z*rd.speed,Math.round(clamp(impact,2,14))*(rd.human?1:0.4)|0);
      emitRoost(rd.pos.x,gH,rd.pos.z,fwd.x,fwd.z,rd.speed,Math.round(clamp(impact*0.7,2,11))*(rd.human?1:0.4)|0);
      if(rd.airTime<0.12){   // repique curto: não é pouso, não penaliza
        rd.grounded=true;rd.vy=0;rd.rateMax=0;rd.smoothG=gH;rd.prevSmoothG=gH;return;
      }
      if((impact>7&&mis>0.92)||(impact>15&&mis>0.62)){ crash(rd,'PANCADA!'); return; }
      rd.speed*=1-clamp(mis*0.42,0,0.5);
      rd.speed-=impact*mis*0.45;
      rd.shake=clamp(impact/14,0,0.8);
      if(rd.airTime>0.55&&mis<0.2){rd.speed=Math.min(MAXSPD,rd.speed+2.4);if(rd.human)flash('POUSO PERFEITO +','#7DD37B');}
      else if(rd.airTime>0.9&&rd.human)flash(dist.toFixed(0)+' M DE VOO','#F2D024');
      rd.grounded=true;rd.vy=0;rd.rateMax=0;rd.pitchVel=0;rd.squash=clamp(impact*0.035,0,0.42);
      rd.smoothG=gH;rd.prevSmoothG=gH;
    }
  }

  // saiu muito da pista em ladeira íngreme
  if(!onTrack&&rd.grounded&&Math.abs(slope)>0.95&&rd.speed>16)crash(rd,'FORA DA PISTA');

  // progresso / voltas
  const ns=nearestSample(rd.pos.x,rd.pos.z,2);
  if(ns){
    rd.lastIdx=ns.i;
    rd.prevProgress=rd.progress;
    rd.progress=ns.i/SAMP;
    if(rd.prevProgress>0.85&&rd.progress<0.15)onCrossLine(rd);
    else if(rd.prevProgress<0.15&&rd.progress>0.85)rd.crossings=Math.max(0,rd.crossings-1); // voltou de ré
  }
  rd.raceProgress=rd.crossings+rd.progress;
  if(rd.crossings>0&&!rd.finished)rd.lapT+=dt;
}

