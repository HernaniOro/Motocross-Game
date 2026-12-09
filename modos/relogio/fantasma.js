'use strict';

/* ---------------------------------------------------------------- fantasma */
// A volta gravada: posição e rotação da moto FANT_HZ vezes por segundo, mais a
// amostra do instante em que cruzou a linha. Cada amostra vira FANT_LETRAS letras,
// então uma volta de 40 s ocupa 12 KB e o teto de FANT_MAX amostras, 15 KB.
const FANT_HZ=20;
const FANT_MAX=1000;
const FANT_PISTAS=40;                     // fantasmas guardados: os das pistas mais recentes
const FANT_LETRAS=15;
const FANT_XZ=400,FANT_Y0=-60,FANT_YN=240; // metros cobertos: x e z em ±400, y de -60 a 180
const B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function fantLetras(v,n){                 // inteiro -> n letras de 6 bits
  let s='';
  for(let i=n-1;i>=0;i--)s+=B64[(v>>(6*i))&63];
  return s;
}
function fantNumero(txt,i,n){
  let v=0;
  for(let k=0;k<n;k++)v=(v<<6)|B64.indexOf(txt[i+k]);
  return v;
}
function fantAngulo(a){return fantLetras(Math.round(((a%TAU)+TAU)%TAU/TAU*4096)&4095,2);}
function fantAmostra(x,y,z,rot){
  const q=(v,min,tam,n)=>Math.round(clamp((v-min)/tam,0,1)*n);
  return fantLetras(q(x,-FANT_XZ,FANT_XZ*2,262143),3)+fantLetras(q(y,FANT_Y0,FANT_YN,262143),3)+
         fantLetras(q(z,-FANT_XZ,FANT_XZ*2,262143),3)+
         fantAngulo(rot.x)+fantAngulo(rot.y)+fantAngulo(rot.z);
}

function fantasmaValido(f){
  return !!f&&typeof f.t==='number'&&isFinite(f.t)&&f.t>0&&(f.p===1||f.p===2||f.p===4||f.p===8)&&
    typeof f.d==='string'&&f.d.length>=FANT_LETRAS*2&&f.d.length%FANT_LETRAS===0&&
    f.d.length<=FANT_LETRAS*(FANT_MAX+1)&&/^[A-Za-z0-9_-]+$/.test(f.d);
}

// Sem armazenamento (janela anônima) o fantasma vale até a aba fechar.
const fantasmasDaSessao={};
function fantasmaDaPista(codigo){
  if(fantasmasDaSessao[codigo])return fantasmasDaSessao[codigo];
  const fs=lerSalvo().fantasmas;
  const f=fs&&typeof fs==='object'?fs[codigo]:null;
  return fantasmaValido(f)?f:null;
}
function guardarFantasma(codigo,f){
  fantasmasDaSessao[codigo]=f;
  if(salvoMaisNovo())return false;
  const s=lerSalvo();
  if(!s.fantasmas||typeof s.fantasmas!=='object')s.fantasmas={};
  const fs=s.fantasmas;
  const ordem=k=>(fs[k]&&fs[k].n)||0;
  let n=0;
  Object.keys(fs).forEach(k=>{n=Math.max(n,ordem(k));});
  fs[codigo]={t:f.t,p:f.p,d:f.d,n:n+1};
  const antigos=()=>Object.keys(fs).sort((a,b)=>ordem(a)-ordem(b));
  antigos().slice(0,-FANT_PISTAS).forEach(k=>{delete fs[k];});
  // armazenamento cheio: abre espaço tirando o fantasma mais antigo, um por vez
  while(!gravarSalvo(s)){
    const k=antigos()[0];
    if(k===String(codigo))return false;
    delete fs[k];
  }
  return true;
}

