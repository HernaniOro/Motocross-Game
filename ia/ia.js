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
  vlim=aiLimiteDosSaltos(rd,ns.i,vlim);
  rd.throttle=rd.speed<vlim&&livre>0?1:0;
  rd.brake=rd.speed>vlim*1.05||livre<0?1:0;
  if(!rd.grounded)aiNoAr(rd);
}
// Velocidade de entrada (m/s) com que a moto pousa na descida de cada obstáculo, medida no
// banco (testes/banco) nas pistas de teste. Mais rápido que isso ela passa da descida e pousa
// no plano. Os whoops não têm limite.
const AI_ENTRADA={tabletop:22.2,double:23.6,stepup:24.4,booter:22.8,rollers:18.9,rhythm:16.1};
// O double pede velocidade mínima na beirada (a 9 m do começo): abaixo de AI_DOUBLE_MIN a moto
// cai na face, então quem não chega lá passa rolando pelo vão a AI_DOUBLE_ROLA.
const AI_DOUBLE_MIN=21.5,AI_DOUBLE_ROLA=12,AI_DOUBLE_BEIRADA=9;
function aiLimiteDosSaltos(rd,i,vlim){
  for(let n=0;n<features.length;n++){
    const f=features[n];
    let alvo=AI_ENTRADA[f.type];
    if(!alvo)continue;
    const ate=((f.i0-i+SAMP)%SAMP)*dsm;        // m até o começo do obstáculo
    const passou=((i-f.i0+SAMP)%SAMP)*dsm;     // m desde o começo
    const dentro=passou<f.len;
    if(!dentro&&ate>105)continue;
    if(f.type==='double'){
      const ateABeirada=dentro?AI_DOUBLE_BEIRADA-passou:ate+AI_DOUBLE_BEIRADA;
      // 10 m/s² é o que a moto ainda acelera perto dos 80 km/h
      if(ateABeirada>0&&Math.sqrt(rd.speed*rd.speed+20*ateABeirada)<AI_DOUBLE_MIN)alvo=AI_DOUBLE_ROLA;
    }
    vlim=Math.min(vlim,dentro?alvo:Math.sqrt(alvo*alvo+2*16*ate));
  }
  return vlim;
}
// Onde a parábola do voo encontra o chão: quanto falta (s) e a inclinação do chão lá (rad).
function pousoPrevisto(rd){
  const fx=Math.sin(rd.yaw),fz=Math.cos(rd.yaw),h=1/30;
  let x=rd.pos.x,z=rd.pos.z,y=rd.pos.y,vy=rd.vy,t=0;
  while(t<4){
    vy-=GRAV*h;y+=vy*h;x+=fx*rd.speed*h;z+=fz*rd.speed*h;t+=h;
    if(y<=terrainH(x,z))break;
  }
  const g=terrainH(x,z);
  return {t:t,gp:Math.atan((terrainH(x+fx*3.2,z+fz*3.2)-g)/3.2)};
}
// No ar a CPU gira a moto até o ângulo com que ela chega ao chão bater com o do pouso.
function aiNoAr(rd){
  const pv=pousoPrevisto(rd);
  const sobra=rd.pitch-rd.perfil.giroDaBeirada*pv.t-pv.gp;   // + é nariz alto demais no pouso
  // 0,04 rad de folga: menos que isso a tecla passaria do ponto num quadro
  rd.throttle=sobra>0.04?1:0;
  rd.brake=sobra<-0.04?1:0;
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
