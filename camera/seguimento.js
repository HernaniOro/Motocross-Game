'use strict';

// dono é o jogador da tela: o modo de câmera, o amortecimento e o tremor são dele,
// mesmo quando a câmera segue a moto de outro (rd)
function updateCamera(rd,cam,dt,dono){
  if(!cam)return;
  dono=dono||rd;
  const f=_cf.set(Math.sin(rd.yaw),0,Math.cos(rd.yaw));
  const spd=clamp(Math.abs(rd.speed)/MAXSPD,0,1);
  const C=dono.cam;

  // ---------------- capacete ----------------
  // preso na moto, mas a cabeça amortece o balanço: sem isso cada solavanco
  // joga a imagem inteira e a visão fica injogável
  if(dono.camMode===2){
    const eyeY=rd.pos.y+1.74;
    C.fpY=C.fpOn?lerp(C.fpY,eyeY,1-Math.exp(-dt/0.07)):eyeY;
    C.fpP=C.fpOn?lerp(C.fpP,rd.pitch,1-Math.exp(-dt/0.20)):rd.pitch;
    C.fpR=C.fpOn?lerp(C.fpR,rd.roll,1-Math.exp(-dt/0.22)):rd.roll;
    C.fpOn=true;
    cam.position.copy(rd.pos).addScaledVector(f,0.34);   // à frente do capacete, não dentro dele
    cam.position.y=C.fpY;
    look.copy(rd.pos).addScaledVector(f,18);
    look.y=rd.pos.y+1.60+Math.sin(clamp(C.fpP*0.55,-0.8,0.8))*18;
    cam.lookAt(look);
    cam.rotateZ(-C.fpR*0.45);
    cam.fov=lerp(cam.fov,70+spd*4,0.1);
    cam.updateProjectionMatrix();
    C.ready=false;
    return;
  }
  C.fpOn=false;

  // ---------------- perseguição ----------------
  const near=(dono.camMode===0);
  let dist =near?5.9:9.8;
  let hgt  =near?2.35:4.2;
  const ahead=near?2.4:3.4;
  const fov  =near?62:57;
  if(!rd.grounded){dist+=0.9;hgt+=0.7;}

  camTarget.copy(rd.pos).addScaledVector(f,-dist);
  const wantY=rd.pos.y+hgt;
  C.y=C.ready?lerp(C.y,wantY,1-Math.exp(-dt/0.20)):wantY;
  camTarget.y=Math.max(C.y,rd.pos.y+1.15);

  let need=0;
  for(let i=1;i<=5;i++){
    const t=i/5;
    const hh=terrainH(lerp(rd.pos.x,camTarget.x,t),lerp(rd.pos.z,camTarget.z,t))+1.5;
    const lineY=lerp(rd.pos.y+1.2,camTarget.y,t);
    if(hh>lineY)need=Math.max(need,hh-lineY);
  }
  C.lift=lerp(C.lift,Math.min(need,3.0),1-Math.exp(-dt/(need>C.lift?0.07:0.40)));
  camTarget.y+=C.lift;

  if(!C.ready){C.pos.copy(camTarget);C.ready=true;}
  else C.pos.lerp(camTarget,1-Math.exp(-dt/0.045));

  const dx=C.pos.x-rd.pos.x,dz=C.pos.z-rd.pos.z,dh=Math.hypot(dx,dz)||1;
  const maxD=dist*1.12,minD=dist*0.55;
  if(dh>maxD){C.pos.x=rd.pos.x+dx/dh*maxD;C.pos.z=rd.pos.z+dz/dh*maxD;}
  else if(dh<minD){C.pos.x=rd.pos.x+dx/dh*minD;C.pos.z=rd.pos.z+dz/dh*minD;}

  cam.position.copy(C.pos);
  if(dono.shake>0.01){
    cam.position.x+=(Math.random()-0.5)*dono.shake*0.45;
    cam.position.y+=(Math.random()-0.5)*dono.shake*0.45;
    dono.shake*=Math.pow(0.02,dt);
  }
  look.copy(rd.pos).addScaledVector(f,ahead);
  look.y=rd.pos.y+1.3;
  cam.lookAt(look);
  cam.fov=lerp(cam.fov,fov+spd*5,0.08);
  cam.updateProjectionMatrix();
}

