'use strict';

/* ------------------------------------------------------------------ rede */
// Multiplayer ponto a ponto (WebRTC via PeerJS). Não existe servidor: o anfitrião
// abre uma sala, os outros entram pelo código. Cada um simula a própria moto e
// transmite o estado; o anfitrião também transmite o estado das CPUs.
const NET={peer:null,conns:[],host:false,sala:'',ligado:false,meuIdx:0,t:0};
const ENVIO=1/18;                         // 18 atualizações por segundo

function netLog(txt,cor){
  const e=el('netStatus');
  if(e){e.textContent=txt;e.style.color=cor||'rgba(244,240,230,.6)';}
}
function codigoSala(){
  const L='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c='';for(let i=0;i<5;i++)c+=L[Math.floor(Math.random()*L.length)];
  return c;
}
function netDisponivel(){return typeof Peer!=='undefined';}

function criarSala(){
  if(!netDisponivel()){netLog('Biblioteca de rede não carregou','#D23B22');return;}
  netFechar();
  NET.host=true;NET.ligado=true;NET.meuIdx=0;
  NET.sala=codigoSala();
  netLog('Abrindo sala…');
  try{
    NET.peer=new Peer('dirtline-'+NET.sala,{debug:0});
  }catch(e){netLog('Falha ao abrir sala','#D23B22');return;}
  NET.peer.on('open',()=>{netLog('Sala '+NET.sala+' — passe esse código. Aguardando…','#F2D024');refreshMenu();});
  NET.peer.on('error',e=>{netLog('Erro de rede: '+(e&&e.type||'?'),'#D23B22');});
  NET.peer.on('connection',c=>{
    if(NET.conns.length>=3){c.close();return;}
    NET.conns.push(c);
    c.on('open',()=>{
      const idx=NET.conns.indexOf(c)+1;
      c.enviarIdx=idx;
      c.send({t:'ini',idx:idx,seed:seed,laps:RACE.laps,nAI:RACE.nAI,
              nHum:NET.conns.length+1,clima:climaAtual});
      netLog('Sala '+NET.sala+' — '+(NET.conns.length+1)+' pilotos conectados','#7DD37B');
      // reavisa todos do total de humanos
      NET.conns.forEach((o,i)=>{if(o.open)o.send({t:'lobby',nHum:NET.conns.length+1,idx:i+1});});
      netModo();refreshMenu();
    });
    c.on('data',d=>netRecebe(d,c));
    c.on('close',()=>{NET.conns=NET.conns.filter(x=>x!==c);
      netLog('Um piloto saiu ('+(NET.conns.length+1)+' na sala)','#F2D024');refreshMenu();});
  });
}

function entrarSala(cod){
  if(!netDisponivel()){netLog('Biblioteca de rede não carregou','#D23B22');return;}
  cod=(cod||'').trim().toUpperCase();
  if(cod.length<4){netLog('Digite o código da sala','#D23B22');return;}
  netFechar();
  NET.host=false;NET.ligado=true;NET.sala=cod;
  netLog('Conectando…');
  try{ NET.peer=new Peer({debug:0}); }catch(e){netLog('Falha de rede','#D23B22');return;}
  NET.peer.on('error',e=>{netLog('Não achou a sala '+cod,'#D23B22');});
  NET.peer.on('open',()=>{
    const c=NET.peer.connect('dirtline-'+cod,{reliable:false});
    NET.conns=[c];
    c.on('open',()=>netLog('Conectado. Aguardando o anfitrião largar…','#7DD37B'));
    c.on('data',d=>netRecebe(d,c));
    c.on('close',()=>{netLog('Conexão encerrada','#D23B22');NET.ligado=false;});
  });
}

function netFechar(){
  try{NET.conns.forEach(c=>c.close&&c.close());}catch(e){}
  try{if(NET.peer)NET.peer.destroy();}catch(e){}
  NET.conns=[];NET.peer=null;
}
function netEnviar(msg){
  NET.conns.forEach(c=>{try{if(c.open)c.send(msg);}catch(e){}});
}

// O modo de jogo vai numa mensagem própria, fora de 'ini' e 'go': uma versão do jogo que
// não a conhece ignora e corre a corrida comum.
function netModo(){
  if(NET.ligado&&NET.host)netEnviar({t:'modo',id:modo.id});
}

