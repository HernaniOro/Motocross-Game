'use strict';

/* ------------------------------------------------------------------ contato */
// O que a moto encontra além do chão que ela pisa: a borda do mundo, a ladeira
// fora da pista e as outras motos. Responde true quando a moto já foi tratada e o passo termina.
function contatoComABorda(rd){
  if(Math.hypot(rd.pos.x,rd.pos.z)<=HALF-10)return false;
  if(rd.human)flash('VOLTOU PRA PISTA','#F2D024');
  respawn(rd);
  return true;
}
function contatoComALadeira(rd,onTrack,slope){
  if(!onTrack&&rd.grounded&&Math.abs(slope)>0.95&&rd.speed>16)crash(rd,'FORA DA PISTA');
}

/* -------------------------------------------------------- contato entre motos */
// Cada moto ocupa uma cápsula deitada de 2,1 m por 0,8 m: um segmento ao longo da
// moto com um raio em volta.
const MOTO_COMP=2.1,MOTO_LARG=0.8;
const MOTO_RAIO=MOTO_LARG/2,MOTO_MEIO=(MOTO_COMP-MOTO_LARG)/2;
const CONTATO={
  perdaNoToque:0.05,        // fração da velocidade que cada moto perde ao encostar de lado
  diferencaQueDerruba:25/3.6, // m/s de aproximação por trás acima dos quais quem bate cai
  semQuedaNaLargada:3,      // s depois da largada sem queda por contato
  altura:1.1,               // m de diferença de altura acima dos quais uma moto passa por cima da outra
  rearme:0.25,              // s afastadas para o próximo toque contar como toque novo
  foraDoContato:1.5         // s sem contato depois de voltar à pista (a moto volta devagar no meio dela)
};
const _toque={nx:0,nz:0,fundo:0};

// distância entre os segmentos das duas motos no plano do chão; preenche _toque com a
// direção de b para a e com quanto as cápsulas se sobrepõem. Responde false sem sobreposição.
function capsulasSeTocam(a,b){
  const ax=Math.sin(a.yaw)*MOTO_MEIO,az=Math.cos(a.yaw)*MOTO_MEIO;
  const bx=Math.sin(b.yaw)*MOTO_MEIO,bz=Math.cos(b.yaw)*MOTO_MEIO;
  // pontos mais próximos de dois segmentos (a.pos±A e b.pos±B), com s e t entre -1 e 1
  const rx=a.pos.x-b.pos.x,rz=a.pos.z-b.pos.z;
  const aa=ax*ax+az*az,bb=bx*bx+bz*bz,ab=ax*bx+az*bz;
  const ar=ax*rx+az*rz,br=bx*rx+bz*rz;
  const den=aa*bb-ab*ab;
  let s=den>1e-9?clamp((ab*br-ar*bb)/den,-1,1):0;
  let t=clamp((ab*s+br)/bb,-1,1);
  s=clamp((ab*t-ar)/aa,-1,1);
  let dx=rx+ax*s-bx*t,dz=rz+az*s-bz*t;
  let d=Math.hypot(dx,dz);
  if(d>=MOTO_RAIO*2)return false;
  if(d<1e-4){               // segmentos cruzados: separa pelos centros, ou de lado se coincidem
    dx=rx;dz=rz;d=Math.hypot(dx,dz);
    if(d<1e-4){dx=Math.cos(a.yaw);dz=-Math.sin(a.yaw);d=1;}
    _toque.fundo=MOTO_RAIO*2;
  }else _toque.fundo=MOTO_RAIO*2-d;
  _toque.nx=dx/d;_toque.nz=dz/d;
  return true;
}

// quem não encosta em ninguém: no portão, caída, recém-voltada à pista ou eliminada
function foraDoContato(rd){
  return rd.gated||rd.crashed||rd.fora||rd.semContato>0;
}

// b está à frente de a e a chega nela de traseira: mais ao longo da moto do que de lado
function bateuPorTras(a,b){
  const fx=Math.sin(a.yaw),fz=Math.cos(a.yaw);
  const ex=b.pos.x-a.pos.x,ez=b.pos.z-a.pos.z;
  const frente=ex*fx+ez*fz,lado=Math.abs(ex*fz-ez*fx);
  return frente>0&&frente>lado;
}

// Depois do passo de todas as motos: separa os pares que se tocam. Só anda quem este
// computador simula; uma moto remota fica onde a rede disse, e a daqui sai inteira do caminho.
function contatoEntreMotos(pilotos,dt){
  for(let i=0;i<pilotos.length;i++){
    const rd=pilotos[i];
    if(rd.semContato>0)rd.semContato-=dt;
    if(rd.toqueT>0)rd.toqueT-=dt;
  }
  for(let i=0;i<pilotos.length;i++){
    const a=pilotos[i];
    if(foraDoContato(a))continue;
    for(let j=i+1;j<pilotos.length;j++){
      const b=pilotos[j];
      if((a.remoto&&b.remoto)||foraDoContato(b))continue;
      if(Math.abs(a.pos.y-b.pos.y)>CONTATO.altura)continue;
      if(!capsulasSeTocam(a,b))continue;
      const nx=_toque.nx,nz=_toque.nz,fundo=_toque.fundo;
      // velocidade com que as duas se aproximam ao longo do toque
      const afx=Math.sin(a.yaw),afz=Math.cos(a.yaw),bfx=Math.sin(b.yaw),bfz=Math.cos(b.yaw);
      const aprox=(b.speed*bfx-a.speed*afx)*nx+(b.speed*bfz-a.speed*afz)*nz;
      const aAtras=bateuPorTras(a,b),bAtras=bateuPorTras(b,a);
      const parteA=a.remoto?0:(b.remoto?1:0.5),parteB=b.remoto?0:(a.remoto?1:0.5);
      a.pos.x+=nx*fundo*parteA;a.pos.z+=nz*fundo*parteA;
      b.pos.x-=nx*fundo*parteB;b.pos.z-=nz*fundo*parteB;
      const novo=!(a.toqueT>0&&b.toqueT>0);
      a.toqueT=b.toqueT=CONTATO.rearme;
      const podeCair=RACE.since>=CONTATO.semQuedaNaLargada&&!a.finished&&!b.finished&&
        aprox>CONTATO.diferencaQueDerruba;
      if(!a.remoto)reagirAoToque(a,b,aAtras,bAtras,novo,podeCair);
      if(!b.remoto)reagirAoToque(b,a,bAtras,aAtras,novo,podeCair);
    }
  }
}

// o que o toque faz com a moto rd: porTras, ela chegou na traseira da outra; levou, foi a outra que chegou na dela
function reagirAoToque(rd,outra,porTras,levou,novo,podeCair){
  if(porTras){
    if(podeCair){crash(rd,'BATEU!');return;}
    // não atravessa: fica com a velocidade de quem vai na frente, medida na direção da própria moto.
    // Sobram 2 m/s para contornar uma moto parada, que sem velocidade o guidão não vira.
    const v=outra.speed*Math.cos(outra.yaw-rd.yaw);
    if(rd.speed>v)rd.speed=Math.max(v,Math.min(rd.speed,2));
  }
  if(!novo)return;
  if(!levou||porTras)rd.speed*=1-CONTATO.perdaNoToque;
  rd.shake=Math.max(rd.shake,0.3);
  thud(5,rd);
}
