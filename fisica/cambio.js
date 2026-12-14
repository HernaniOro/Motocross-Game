'use strict';

/* ------------------------------------------------------------------- câmbio */
// 5 marchas que trocam sozinhas pelo giro. O giro (rd.rpm, de 0 a 1, com 1 no
// corte) e a marcha (rd.gear, de 1 a 5) são o que o motor, o som e o painel leem.

// força do motor em cada giro: interpola os pontos de perfil.curvaDePotencia,
// espaçados por igual de 0 a 1
function curvaDePotencia(p,giro){
  const c=p.curvaDePotencia,x=clamp(giro,0,1)*(c.length-1),i=Math.min(Math.floor(x),c.length-2);
  return lerp(c[i],c[i+1],x-i);
}
// giro que a roda traseira impõe ao motor na marcha engatada
function giroDaRoda(rd){
  return Math.abs(rd.speed)/rd.perfil.marchas[rd.gear-1];
}
// marcha em que a moto estaria andando a esta velocidade, sem passar pela troca:
// para quem entra na pista já em movimento e para as motos de outros jogadores online
function marchaPelaVelocidade(p,v){
  let g=1;
  while(g<p.marchas.length&&Math.abs(v)>p.marchas[g-1]*p.giroDeSubir)g++;
  return g;
}

function cambio(rd,dt){
  const p=rd.perfil,m=p.marchas;
  if(rd.gated){                       // no portão o giro é o do acelerador (rd.revs)
    rd.gear=1;rd.troca=0;rd.corte=0;
    rd.rpm=Math.max(p.giroLento,rd.revs);
    return;
  }
  rd.troca=Math.max(0,rd.troca-dt);
  rd.corte=Math.max(0,rd.corte-dt);
  let alvo=p.giroLento,tempo=p.tempoDoGiro;
  if(rd.crashed){rd.troca=0;}
  else if(rd.grounded){
    // giro da roda acima do corte não existe: a moto entrou na pista já nesta velocidade
    // (volta à pista, largada lançada), então engata direto a marcha dela
    if(giroDaRoda(rd)>1)rd.gear=marchaPelaVelocidade(p,rd.speed);
    else if(rd.gear<m.length&&giroDaRoda(rd)>p.giroDeSubir){rd.gear++;rd.troca=p.tempoDeTroca;}
    while(rd.gear>1&&Math.abs(rd.speed)<m[rd.gear-2]*p.giroDeDescer)rd.gear--;
    // em 1ª a embreagem patina: o gás segura o giro acima do que a roda daria
    alvo=Math.max(p.giroLento,giroDaRoda(rd),rd.gear===1?rd.throttle*p.giroDeEmbreagem:0);
  } else {
    // no ar a roda gira solta: com gás o motor sobe até o corte, sem gás cai para o giro da roda
    if(rd.throttle>0.5&&rd.corte<=0){alvo=1.06;tempo=p.tempoDoGiroNoAr;}
    else alvo=Math.max(p.giroLento,Math.min(giroDaRoda(rd),p.giroDeSubir));
  }
  rd.rpm+=(alvo-rd.rpm)*(1-Math.exp(-dt/tempo));
  if(rd.rpm>=1){rd.rpm=1;rd.corte=p.tempoDeCorte;}   // corte de giro: a ignição falha por um instante
}
// aceleração que o motor entrega agora: nada durante a troca e no corte de giro
function forcaDoMotor(rd){
  const p=rd.perfil,giro=giroDaRoda(rd);
  if(rd.troca>0||giro>=1)return 0;
  const patina=rd.gear===1?p.giroDeEmbreagem:0;
  return rd.throttle*p.forcaDasMarchas[rd.gear-1]*curvaDePotencia(p,Math.max(giro,patina));
}
