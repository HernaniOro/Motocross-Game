'use strict';

// aba escondida: não acumula tempo nem deixa o áudio preso
addEventListener('visibilitychange',function(){
  if(document.hidden){
    try{silenciar();}catch(e){}
  } else { last=performance.now();acc=0; }
});

function pause(){
  running=false;
  mostrarRecorde();
  refreshMenu();
  el('menu').classList.remove('hide');
  el('hud').classList.remove('on');
  silenciar();
}

function iniciarCorrida(vindoDaRede){
  initAudio();
  if(AC&&AC.state==='suspended')AC.resume();
  el('results').classList.remove('on');
  el('menu').classList.add('hide');
  el('hud').classList.add('on');
  setupRace();
  running=true;last=performance.now();acc=0;
  if(NET.ligado&&NET.host&&!vindoDaRede){netModo();
    netEnviar(modo.avisoDeLargada?modo.avisoDeLargada():{t:'go',laps:RACE.laps,nAI:RACE.nAI,nHum:NET.conns.length+1});}
}
function startRace(){
  if(NET.ligado&&!NET.host){
    netLog('Só o anfitrião pode dar a largada','#F2D024');
    return;
  }
  if(NET.ligado&&NET.host)RACE.nHuman=NET.conns.length+1;
  if(modo.podeLargar&&!modo.podeLargar())return;
  if(modo.largar)modo.largar();else iniciarCorrida(false);
}

