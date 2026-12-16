'use strict';

/* -------------------------------------------------------------------- pouso */
// O chão que a moto encontra ao pousar: gp é a inclinação à frente (subida positiva),
// mis é o quanto a moto está torta em relação a ele.
function chaoDoPouso(rd,fwd,gH){
  const ah=terrainH(rd.pos.x+fwd.x*3.2,rd.pos.z+fwd.z*3.2);
  const gp=Math.atan((ah-gH)/3.2);
  return {gp:gp,mis:Math.abs(rd.pitch-gp)};
}
// Pouso com técnica. Responde a mensagem da queda, ou null quando a moto segue.
//   caindo em cima da face de um salto (subida forte à frente): cai;
//   plano, caindo de mais de 3 m (o vão do double, ou passar da descida): perde 60% e cai se torta;
//   até 6° do chão: perfeito; de 6° a 20°: perde velocidade em proporção; acima, a pancada derruba.
function pousoComTecnica(rd,gp,mis,impact,gH,dist){
  const p=rd.perfil;
  // subindo a rampa com as rodas quase no chão a moto só segue; é cair em cima da face que derruba
  if(gp>p.faceDoSalto&&impact>p.pancadaNaFace)return 'BATEU NA FACE';
  const pancada=Math.abs(gp)<p.planoDoPouso&&rd.airPeak-gH>p.alturaDaPancada;
  if(pancada&&mis>p.tortoNaPancada)return 'PANCADA!';
  if(mis>p.pousoTorto&&impact>p.pancadaTorta)return 'POUSO TORTO';
  let aviso=null;
  if(pancada){
    rd.speed*=1-p.perdaNaPancada;
    aviso=['PANCADA NO PLANO','#F2D024'];
  } else if(mis<=p.pousoPerfeito){
    if(rd.airTime>0.55&&gp<p.planoDoPouso){rd.speed=Math.min(MAXSPD,rd.speed+p.ganhoPerfeito);aviso=['POUSO PERFEITO +','#7DD37B'];}
  } else if(rd.airTime>p.esperaDoGiro){   // num voo mais curto as teclas nem chegaram a girar a moto
    rd.speed*=1-clamp((mis-p.pousoPerfeito)/(p.pousoTorto-p.pousoPerfeito),0,1.4)*p.perdaTorto;
  }
  if(!aviso&&rd.airTime>0.9)aviso=[dist.toFixed(0)+' M DE VOO','#F2D024'];
  if(aviso&&rd.human)flash(aviso[0],aviso[1]);
  return null;
}
// Pouso com assistência: o de antes da técnica. Só pancada extrema derruba.
function pousoComAjuda(rd,mis,impact,dist){
  if((impact>7&&mis>0.92)||(impact>15&&mis>0.62))return 'PANCADA!';
  rd.speed*=1-clamp(mis*0.42,0,0.5);
  rd.speed-=impact*mis*0.45;
  if(rd.airTime>0.55&&mis<0.2){rd.speed=Math.min(MAXSPD,rd.speed+2.4);flash('POUSO PERFEITO +','#7DD37B');}
  else if(rd.airTime>0.9)flash(dist.toFixed(0)+' M DE VOO','#F2D024');
  return null;
}
// a moto tocou o chão. Responde true quando o passo termina aqui (queda ou repique curto).
function pouso(rd,fwd,gH,ajuda){
  const c=chaoDoPouso(rd,fwd,gH);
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
  const queda=ajuda?pousoComAjuda(rd,c.mis,impact,dist):pousoComTecnica(rd,c.gp,c.mis,impact,gH,dist);
  if(queda){crash(rd,queda);return true;}
  rd.shake=clamp(impact/14,0,0.8);
  rd.grounded=true;rd.vy=0;rd.rateMax=0;rd.pitchVel=0;rd.squash=clamp(impact*0.035,0,0.42);
  rd.smoothG=gH;rd.prevSmoothG=gH;
  return false;
}
