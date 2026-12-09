'use strict';

/* ----------------------------------------------------------------------- ar */
// moto no ar: gravidade, controle do nariz e pouso. Responde true quando o passo
// termina aqui (queda no pouso ou repique curto), sem contar a volta.
function fisicaNoAr(rd,dt,fwd,gH){
  rd.vy-=GRAV*dt;rd.pos.y+=rd.vy*dt;rd.airTime+=dt;
  // controle de nariz no ar
  // a tecla define a ATITUDE ALVO da moto, não um torque que acumula.
  // com torque, segurar o acelerador (que ninguém solta) cravava o nariz no chão.
  const nose=(rd.throttle>0.5?1:0)-(rd.brake>0.5?1:0);
  const tgtPitch=nose>0?-0.26:(nose<0?0.5:0);
  rd.pitch=lerp(rd.pitch,tgtPitch,1-Math.exp(-dt/0.36));
  rd.roll=lerp(rd.roll,rd.steer*0.72,1-Math.exp(-dt/0.22));
  if(rd.pos.y>gH)return false;
  // pouso
  const ah=terrainH(rd.pos.x+fwd.x*3.2,rd.pos.z+fwd.z*3.2);
  const gp=Math.atan((ah-gH)/3.2);
  const mis=Math.abs(rd.pitch-gp);
  const impact=Math.max(0,-rd.vy);
  rd.pos.y=gH;rd.grounded=false;
  const dist=rd.pos.distanceTo(rd.airStart);
  rd.airDist=dist;
  if(rd.airTime>0.35)rd.bestAir=Math.max(rd.bestAir,rd.airTime);
  if(impact>1.5){thud(impact,rd);torroes(rd,impact/14);}
  emitDust(rd.pos.x,gH,rd.pos.z,fwd.x*rd.speed,fwd.z*rd.speed,Math.round(clamp(impact,2,14))*(rd.human?1:0.4)|0);
  emitRoost(rd.pos.x,gH,rd.pos.z,fwd.x,fwd.z,rd.speed,Math.round(clamp(impact*0.7,2,11))*(rd.human?1:0.4)|0);
  if(rd.airTime<0.12){   // repique curto: não é pouso, não penaliza
    rd.grounded=true;rd.vy=0;rd.rateMax=0;rd.smoothG=gH;rd.prevSmoothG=gH;return true;
  }
  if((impact>7&&mis>0.92)||(impact>15&&mis>0.62)){ crash(rd,'PANCADA!'); return true; }
  rd.speed*=1-clamp(mis*0.42,0,0.5);
  rd.speed-=impact*mis*0.45;
  rd.shake=clamp(impact/14,0,0.8);
  if(rd.airTime>0.55&&mis<0.2){rd.speed=Math.min(MAXSPD,rd.speed+2.4);if(rd.human)flash('POUSO PERFEITO +','#7DD37B');}
  else if(rd.airTime>0.9&&rd.human)flash(dist.toFixed(0)+' M DE VOO','#F2D024');
  rd.grounded=true;rd.vy=0;rd.rateMax=0;rd.pitchVel=0;rd.squash=clamp(impact*0.035,0,0.42);
  rd.smoothG=gH;rd.prevSmoothG=gH;
  return false;
}
