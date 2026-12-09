'use strict';

/* --------------------------------------------------- modo Contra o relógio */
// Um jogador sozinho, sem CPUs, voltas sem limite até Esc. A melhor volta feita neste
// modo em cada pista vira o fantasma, e o painel mostra a diferença para ele ao vivo.
const RELOGIO={grav:null,fant:null,moto:null,recorde:null,pos:new THREE.Vector3()};

function relogioCarregar(){
  const f=fantasmaDaPista(seed);
  RELOGIO.fant=f?abrirFantasma(f):null;
  RELOGIO.recorde=recordeDaPista(seed);
}
function relogioFantasmaAtivo(){
  return !!RELOGIO.fant&&!!S&&S.crossings>=1&&S.lapT<=RELOGIO.fant.t;
}
function relogioDiferenca(){
  if(!RELOGIO.fant||!S||S.crossings<1||S.lapNula)return null;
  return S.lapT-tempoDoFantasmaEm(RELOGIO.fant,S.progress);
}

registrarModo({
  id:'relogio',nome:'Contra o relógio',soLocal:true,
  pilotos(){return {humanos:1,cpus:0};},
  preparar(){
    if(!RELOGIO.moto)RELOGIO.moto=construirMotoFantasma();
    RELOGIO.moto.root.visible=false;
    RELOGIO.grav=gravacaoNova();
    relogioCarregar();
  },
  voltaCompleta(rd,tempo,nula){
    if(rd!==S)return false;
    const g=RELOGIO.grav;
    RELOGIO.grav=gravacaoNova();
    const atual=fantasmaDaPista(seed);
    if(!nula&&g.am.length>1&&(!atual||tempo<atual.t))guardarFantasma(seed,fecharGravacao(g,rd,tempo));
    relogioCarregar();
    return false;
  },
  corridaAcabou(){return false;},
  painel(){
    if(!S)return;
    if(S.crossings<1)RELOGIO.grav=gravacaoNova();
    else gravarQuadro(RELOGIO.grav,S);

    const m=RELOGIO.moto;
    if(m){
      m.root.visible=relogioFantasmaAtivo();
      if(m.root.visible){
        const d=poseDoFantasma(RELOGIO.fant,S.lapT,m.root.position,m.root.quaternion);
        m.wheelF.rotation.x=m.wheelR.rotation.x=d/m.wheelRad;
      }
    }

    $lap.textContent=String(Math.max(1,S.crossings));
    const dif=relogioDiferenca(),$d=el('fantDelta');
    $d.textContent=dif===null?'--':(dif<0?'−':'+')+Math.abs(dif).toFixed(2);
    $d.className=dif===null?'':(dif<0?'frente':'atras');
    const rec=RELOGIO.recorde===null?S.best:RELOGIO.recorde;
    el('recTime').textContent=fmt(rec);
  },
  mapa(g,s){
    if(!relogioFantasmaAtivo())return;
    poseDoFantasma(RELOGIO.fant,S.lapT,RELOGIO.pos,null);
    g.fillStyle='#'+COR_FANTASMA.toString(16);
    g.beginPath();g.arc(132+RELOGIO.pos.x*s,132+RELOGIO.pos.z*s,5,0,TAU);g.fill();
    g.strokeStyle='rgba(8,6,5,.8)';g.lineWidth=1;g.stroke();
  },
  sair(){
    if(!RELOGIO.moto)return;
    scene.remove(RELOGIO.moto.root);disposeGroup(RELOGIO.moto.root);
    RELOGIO.moto=null;RELOGIO.fant=null;
  },
  resultado(){return '';}
});

// ---- Pista do dia: a data local é o código, então é a mesma pista para todos naquele dia ----
function codigoDoDia(){
  const d=new Date();
  return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();
}
function textoDaPistaDoDia(){
  const c=codigoDoDia(),t=recordeDaPista(c);
  return t===null?null:'Pista do dia '+c+': '+fmt(t);
}
function copiarTexto(txt){
  const antiga=()=>{
    const a=document.createElement('textarea');
    a.value=txt;a.style.position='fixed';a.style.opacity='0';
    document.body.appendChild(a);a.select();
    let ok=false;
    try{ok=document.execCommand('copy');}catch(e){}
    a.remove();
    return ok;
  };
  // navigator.clipboard só existe em contexto seguro, o que nem todo navegador dá a file://
  if(navigator.clipboard&&navigator.clipboard.writeText)
    return navigator.clipboard.writeText(txt).then(()=>true,antiga);
  return Promise.resolve(antiga());
}