// ---- gravação da volta em curso ----
function gravacaoNova(){return {passo:1,am:[],tAnt:-1,posAnt:new THREE.Vector3()};}
function gravarQuadro(g,rd){
  const dt=g.passo/FANT_HZ;
  while(rd.lapT>=g.am.length*dt){
    const ts=g.am.length*dt;
    // a amostra cai entre dois quadros: a posição é a do instante exato, não a do quadro
    const a=(g.tAnt>=0&&g.tAnt<ts&&rd.lapT>g.tAnt)?(ts-g.tAnt)/(rd.lapT-g.tAnt):1;
    g.am.push(fantAmostra(lerp(g.posAnt.x,rd.pos.x,a),lerp(g.posAnt.y,rd.pos.y,a),
      lerp(g.posAnt.z,rd.pos.z,a),rd.mesh.root.rotation));
    if(g.am.length>=FANT_MAX){            // volta longa demais: metade das amostras, no dobro do passo
      if(g.passo>=8)break;
      g.am=g.am.filter((_,i)=>i%2===0);g.passo*=2;
    }
  }
  g.tAnt=rd.lapT;g.posAnt.copy(rd.pos);
}
function fecharGravacao(g,rd,tempo){
  return {t:tempo,p:g.passo,
    d:g.am.concat(fantAmostra(rd.pos.x,rd.pos.y,rd.pos.z,rd.mesh.root.rotation)).join('')};
}

// ---- leitura: do texto guardado para o que o quadro precisa ----
function abrirFantasma(f){
  const n=f.d.length/FANT_LETRAS,dt=f.p/FANT_HZ;
  const o={t:f.t,n:n,tm:new Float32Array(n),pos:[],rot:[],prog:new Float32Array(n),dist:new Float32Array(n)};
  const e=new THREE.Euler();
  for(let i=0;i<n;i++){
    const b=i*FANT_LETRAS;
    const num=(k,c)=>fantNumero(f.d,b+k,c);
    const p=new THREE.Vector3(num(0,3)/262143*FANT_XZ*2-FANT_XZ,num(3,3)/262143*FANT_YN+FANT_Y0,
      num(6,3)/262143*FANT_XZ*2-FANT_XZ);
    e.set(num(9,2)/4096*TAU,num(11,2)/4096*TAU,num(13,2)/4096*TAU);
    o.pos.push(p);o.rot.push(new THREE.Quaternion().setFromEuler(e));
    o.tm[i]=i<n-1?Math.min(i*dt,f.t):f.t;  // a última amostra é a da linha de chegada
    o.dist[i]=i?o.dist[i-1]+p.distanceTo(o.pos[i-1]):0;
    // progresso na volta, de 0 a 1, que nunca anda para trás: é nele que a diferença é medida
    const ns=nearestSample(p.x,p.z,3);
    let pr=ns?ns.i/SAMP:(i?o.prog[i-1]:0);
    const ant=i?o.prog[i-1]:0;
    if(pr<ant-0.5)pr+=1;
    if(pr>ant+0.5)pr-=1;
    o.prog[i]=Math.max(ant,pr);
  }
  return o;
}
// índice i tal que v[i] <= x < v[i+1], para v crescente
function fantBusca(v,n,x){
  let a=0,b=n-1;
  while(b-a>1){const m=(a+b)>>1;if(v[m]<=x)a=m;else b=m;}
  return a;
}
// em que instante da volta gravada o fantasma estava neste ponto da pista
function tempoDoFantasmaEm(o,prog){
  if(prog<=o.prog[0])return 0;
  if(prog>=o.prog[o.n-1])return o.t;
  const i=fantBusca(o.prog,o.n,prog);
  const d=o.prog[i+1]-o.prog[i];
  return lerp(o.tm[i],o.tm[i+1],d>0?(prog-o.prog[i])/d:0);
}
function poseDoFantasma(o,t,pos,quat){
  const i=fantBusca(o.tm,o.n,clamp(t,0,o.t));
  const d=o.tm[i+1]-o.tm[i];
  const a=d>0?clamp((t-o.tm[i])/d,0,1):0;
  pos.lerpVectors(o.pos[i],o.pos[i+1],a);
  if(quat)quat.copy(o.rot[i]).slerp(o.rot[i+1],a);
  return lerp(o.dist[i],o.dist[i+1],a);
}

// ---- a moto translúcida ----
const COR_FANTASMA=0x9BD8FF;
function construirMotoFantasma(){
  const m=buildBike(COR_FANTASMA,COR_FANTASMA,'');
  scene.remove(m.shadow);disposeGroup(m.shadow);
  m.root.traverse(o=>{
    o.castShadow=false;
    if(!o.material)return;
    (Array.isArray(o.material)?o.material:[o.material]).forEach(mat=>{
      mat.transparent=true;mat.opacity=0.42;mat.depthWrite=false;
    });
  });
  m.root.visible=false;
  return m;
}
