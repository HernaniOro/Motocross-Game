'use strict';

/* ----------------------------------------------------------------- pilotos */
const _fwd=new THREE.Vector3();
let riders=[],humans=[],S=null;            // S = jogador 1, a moto deste computador (no convidado online não é a riders[0])
let running=false,quality=1;

const STYLES=[
  {bike:0xC81E14,jersey:0xF2EFE7,num:'27'},
  {bike:0x1F5FD0,jersey:0xF2D024,num:'11'},
  {bike:0x2E9E4F,jersey:0x14100E,num:'44'},
  {bike:0xE07A18,jersey:0x1B2436,num:'8'},
  {bike:0x8B3FC4,jersey:0xF2EFE7,num:'5'},
  {bike:0x18B0B8,jersey:0x14100E,num:'62'},
  {bike:0xDADADA,jersey:0xC81E14,num:'3'}
];
const RACE={laps:3,nHuman:1,nAI:3,state:'idle',t:0,endT:0,since:0,novoRecorde:false};

function makeRider(idx,human,skill){
  const st=STYLES[idx%STYLES.length];
  return {
    idx:idx,human:human,skill:skill,num:st.num,color:st.bike,
    name:human?('P'+(idx+1)):('CPU '+st.num),
    mesh:buildBike(st.bike,st.jersey,st.num),
    pos:new THREE.Vector3(),vy:0,speed:0,yaw:0,pitch:0,roll:0,
    grounded:true,smoothG:0,prevSmoothG:0,rateMax:0,pitchVel:0,squash:0,
    throttle:0,brake:0,steer:0,steerIn:0,lean:0,perfil:PERFIS.mx,
    crashed:false,crashT:0,crashSpin:new THREE.Vector3(),semContato:0,toqueT:0,
    airTime:0,airStart:new THREE.Vector3(),airDist:0,bestAir:0,
    progress:0,prevProgress:0,raceProgress:0,crossings:0,
    lapT:0,best:null,raceT:0,finished:false,finishT:0,place:0,
    camMode:0,shake:0,wheelSpin:0,lastIdx:0,aiLine:0,aiDesvio:0,aiTimer:0,
    gated:true,reaction:0,revs:0,
    cam:{pos:new THREE.Vector3(),y:0,lift:0,ready:false,fpY:0,fpP:0,fpR:0,fpOn:false}
  };
}

function clearRiders(){
  riders.forEach(r=>{
    scene.remove(r.mesh.root);scene.remove(r.mesh.shadow);
    disposeGroup(r.mesh.root);disposeGroup(r.mesh.shadow);
  });
  riders=[];humans=[];S=null;
}

function setupRace(){
  clearRiders();
  const grade=pilotosDoModo();
  const total=Math.min(grade.humanos+grade.cpus,7);
  for(let i=0;i<total;i++){
    const human=i<grade.humanos;
    const r=makeRider(i,human,human?1:(0.80+((i*37)%5)*0.045));
    // online: só simulo a minha moto; as CPUs quem simula é o anfitrião
    r.remoto=NET.ligado&&(human?(i!==NET.meuIdx):!NET.host);
    r.local=human&&(!NET.ligado||i===NET.meuIdx);
    if(NET.ligado&&human&&i!==NET.meuIdx)r.name='P'+(i+1);
    riders.push(r);
  }
  humans=riders.filter(r=>r.local);
  if(!humans.length){riders[0].local=true;riders[0].remoto=false;humans=[riders[0]];}
  S=humans[0];
  buildCameras();
  gridPlace();
  RACE.novoRecorde=false;
  el('modoLinha').hidden=true;
  modo.preparar();
  RACE.state='countdown';RACE.t=3.6;RACE.since=0;
  layoutHUD();
}

