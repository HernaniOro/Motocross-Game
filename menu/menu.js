'use strict';

/* ------------------------------------------------------------ menu / botões */
function optGroup(id,values,cur,onPick){
  const box=el(id);
  box.innerHTML='';
  values.forEach(v=>{
    const b=document.createElement('button');
    b.className='opt'+(v.val===cur?' on':'');
    b.textContent=v.label;
    b.addEventListener('click',function(){onPick(v.val);});
    box.appendChild(b);
  });
}
function mostrarRecorde(){
  const t=recordeDaPista(seed);
  el('recordeNota').textContent=t===null?'':'seu recorde nesta pista: '+fmt(t);
}
function refreshMenu(){
  optGroup('optModo',MODOS.map(m=>({val:m.id,label:m.nome})),modo.id,v=>{
    const m=MODOS.find(x=>x.id===v);
    if(NET.ligado&&m.soLocal){netLog(m.nome+' é só no jogo local: saia da sala para escolher','#F2D024');return;}
    escolherModo(v);netModo();refreshMenu();});
  optGroup('optPlayers',[{val:1,label:'1 jogador'},{val:2,label:'2 jogadores'}],
    NET.ligado?1:RACE.nHuman,
    v=>{if(NET.ligado){netLog('Online já é multiplayer: a tela dividida fica para jogo local','#F2D024');return;}
        RACE.nHuman=v;if(v===2&&RACE.nAI>4)RACE.nAI=4;refreshMenu();});
  optGroup('optAI',[{val:0,label:'0'},{val:2,label:'2'},{val:3,label:'3'},{val:5,label:'5'}],RACE.nAI,
    v=>{RACE.nAI=Math.min(v,7-RACE.nHuman);refreshMenu();});
  optGroup('optLaps',[{val:2,label:'2'},{val:3,label:'3'},{val:5,label:'5'}],RACE.laps,
    v=>{RACE.laps=v;refreshMenu();});
  optGroup('optClima',CLIMAS.map((c,i)=>({val:i,label:c.nome})),climaAtual,
    v=>{applyClima(v);});
  elimNota();
  optGroup('optAssist',[{val:false,label:'não'},{val:true,label:'sim'}],assistencia,
    v=>{assistencia=v;refreshMenu();});
  el('assistNota').textContent=assistencia
    ? 'Com assistência: no ar o nariz se ajeita sozinho e os pousos perdoam.'
    : 'Com técnica: no ar, acelerar baixa o nariz e frear levanta. Pouse no ângulo do chão.';
  el('diaNota').textContent='A pista de hoje é a #'+codigoDoDia()+', a mesma para todos.';
  el('ctrlHint').textContent=(pilotosDoModo().humanos>1)
    ? 'P1: W A S D · P2: setas · C e V trocam a câmera'
    : 'W A S D ou setas · C troca a câmera';
}

el('faultRetry').addEventListener('click',function(){
  hideFault();errStreak=0;sanityCheck(true);
  if(!ctxLost){last=performance.now();running=true;el('hud').classList.add('on');}
});
el('faultReload').addEventListener('click',function(){location.reload();});
el('go').addEventListener('click',startRace);
el('btnCriar').addEventListener('click',criarSala);
el('btnEntrar').addEventListener('click',function(){entrarSala(el('salaInput').value);});
el('btnSair').addEventListener('click',function(){
  netFechar();NET.ligado=false;NET.host=false;NET.meuIdx=0;
  netLog('Jogo local. Para correr com amigos pela internet, crie uma sala e passe o código.');
});
el('resAgain').addEventListener('click',startRace);
el('resMenu').addEventListener('click',function(){
  mostrarRecorde();
  el('results').classList.remove('on');
  el('menu').classList.remove('hide');
  el('hud').classList.remove('on');
});
function trocarPista(codigo){
  seed=codigo;
  el('loading').classList.remove('hide');
  setTimeout(function(){buildWorld();el('loading').classList.add('hide');},30);
}
el('newTrack').addEventListener('click',function(){trocarPista(Math.floor(Math.random()*9000)+1000);});
el('seedGo').addEventListener('click',function(){
  const v=parseInt(el('seedInput').value,10);
  if(!isFinite(v)||v<1){flash('CÓDIGO INVÁLIDO','#D23B22');return;}
  trocarPista(v);
});
el('diaGo').addEventListener('click',function(){trocarPista(codigoDoDia());});
el('diaCopiar').addEventListener('click',function(){
  const txt=textoDaPistaDoDia();
  if(txt===null){el('diaNota').textContent='Faça uma volta na pista de hoje antes de copiar o tempo.';return;}
  copiarTexto(txt).then(function(ok){
    el('diaNota').textContent=ok?'Copiado: '+txt:'Não deu para copiar sozinho. Seu tempo: '+txt;
  });
});
