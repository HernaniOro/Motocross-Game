'use strict';

/* ------------------------------------------------------------------ input */
const keys={};
const MAP1=[{u:['KeyW','ArrowUp'],d:['KeyS','ArrowDown','Space'],l:['KeyA','ArrowLeft'],r:['KeyD','ArrowRight']}];
const MAP2=[{u:['KeyW'],d:['KeyS'],l:['KeyA'],r:['KeyD']},
            {u:['ArrowUp'],d:['ArrowDown'],l:['ArrowLeft'],r:['ArrowRight']}];
addEventListener('keydown',e=>{
  keys[e.code]=true;
  if(e.code==='KeyR'&&S)respawn(S);
  if(e.code==='Enter'&&humans[1])respawn(humans[1]);
  if(e.code==='KeyC'&&S){S.camMode=(S.camMode+1)%3;S.cam.ready=false;
    flash(['CÂMERA: PERTO','CÂMERA: LONGE','CÂMERA: CAPACETE'][S.camMode]);}
  if(e.code==='KeyV'&&humans[1]){humans[1].camMode=(humans[1].camMode+1)%3;humans[1].cam.ready=false;}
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
  humans.forEach((r,i)=>{
    const m=maps[i]||maps[0];
    const any=arr=>arr.some(c=>keys[c]);
    let up=any(m.u),dn=any(m.d),lf=any(m.l),rt=any(m.r);
    if(i===0){up=up||!!touch.g;dn=dn||!!touch.b;lf=lf||!!touch.l;rt=rt||!!touch.r;}
    if(r.finished){up=false;dn=true;lf=false;rt=false;}
    if(locked){dn=false;lf=false;rt=false;}   // no portão só o acelerador conta
    r.throttle=up?1:0;r.brake=dn?1:0;
    r.steer=lerp(r.steer,(lf?-1:0)+(rt?1:0),0.22);
  });
}

