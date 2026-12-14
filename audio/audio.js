'use strict';

/* ------------------------------------------------------------------- áudio */
// Amostras gravadas (CC0, veja CREDITOS.md) em AMOSTRAS, decodificadas uma vez.
// Cada moto toca os 6 loops de motor ao mesmo tempo; só os dois vizinhos do giro atual ficam audíveis.
let AC=null,AUD=null,muted=false;
const F0=[43,60,65,70,73,76];        // fundamental (Hz) medida em cada loop de motor, do mais grave ao mais agudo
// frequência do modelo de giro (72–321 Hz, em escala log) mapeada na faixa dos loops (do mais grave até o mais agudo
// esticado 1,4x): os seis loops se revezam ao longo das marchas e só o último passa da sua fundamental
const FM_MIN=72,FM_MAX=321,F_MIN=F0[0],F_MAX=F0[5]*1.4;
const DIST_MAX=130;                  // além disso a moto da CPU fica muda e nem atualiza o som
const PAN_REF=6,PAN_ROLL=1.5;

// gerador próprio: usar Math.random aqui desviaria a sequência da corrida (pista, largada e CPUs dependem dela)
let _aSeed=0x2F6E2B1;
function aRand(){_aSeed=(_aSeed*1664525+1013904223)>>>0;return _aSeed/4294967296;}

function b64Buffer(s){
  const b=atob(s),u=new Uint8Array(b.length);
  for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);
  return u.buffer;
}
function decodificar(s){
  return new Promise((ok,erro)=>{
    const p=AC.decodeAudioData(b64Buffer(s),ok,erro);
    if(p&&p.catch)p.catch(erro);
  });
}
function initAudio(){
  if(AC)return;
  try{
    AC=new (window.AudioContext||window.webkitAudioContext)();
    const bus=AC.createGain();bus.gain.value=0;bus.connect(AC.destination);
    AUD={bus:bus,pronto:false,buf:null,humano:null,vento:null,publico:null,cpu:new Map()};
    Promise.all([Promise.all(AMOSTRAS.motor.map(decodificar)),
      decodificar(AMOSTRAS.vento),decodificar(AMOSTRAS.publico),decodificar(AMOSTRAS.pouso),decodificar(AMOSTRAS.torrao)])
      .then(r=>{
        AUD.buf={motor:r[0],vento:r[1],publico:r[2],pouso:r[3],torrao:r[4]};
        AUD.humano=criarMotor(bus);
        AUD.vento=criarLoop(AUD.buf.vento,bus);
        AUD.publico=criarLoop(AUD.buf.publico,bus);
        AUD.pronto=true;
      })
      .catch(()=>{AUD.pronto=false;});   // sem amostras o jogo segue mudo
  }catch(e){AC=null;AUD=null;}
}

function criarLoop(buf,saida){
  const src=AC.createBufferSource();src.buffer=buf;src.loop=true;
  const g=AC.createGain();g.gain.value=0;
  src.connect(g);g.connect(saida);src.start();
  return {src:src,gain:g};
}
function criarMotor(saida){
  const out=AC.createGain();out.gain.value=0;out.connect(saida);
  return {out:out,camadas:AUD.buf.motor.map(b=>criarLoop(b,out)),panner:null};
}
function posicionar(p,x,y,z){
  if(p.positionX){p.positionX.value=x;p.positionY.value=y;p.positionZ.value=z;}
  else p.setPosition(x,y,z);
}
function criarPanner(saida){
  const p=AC.createPanner();
  p.panningModel='equalpower';p.distanceModel='inverse';
  p.refDistance=PAN_REF;p.maxDistance=DIST_MAX*2;p.rolloffFactor=PAN_ROLL;
  p.connect(saida);
  return p;
}
function criarMotorCPU(){
  const p=criarPanner(AUD.bus);
  const m=criarMotor(p);m.panner=p;
  return m;
}
function descartarMotor(m){
  m.camadas.forEach(c=>{try{c.src.stop();}catch(e){}c.src.disconnect();});
  m.out.disconnect();
  if(m.panner)m.panner.disconnect();
}

const _lDir=new THREE.Vector3();
function ouvinte(){
  const c=cams[0];if(!c)return null;
  const L=AC.listener;
  _lDir.set(0,0,-1).applyQuaternion(c.quaternion);
  if(L.positionX){
    L.positionX.value=c.position.x;L.positionY.value=c.position.y;L.positionZ.value=c.position.z;
    L.forwardX.value=_lDir.x;L.forwardY.value=_lDir.y;L.forwardZ.value=_lDir.z;
    L.upX.value=0;L.upY.value=1;L.upZ.value=0;
  } else {
    L.setPosition(c.position.x,c.position.y,c.position.z);
    L.setOrientation(_lDir.x,_lDir.y,_lDir.z,0,1,0);
  }
  return c.position;
}

