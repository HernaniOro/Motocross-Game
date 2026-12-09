'use strict';

/* ------------------------------------------------------------------ input */
const keys={};
function trocarCamera(r,avisa){
  r.camMode=(r.camMode+1)%3;r.cam.ready=false;
  if(avisa)flash(['CÂMERA: PERTO','CÂMERA: LONGE','CÂMERA: CAPACETE'][r.camMode]);
}
const MAP1=[{u:['KeyW','ArrowUp'],d:['KeyS','ArrowDown','Space'],l:['KeyA','ArrowLeft'],r:['KeyD','ArrowRight']}];
const MAP2=[{u:['KeyW'],d:['KeyS'],l:['KeyA'],r:['KeyD']},
            {u:['ArrowUp'],d:['ArrowDown'],l:['ArrowLeft'],r:['ArrowRight']}];
addEventListener('keydown',e=>{
  keys[e.code]=true;
  if(e.code==='KeyR'&&S)respawn(S);
  if(e.code==='Enter'&&humans[1])respawn(humans[1]);
  if(e.code==='KeyC'&&S)trocarCamera(S,true);
  if(e.code==='KeyV'&&humans[1])trocarCamera(humans[1],false);
  if(e.code==='KeyM'){muted=!muted;flash(muted?'SOM OFF':'SOM ON');}
  if(e.code==='Escape')pause();
  if(e.code==='F3'){e.preventDefault();diagOn=!diagOn;el('diag').classList.toggle('on',diagOn);updateDiag();}
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
},{passive:false});
addEventListener('keyup',e=>{keys[e.code]=false;});

const touch={l:0,r:0,g:0,b:0};
function bindTouch(id,k){
  const t=document.getElementById(id);
  const on=e=>{e.preventDefault();touch[k]=1;t.classList.add('on');};
  const off=e=>{e.preventDefault();touch[k]=0;t.classList.remove('on');};
  t.addEventListener('touchstart',on,{passive:false});
  t.addEventListener('touchend',off,{passive:false});
  t.addEventListener('touchcancel',off,{passive:false});
  t.addEventListener('mousedown',on);
  addEventListener('mouseup',off);
}
if(matchMedia('(hover:none)').matches||'ontouchstart' in window){
  document.body.classList.add('touch');
  bindTouch('tL','l');bindTouch('tR','r');bindTouch('tGas','g');bindTouch('tBrk','b');
}

function readInput(){
  const maps=(humans.length>1)?MAP2:MAP1;
  const locked=(RACE.state==='countdown');
  const pads=lerControles();
  humans.forEach((r,i)=>{
    const m=maps[i]||maps[0];
    const pad=pads[i]||{dir:0,gas:0,freio:0,corpo:0};
    const any=arr=>arr.some(c=>keys[c]);
    let up=any(m.u),dn=any(m.d),lf=any(m.l),rt=any(m.r);
    if(i===0){up=up||!!touch.g;dn=dn||!!touch.b;lf=lf||!!touch.l;rt=rt||!!touch.r;}
    let gas=Math.max(up?1:0,pad.gas),freio=Math.max(dn?1:0,pad.freio);
    let dir=clamp((lf?-1:0)+(rt?1:0)+pad.dir,-1,1);
    if(r.finished){gas=0;freio=1;dir=0;}
    if(locked){freio=0;dir=0;}   // no portão só o acelerador conta
    r.throttle=gas;r.brake=freio;
    r.steerIn=dir;   // o guidão alcança este valor no passo da física, não por quadro
    r.lean=pad.corpo;
    if(pad.camera)trocarCamera(r,i===0);
    if(pad.voltar)respawn(r);
  });
}
