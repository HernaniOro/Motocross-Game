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
  const livre=evitarTraseira(rd,dt);
  const off=clamp(rd.aiLine*HW+rd.aiDesvio,-0.8*HW,0.8*HW);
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
  rd.throttle=rd.speed<vlim&&livre>0?1:0;
  rd.brake=rd.speed>vlim*1.05||livre<0?1:0;
  if(!rd.grounded){rd.throttle=1;rd.brake=0;}   // baixa o nariz no ar
}


// Quem vai mais devagar logo à frente: a CPU abre para o lado livre e, se ainda assim
// vai chegar na traseira, alivia (0) ou freia (-1). Sem isso ela cai a cada moto lenta,
// porque bater por trás com mais de 25 km/h de diferença derruba quem bate.
function evitarTraseira(rd,dt){
  const fx=Math.sin(rd.yaw),fz=Math.cos(rd.yaw);
  let livre=1,lado=0;
  for(let i=0;i<riders.length;i++){
    const o=riders[i];
    if(o===rd||foraDoContato(o))continue;
    const ex=o.pos.x-rd.pos.x,ez=o.pos.z-rd.pos.z;
    const frente=ex*fx+ez*fz,aoLado=ex*fz-ez*fx;
    if(frente<=0||Math.abs(aoLado)>MOTO_LARG*2)continue;
    const chega=rd.speed-o.speed*Math.cos(o.yaw-rd.yaw);
    const folga=frente-MOTO_COMP;
    if(chega<=0||folga>4+chega*1.5)continue;
    lado+=aoLado>=0?1:-1;                 // T.rx,T.rz aponta para o lado contrário de aoLado
    if(folga<1+chega*0.9)livre=Math.min(livre,0);
    if(chega>CONTATO.diferencaQueDerruba*0.6&&folga<1+chega*0.45)livre=-1;
  }
  const alvo=lado?Math.sign(lado)*MOTO_LARG*3:0;
  rd.aiDesvio+=(alvo-rd.aiDesvio)*(1-Math.exp(-dt/(lado?0.25:1.2)));
  return livre;
}
