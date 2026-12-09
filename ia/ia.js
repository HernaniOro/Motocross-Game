'use strict';

/* ------------------------------------------------------------------ IA */
function aiControl(rd,dt){
  if(rd.finished){rd.throttle=0;rd.brake=1;rd.steerIn=0;return;}
  const ns=nearestSample(rd.pos.x,rd.pos.z,3);
  if(!ns){rd.throttle=1;rd.brake=0;return;}
  rd.aiTimer-=dt;
  if(rd.aiTimer<=0){rd.aiTimer=1.6+Math.random()*2.6;
    rd.aiLine=clamp(rd.aiLine+(Math.random()-0.5)*0.6,-0.6,0.6);}
  // mira num ponto adiante, com linha própria para não andarem colados
  const la=Math.round(clamp(10+rd.speed*0.8,10,55)/dsm);
  const j=(ns.i+la)%SAMP;
  const off=rd.aiLine*HW;
  const tx=P[j].x+T[j].rx*off,tz=P[j].z+T[j].rz*off;
  let diff=Math.atan2(tx-rd.pos.x,tz-rd.pos.z)-rd.yaw;
  diff=Math.atan2(Math.sin(diff),Math.cos(diff));
  rd.steerIn=clamp(-diff*2.6,-1,1);
  // frenagem de piloto: para cada curva à frente, calcula a velocidade máxima
  // dela e quanto dá pra estar correndo agora ainda conseguindo frear a tempo
  let vlim=MAXSPD*rd.skill;
  const scan=Math.round(105/dsm),step=Math.max(1,Math.round(2.5/dsm));
  for(let n=step;n<scan;n+=step){
    const kk=K[(ns.i+n)%SAMP];
    if(kk<0.0045)continue;
    const vCorner=Math.sqrt(15/kk);
    if(vCorner>=vlim)continue;
    const d=n*dsm;
    vlim=Math.min(vlim,Math.sqrt(vCorner*vCorner+2*16*d));
  }
  rd.throttle=rd.speed<vlim?1:0;
  rd.brake=rd.speed>vlim*1.05?1:0;
  if(!rd.grounded){rd.throttle=1;rd.brake=0;}   // baixa o nariz no ar
}

