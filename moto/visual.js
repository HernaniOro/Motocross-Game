'use strict';

// parte visual: uma vez por quadro, não a cada passo de física
function updateVisual(rd,dt){
  const gH=terrainH(rd.pos.x,rd.pos.z);
  const m=rd.mesh;
  if(rd.crashed)return;
  m.root.position.copy(rd.pos);
  m.root.rotation.set(0,0,0);
  m.root.rotateY(rd.yaw);m.root.rotateX(-rd.pitch);m.root.rotateZ(rd.roll);

  // suspensão + animação
  rd.squash*=Math.exp(-dt/0.13);
  const comp=clamp((gH-rd.smoothG)*0.5,-0.3,0.3)+rd.squash;
  m.body.position.y=lerp(m.body.position.y,-comp,0.32);
  m.fork.position.y=lerp(m.fork.position.y,m.forkY-comp*0.55,0.3);
  m.wheelR.rotation.x=rd.wheelSpin;
  m.wheelF.rotation.x=rd.wheelSpin;
  m.fork.rotation.y=lerp(m.fork.rotation.y,-rd.steer*0.42,0.25);
  const att=rd.grounded?clamp(rd.speed/MAXSPD,0,1):0.15;
  const rough=Math.abs(gH-rd.smoothG);
  m.rider.rotation.x=lerp(m.rider.rotation.x,(rd.grounded?0.1+att*0.28:-0.14)+rd.lean*0.3,0.12);   // lean: corpo do analógico direito, + é para frente
  m.rider.rotation.z=lerp(m.rider.rotation.z,-rd.steer*0.16,0.1);   // joga o corpo pra dentro da curva
  m.rider.rotation.y=lerp(m.rider.rotation.y,-rd.steer*0.12,0.1);   // olha pra onde vai
  m.rider.position.z=lerp(m.rider.position.z,(rd.grounded?att*0.16:-0.12)+rd.lean*0.12,0.12);
  m.rider.position.y=lerp(m.rider.position.y,0.90+((!rd.grounded||rough>0.2)?0.055:0),0.14);

  // sombra
  m.shadow.position.set(rd.pos.x,gH+0.06,rd.pos.z);
  m.shadow.rotation.z=-rd.yaw;
  const ay=clamp(1-(rd.pos.y-gH)/6,0.15,1);
  m.shadow.material.opacity=ay*0.75;
  m.shadow.scale.setScalar(lerp(1.35,1,ay));
}