function netRecebe(d,c){
  if(!d||!d.t)return;
  if(d.t==='ini'){                                  // convidado recebe a configuração
    NET.meuIdx=d.idx;RACE.laps=d.laps;RACE.nAI=d.nAI;RACE.nHuman=d.nHum;
    if(climaAtual!==d.clima)applyClima(d.clima);
    if(seed!==d.seed){seed=d.seed;buildWorld();}
    netLog('Na sala '+NET.sala+' como piloto '+(d.idx+1)+'. Aguardando largada…','#7DD37B');
    return;
  }
  if(d.t==='lobby'){NET.meuIdx=d.idx;RACE.nHuman=d.nHum;return;}
  if(d.t==='go'){                                   // anfitrião mandou largar
    RACE.laps=d.laps;RACE.nAI=d.nAI;RACE.nHuman=d.nHum;
    iniciarCorrida(true);
    return;
  }
  if(d.t==='modo'){                                 // convidado segue o modo do anfitrião
    if(NET.host||d.id===modo.id)return;
    const m=MODOS.find(x=>x.id===d.id);
    if(!m||m.soLocal)return;
    escolherModo(d.id);refreshMenu();
    // a rede não garante a ordem: se o 'go' chegou antes, a largada recomeça no modo certo
    if(running&&RACE.state==='countdown')iniciarCorrida(true);
    return;
  }
  if(d.t==='s'){                                    // estado de um piloto
    aplicaEstado(d.i,d);
    if(d.ai)d.ai.forEach(a=>aplicaEstado(a[0],{p:[a[1],a[2],a[3]],y:a[4],pi:a[5],ro:a[6],
      v:a[7],c:a[8],pr:a[9],g:1}));
    if(NET.host){                                   // anfitrião repassa aos demais
      NET.conns.forEach(o=>{try{if(o!==c&&o.open)o.send(d);}catch(e){}});
    }
    return;
  }
  if(modo.rede)modo.rede(d,c);
}

function aplicaEstado(i,d){
  const rd=riders[i];
  if(!rd||!rd.remoto)return;
  rd.net=rd.net||{pos:new THREE.Vector3()};
  rd.net.pos.set(d.p[0],d.p[1],d.p[2]);
  rd.net.yaw=d.y;rd.net.pitch=d.pi;rd.net.roll=d.ro;
  rd.net.speed=d.v;rd.net.crossings=d.c;rd.net.progress=d.pr;rd.net.grounded=!!d.g;
}

function netTick(dt){
  if(!NET.ligado||!S)return;
  NET.t+=dt;
  if(NET.t<ENVIO)return;
  NET.t=0;
  const msg={t:'s',i:S.idx,p:[+S.pos.x.toFixed(2),+S.pos.y.toFixed(2),+S.pos.z.toFixed(2)],
    y:+S.yaw.toFixed(3),pi:+S.pitch.toFixed(3),ro:+S.roll.toFixed(3),
    v:+S.speed.toFixed(2),c:S.crossings,pr:+S.progress.toFixed(4),g:S.grounded?1:0};
  if(NET.host){
    msg.ai=riders.filter(r=>!r.human).map(r=>[r.idx,+r.pos.x.toFixed(2),+r.pos.y.toFixed(2),
      +r.pos.z.toFixed(2),+r.yaw.toFixed(3),+r.pitch.toFixed(3),+r.roll.toFixed(3),
      +r.speed.toFixed(2),r.crossings,+r.progress.toFixed(4)]);
  }
  netEnviar(msg);
}

function interpolaRemoto(rd,dt){
  const n=rd.net;if(!n)return;
  const k=1-Math.exp(-dt/0.085);
  rd.pos.lerp(n.pos,k);
  let dy=n.yaw-rd.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));
  rd.yaw+=dy*k;
  rd.pitch=lerp(rd.pitch,n.pitch,k);
  rd.roll=lerp(rd.roll,n.roll,k);
  rd.speed=lerp(rd.speed,n.speed,k);
  rd.grounded=n.grounded;
  rd.crossings=n.crossings;rd.progress=n.progress;
  rd.raceProgress=rd.crossings+rd.progress;
  rd.wheelSpin+=rd.speed/rd.mesh.wheelRad*dt;
  // marcha e giro não viajam na mensagem: saem da velocidade recebida
  rd.gear=marchaPelaVelocidade(rd.perfil,rd.speed);
  rd.rpm=clamp(giroDaRoda(rd),rd.perfil.giroLento,1);
  rd.gated=false;
}

