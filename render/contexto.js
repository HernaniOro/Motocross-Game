'use strict';

/* ------------------------------------------------------- perda de contexto */
canvas.addEventListener('webglcontextlost',function(e){
  e.preventDefault();
  ctxLost=true;running=false;
  if(eng&&AC){try{eng.master.gain.value=0;}catch(er){}}
  showFault('A placa de vídeo derrubou o contexto 3D. Isso costuma ser driver, memória de vídeo ou troca de GPU — não é a pista.','webglcontextlost');
},false);

canvas.addEventListener('webglcontextrestored',function(){
  ctxLost=false;
  makeEnv();
  resize();
  errStreak=0;sanityCheck(true);
  el('faultTitle').textContent='Recuperado';
  el('faultMsg').textContent='O contexto 3D voltou. É só continuar.';
},false);

addEventListener('error',function(e){
  lastErr=e.message||'erro desconhecido';
  console.error('[DIRT LINE]',e.error||e.message);
});

function showFault(msg,code){
  el('faultMsg').textContent=msg;
  el('faultCode').textContent=code||'';
  el('fault').classList.add('on');
}
function hideFault(){el('fault').classList.remove('on');}

// limita o buffer de vídeo: em tela 4K com DPI 2 daria ~15 M de pixels por quadro,
// que é onde placas integradas costumam derrubar o contexto WebGL
function bestPixelRatio(){
  const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
  const cap=quality===0?2:1.5;
  const budget=quality===0?3.6e6:2.2e6;
  return Math.max(0.75,Math.min(devicePixelRatio||1,cap,Math.sqrt(budget/(w*h))));
}
function resize(){
  const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
  renderer.setPixelRatio(bestPixelRatio());
  renderer.setSize(w,h,false);
  if(camera){camera.aspect=w/h;camera.updateProjectionMatrix();}
}
addEventListener('resize',resize);