// tom do motor pelo giro e pela marcha da física (rd.rpm e rd.gear, de fisica/cambio.js):
// sobe dentro de cada marcha, cai na troca e cada marcha soa um pouco acima da anterior
function giroMoto(rd){
  const lento=rd.perfil.giroLento,rpm=clamp((rd.rpm-lento)/(1-lento),0,1);   // 0 na marcha lenta: só o loop mais grave
  const fm=FM_MIN+rpm*205+(rd.gear-1)*11;
  return {rpm:rpm,f:F_MIN*Math.pow(F_MAX/F_MIN,clamp((fm-FM_MIN)/(FM_MAX-FM_MIN),0,1))};
}
function ajustarMotor(m,F,vol){
  const t=AC.currentTime;
  let lo=0;while(lo<5&&F>=F0[lo+1])lo++;
  const hi=Math.min(lo+1,5);
  const frac=hi>lo?clamp((F-F0[lo])/(F0[hi]-F0[lo]),0,1):0;
  for(let k=0;k<m.camadas.length;k++){
    const c=m.camadas[k];
    const g=k===lo&&k===hi?1:k===lo?Math.cos(frac*Math.PI/2):k===hi?Math.sin(frac*Math.PI/2):0;
    c.gain.gain.setTargetAtTime(g,t,0.05);
    c.src.playbackRate.setTargetAtTime(F/F0[k],t,0.05);
  }
  m.out.gain.setTargetAtTime(vol,t,0.08);
}
function volumeMotor(rd,rpm){
  return 0.5*(0.35+0.4*(rd.throttle>0.5?1:0.35)+0.25*rpm)*(rd.crashed?0.2:1);
}

function silenciar(){
  if(AUD)AUD.bus.gain.setTargetAtTime(0,AC.currentTime,0.05);
}
function engineSound(dt){
  if(!AUD||!AUD.pronto||!humans.length)return;
  const H=humans[0];
  const t=AC.currentTime;
  AUD.bus.gain.setTargetAtTime(muted?0:0.7,t,0.08);   // 0,7: motores, vento e público somados chegavam a 0,99 de pico, no limite do estalo
  const ouv=ouvinte();
  const h=giroMoto(H);
  ajustarMotor(AUD.humano,h.f,H.fora?0:volumeMotor(H,h.rpm));

  const v=clamp(H.speed/MAXSPD,0,1);
  AUD.vento.gain.gain.setTargetAtTime(0.42*Math.pow(v,1.6)*(H.grounded?1:1.25),t,0.12);
  AUD.vento.src.playbackRate.setTargetAtTime(0.8+0.45*v,t,0.12);
  // torcida fica na reta de largada: ouve-se alto perto dela e quase nada do outro lado da pista
  const dl=Math.hypot(H.pos.x-P[0].x,H.pos.z-P[0].z);
  AUD.publico.gain.gain.setTargetAtTime(0.04+0.5*Math.pow(clamp(1-dl/170,0,1),1.5),t,0.2);

  for(const k of AUD.cpu.keys())if(!riders.includes(k)){descartarMotor(AUD.cpu.get(k));AUD.cpu.delete(k);}
  for(const rd of riders){
    if(rd===H)continue;
    let m=AUD.cpu.get(rd);
    if(!m){m=criarMotorCPU();AUD.cpu.set(rd,m);}
    const d=ouv?Math.hypot(rd.pos.x-ouv.x,rd.pos.y-ouv.y,rd.pos.z-ouv.z):0;
    if(d>DIST_MAX||rd.fora){m.out.gain.setTargetAtTime(0,t,0.08);continue;}
    posicionar(m.panner,rd.pos.x,rd.pos.y,rd.pos.z);
    const g=giroMoto(rd);
    ajustarMotor(m,g.f,volumeMotor(rd,g.rpm)*0.8);
  }
}

// um tiro: sem rd toca para o jogador; com rd (moto de outro) sai da posição dela e some ao longe
function tocar(buf,vol,taxa,rd){
  if(!AUD||!AUD.pronto||muted||!running)return;
  let saida=AUD.bus,p=null;
  if(rd){
    const c=cams[0];
    if(c&&Math.hypot(rd.pos.x-c.position.x,rd.pos.z-c.position.z)>DIST_MAX*0.7)return;
    p=criarPanner(AUD.bus);posicionar(p,rd.pos.x,rd.pos.y,rd.pos.z);saida=p;
  }
  const src=AC.createBufferSource();src.buffer=buf;src.playbackRate.value=taxa;
  const g=AC.createGain();g.gain.value=vol;
  src.connect(g);g.connect(saida);
  src.onended=()=>{g.disconnect();if(p)p.disconnect();};
  src.start();
}
// impacto v em m/s de queda: grave e forte nos grandes, mais agudo nos pequenos
function thud(v,rd){
  if(!AUD||!AUD.pronto)return;
  const f=clamp(v/16,0,1),meu=rd===humans[0];
  tocar(AUD.buf.pouso,(0.15+0.85*f)*(meu?1:0.6),1.15-0.35*f+aRand()*0.1,meu?null:rd);
}
// terra jogada pela roda; no máximo um torrão a cada 0,35 s por moto e só com força, para não virar chiado
function torroes(rd,forca){
  if(!AUD||!AUD.pronto)return;
  const agora=performance.now(),meu=rd===humans[0];
  if(forca<0.25||agora-(rd.torraoT||-1e9)<350)return;
  rd.torraoT=agora;
  tocar(AUD.buf.torrao,clamp(forca,0.1,1)*(meu?0.55:0.4),0.85+aRand()*0.35,meu?null:rd);
}