function gridPlace(){
  riders.forEach((r,i)=>{
    const row=Math.floor(i/2),col=(i%2===0)?-1:1;
    const back=Math.round((13+row*8)/dsm);
    const idx=(SAMP-back+SAMP*2)%SAMP;
    const off=col*2.3;
    const x=P[idx].x+T[idx].rx*off,z=P[idx].z+T[idx].rz*off;
    r.pos.set(x,terrainH(x,z),z);
    r.yaw=Math.atan2(T[idx].x,T[idx].z);
    r.speed=0;r.vy=0;r.pitch=0;r.roll=0;r.steer=0;r.steerIn=0;r.lean=0;r.grounded=true;
    r.smoothG=r.prevSmoothG=r.pos.y;r.rateMax=0;r.squash=0;
    r.crashed=false;r.crashT=0;r.airTime=0;r.shake=0;r.semContato=0;r.toqueT=0;
    r.progress=idx/SAMP;r.prevProgress=r.progress;r.crossings=0;
    r.raceProgress=r.progress;r.lapT=0;r.best=null;r.raceT=0;
    r.finished=false;r.finishT=0;r.place=0;r.lastIdx=idx;r.lapNula=false;
    r.fora=false;r.foraOrdem=0;r.mesh.root.visible=r.mesh.shadow.visible=true;
    r.aiLine=(Math.random()*2-1)*0.5;r.aiDesvio=0;r.aiTimer=Math.random()*2;
    r.gated=true;r.revs=0;r.throttle=0;r.brake=0;
    r.reaction=r.human?0:(0.10+Math.random()*0.45);   // reação humana das CPUs
    r.mesh.root.position.copy(r.pos);
    r.mesh.root.rotation.set(0,r.yaw,0);
    r.cam.ready=false;
  });
}

function onCrossLine(rd){
  rd.crossings++;
  // depois de passar pela linha no sentido contrário (de ré ou na contramão), cruzá-la para a
  // frente só devolve a volta descontada: não é volta nova, e o tempo segue desde a passagem anterior
  const nula=rd.lapNula;rd.lapNula=false;
  if(rd.crossings===1){rd.lapT=0;return;}          // cruzou a linha na largada
  if(nula)return;
  const lt=rd.lapT;
  if(rd.local&&registrarVolta(seed,lt))RACE.novoRecorde=true;
  if(rd.best===null||lt<rd.best){rd.best=lt;if(rd.human)flash('MELHOR VOLTA '+fmt(lt),'#F2D024');}
  else if(rd.human)flash('VOLTA '+fmt(lt));
  rd.lapT=0;
  if(modo.voltaCompleta(rd,lt,nula))finishRider(rd);
}

function finishRider(rd){
  if(rd.finished)return;
  rd.finished=true;rd.finishT=rd.raceT;
  rd.place=riders.filter(r=>r.finished).length;
  if(rd.local)flash(rd.place+'º LUGAR — '+fmt(rd.finishT),rd.place===1?'#7DD37B':'#F2D024');
  encerrarSeAcabou();
}
function encerrarSeAcabou(){
  if(RACE.state==='running'&&modo.corridaAcabou()){RACE.state='ending';RACE.endT=3.5;}
}

function positions(){
  const arr=riders.slice();
  arr.sort((a,b)=>{
    if(a.finished&&b.finished)return a.finishT-b.finishT;
    if(a.finished)return -1;
    if(b.finished)return 1;
    // quem o modo tirou da corrida (fora) fica atrás de quem segue nela; saiu depois, fica na frente
    if(a.fora||b.fora)return a.fora&&b.fora?b.foraOrdem-a.foraOrdem:(a.fora?1:-1);
    return b.raceProgress-a.raceProgress;
  });
  arr.forEach((r,i)=>{if(!r.finished)r.place=i+1;});
  return arr;
}

function updateRace(dt){
  if(RACE.state==='countdown'){
    const was=Math.ceil(RACE.t);
    RACE.t-=dt;
    const now=Math.ceil(RACE.t);
    if(now!==was&&now>0)flash(now===3?'SEGURE O ACELERADOR':String(now),'#F4F0E6');
    // no portão a moto não anda, mas o motor sobe de giro
    riders.forEach(r=>{
      if(!r.human)r.throttle=(RACE.t<1.1&&Math.random()<0.6+r.skill*0.4)?1:r.throttle;
      r.revs=clamp(r.revs+(r.throttle>0.5?dt*1.5:-dt*2.2),0,1);
    });
    if(RACE.t<=0){
      RACE.state='running';RACE.since=0;
      // holeshot: quem estava com o motor cheio no portão sai lançado
      riders.forEach(r=>{
        r.gated=false;
        if(r.revs>0.55)r.speed=4.5+r.revs*4.5;
      });
      const me=S&&S.revs>0.55;
      flash(me?'HOLESHOT!':'VAI!',me?'#7DD37B':'#F4F0E6');
    }
    return;
  }
  if(RACE.state==='running'||RACE.state==='ending'){
    RACE.since+=dt;
    riders.forEach(r=>{if(!r.finished&&!r.fora)r.raceT+=dt;});
    positions();
    if(RACE.state==='running'&&modo.quadro)modo.quadro(dt);
  }
  if(RACE.state==='ending'){
    RACE.endT-=dt;                       // deixa quem está perto cruzar a linha
    if(RACE.endT<=0){RACE.state='done';showResults();}
  }
}

