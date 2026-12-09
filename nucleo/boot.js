'use strict';

// ---- boot ----
if(document.body.classList.contains('touch')||Math.min(innerWidth,innerHeight)<620){
  quality=1;
  sun.shadow.mapSize.set(1024,1024);
  el('qual').textContent='Sombras: média';
}
escolherModo('corrida');
applyClima(climaAtual);
resize();
buildDust();
buildRoost();
refreshMenu();
setTimeout(function(){
  buildWorld();
  setupRace();
  running=false;
  el('loading').classList.add('hide');
  requestAnimationFrame(frame);
  renderScene();
},40);

