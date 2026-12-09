'use strict';

// ---- boot ----
if(document.body.classList.contains('touch')||Math.min(innerWidth,innerHeight)<620){
  quality=1;
  sun.shadow.mapSize.set(1024,1024);
  el('qual').textContent='Qualidade: média';
}
escolherModo('corrida');
Ativos.definirNivel(quality);
applyClima(climaAtual);
resize();
buildDust();
buildRoost();
refreshMenu();
function progressoDaCarga(f){el('loadBar').firstElementChild.style.width=Math.round(f*100)+'%';}
Ativos.carregar(null,progressoDaCarga).then(function(){
  setTimeout(function(){
    buildWorld();
    setupRace();
    running=false;
    el('loading').classList.add('hide');
    requestAnimationFrame(frame);
    renderScene();
  },40);
},function(e){
  console.error('[DIRT LINE]',e);
  showFault('Não consegui carregar os modelos e texturas do jogo.',String(e&&e.message||e));
});

