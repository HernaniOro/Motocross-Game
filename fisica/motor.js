'use strict';

/* -------------------------------------------------------------------- motor */
// Atrito e arrasto tiram dv do tamanho da velocidade, para a frente ou de ré, e param em
// zero: subtraídos direto, empurrariam para trás a moto parada ou andando de ré.
function resistir(v,dv){return v>0?Math.max(0,v-dv):Math.min(0,v+dv);}
// velocidade ao longo da moto no chão: potência, freio, ladeira, atrito e arrasto
function motorNoChao(rd,dt,slope,onTrack){
  const p=rd.perfil;
  rd.speed+=rd.throttle*p.potencia*(1-clamp(rd.speed/MAXSPD,0,1)*p.quedaDePotencia)*dt;
  rd.speed-=rd.brake*(rd.speed>0.5?p.freio:-p.reCom)*dt;
  rd.speed-=slope*GRAV*p.pesoDaLadeira*dt;
  rd.speed=resistir(rd.speed,(onTrack?p.atritoPista:p.atritoFora)*dt);
  rd.speed=resistir(rd.speed,p.arrastoDoAr*rd.speed*rd.speed*dt);
  const hardTurn=Math.abs(rd.steer)*clamp(rd.speed/22,0,1);
  rd.speed-=hardTurn*hardTurn*p.perdaNaCurva*dt;
  rd.speed=clamp(rd.speed,p.velMinima,MAXSPD*(onTrack?1:p.foraDaPista));
}
function motorNoAr(rd,dt){
  rd.speed=resistir(rd.speed,rd.perfil.arrastoNoAr*rd.speed*rd.speed*dt);
}
// curva da moto: o raio cresce com a velocidade
function guiar(rd,dt){
  const p=rd.perfil;
  const turnR=p.raioBase+Math.abs(rd.speed)*p.raioPorVelocidade;
  const yawRate=rd.steer*(rd.speed/turnR)*(rd.grounded?1:p.curvaNoAr);
  rd.yaw-=yawRate*dt;
  rd.wheelSpin+=rd.speed/rd.mesh.wheelRad*dt;
}
