'use strict';

/* --------------------------------------------------------- modo Campeonato */
// Um código de campeonato sorteia a pista e o clima de cada etapa, cada corrida vale
// pontos pela posição e a tabela soma tudo. O progresso é salvo a cada etapa concluída.
// Online só o anfitrião pontua: ele manda cada largada ('etapa') e a ordem de chegada
// oficial com a tabela ('chegada'), e o convidado mostra o que recebeu.
const CAMP_ESPERA=20;      // s que o anfitrião espera os convidados depois de cruzar a linha
const CAMP_COD_INVALIDO='código inválido: use um número de 1 a 99999999';

const CAMP={
  opc:{etapas:5,baterias:1,cod:null},// escolhas do menu para o próximo campeonato; cod null = ainda não sorteado
  ativo:false,                       // há um campeonato na memória que dá para continuar
  online:false,                      // começou numa sala, como anfitrião: não vai para o salvo
  cod:0,etapas:0,baterias:0,laps:0,nAI:0,nHuman:0,lista:[],
  etapa:0,bateria:0,
  retomar:0,                         // etapa em que "Continuar" recomeça
  base:[],                           // tabela ao fim da última etapa concluída
  tab:[],                            // tabela com as baterias já corridas da etapa em curso
  chegada:null,                      // {ordem:[[idx,tempo|null],...]} da corrida que acabou
  prox:null                          // {etapa,bateria} depois do resultado; null = não há mais corrida
};

function campInteiro(v,min,max){return typeof v==='number'&&Math.floor(v)===v&&v>=min&&v<=max;}
function campMotos(o){return Math.min(o.nHuman+o.nAI,7);}
function campTabelaValida(tab,n){
  return Array.isArray(tab)&&tab.length===n&&tab.every((l,i)=>
    l&&l.idx===i&&campInteiro(l.pts,0,1e6)&&campInteiro(l.ult,0,1e6)&&campInteiro(l.ultPos,0,7)&&
    Array.isArray(l.col)&&l.col.length===7&&l.col.every(c=>campInteiro(c,0,1e4)));
}
// O salvo e as mensagens da sala vêm de fora: só entra o que tem o formato inteiro.
function campValido(o){
  return !!o&&campInteiro(o.cod,1,99999999)&&[3,5,8].indexOf(o.etapas)>=0&&campInteiro(o.baterias,1,2)&&
    campInteiro(o.laps,1,99)&&campInteiro(o.nAI,0,6)&&campInteiro(o.nHuman,1,4)&&
    campInteiro(o.etapa,0,o.etapas-1)&&campTabelaValida(o.tab,campMotos(o));
}

function campDefinir(o){
  CAMP.cod=o.cod;CAMP.etapas=o.etapas;CAMP.baterias=o.baterias;
  CAMP.laps=o.laps;CAMP.nAI=o.nAI;CAMP.nHuman=o.nHuman;
  CAMP.lista=etapasDoCampeonato(o.cod,o.etapas,CLIMAS.length);
}
function campNome(idx){return idx<CAMP.nHuman?'P'+(idx+1):'CPU '+STYLES[idx%STYLES.length].num;}
function campConvidado(){return NET.ligado&&!NET.host;}

// O campeonato que "Continuar" retoma: o da memória ou, no jogo local, o salvo.
function campPendente(){
  if(campConvidado())return null;
  const online=NET.ligado&&NET.host;
  if(CAMP.ativo&&CAMP.online===online)return {etapa:CAMP.retomar,etapas:CAMP.etapas,salvo:null};
  if(online)return null;
  const s=lerProgresso('campeonato');
  return campValido(s)?{etapa:s.etapa,etapas:s.etapas,salvo:s}:null;
}

function campNota(txt,cor){
  const e=el('campNota');
  e.textContent=txt;e.style.color=cor||'';
}

function campNovo(){
  const cod=CAMP.opc.cod;
  if(!campInteiro(cod,1,99999999)){campNota(CAMP_COD_INVALIDO,'#D23B22');return;}
  campDefinir({cod:cod,etapas:CAMP.opc.etapas,baterias:CAMP.opc.baterias,
               laps:RACE.laps,nAI:RACE.nAI,nHuman:RACE.nHuman});
  CAMP.online=NET.ligado&&NET.host;
  CAMP.base=tabelaNova(campMotos(CAMP));
  campLargar(0,0);
}
function campContinuar(){
  const p=campPendente();
  if(!p)return;
  if(p.salvo){
    campDefinir(p.salvo);
    CAMP.online=false;
    CAMP.base=copiarTabela(p.salvo.tab);
  }
  escolherModo('campeonato');
  campLargar(p.etapa,0);
}

// Sair no meio de uma etapa a recomeça: a 1ª bateria parte sempre da tabela da última etapa concluída.
function campLargar(etapa,bateria){
  CAMP.ativo=true;CAMP.etapa=etapa;CAMP.bateria=bateria;CAMP.chegada=null;CAMP.prox=null;
  if(bateria===0){CAMP.retomar=etapa;CAMP.tab=copiarTabela(CAMP.base);}
  RACE.laps=CAMP.laps;RACE.nAI=CAMP.nAI;RACE.nHuman=CAMP.nHuman;
  campMundo(function(){iniciarCorrida(false);});
}
function campMundo(depois){
  const e=CAMP.lista[CAMP.etapa];
  if(seed===e.pista&&climaAtual===e.clima){refreshMenu();depois();return;}
  el('loading').classList.remove('hide');
  setTimeout(function(){
    if(climaAtual!==e.clima)applyClima(e.clima);
    if(seed!==e.pista){seed=e.pista;buildWorld();}
    refreshMenu();
    el('loading').classList.add('hide');
    depois();
  },30);
}

// Depois de uma corrida: outra bateria da mesma etapa, a etapa seguinte ou o fim.
// Devolve true quando a etapa ficou concluída.
function campProxima(){
  if(CAMP.bateria+1<CAMP.baterias){CAMP.prox={etapa:CAMP.etapa,bateria:CAMP.bateria+1};return false;}
  CAMP.prox=CAMP.etapa+1<CAMP.etapas?{etapa:CAMP.etapa+1,bateria:0}:null;
  return true;
}

function campParaSalvar(){
  return {cod:CAMP.cod,etapas:CAMP.etapas,baterias:CAMP.baterias,laps:CAMP.laps,nAI:CAMP.nAI,
          nHuman:CAMP.nHuman,etapa:CAMP.retomar,tab:copiarTabela(CAMP.base)};
}

/* ---- sala online: lado do convidado ---- */
function campEtapaDaRede(d){
  const o={cod:d.cod,etapas:d.etapas,baterias:d.baterias,laps:d.laps,nAI:d.nAI,nHuman:d.nHum,
           etapa:d.etapa,tab:d.tab};
  if(!campValido(o)||!campInteiro(d.bateria,0,o.baterias-1))return;
  if(NET.meuIdx>=o.nHuman){
    netLog('Campeonato em andamento na sala: você entra no próximo','#F2D024');
    return;
  }
  escolherModo('campeonato');
  campDefinir(o);
  CAMP.ativo=false;CAMP.online=false;
  CAMP.etapa=o.etapa;CAMP.bateria=d.bateria;CAMP.chegada=null;CAMP.prox=null;
  CAMP.tab=copiarTabela(o.tab);CAMP.base=copiarTabela(o.tab);
  RACE.laps=o.laps;RACE.nAI=o.nAI;RACE.nHuman=o.nHuman;
  // A contagem do anfitrião já corre enquanto este computador monta a pista da etapa:
  // o tempo da montagem sai da contagem daqui, para o portão cair junto nos dois.
  const chegou=performance.now();
  campMundo(function(){
    iniciarCorrida(true);
    RACE.t=Math.max(0,RACE.t-(performance.now()-chegou)/1000);
  });
}
function campChegadaDaRede(d){
  if(modo.id!=='campeonato'||d.etapa!==CAMP.etapa||d.bateria!==CAMP.bateria)return;
  const n=CAMP.tab.length;
  if(!campTabelaValida(d.tab,n)||!Array.isArray(d.ordem)||d.ordem.length!==n)return;
  const visto={};
  const boa=d.ordem.every(o=>Array.isArray(o)&&campInteiro(o[0],0,n-1)&&!visto[o[0]]&&(visto[o[0]]=true)&&
    (o[1]===null||(typeof o[1]==='number'&&isFinite(o[1])&&o[1]>=0)));
  if(!boa)return;
  CAMP.tab=copiarTabela(d.tab);
  CAMP.chegada={ordem:d.ordem.map(o=>[o[0],o[1]])};
  campProxima();
  if(RACE.state==='done')pintarResultado(campTela());
}

/* ---- telas ---- */
function campLinhasDaClassificacao(){
  let html='<tr><th></th><th>Piloto</th><th>Pontos</th><th>Vitórias</th></tr>';
  classificar(CAMP.tab).forEach((l,i)=>{
    const rd=riders[l.idx];
    html+='<tr'+(rd&&rd.local?' class="me"':'')+'><td>'+(i+1)+'º</td><td>'+campNome(l.idx)+'</td><td>'+
      l.pts+'</td><td>'+l.col[0]+'</td></tr>';
  });
  return html;
}
function campTela(){
  const e=CAMP.lista[CAMP.etapa],ch=CAMP.chegada,conv=campConvidado();
  // Só a ordem do anfitrião vale: a espera e a ordem de quem não chegou são dele.
  // Sem ela o convidado mostra só a classificação de antes.
  let tabela='';
  if(ch){
    tabela='<tr><th></th><th>Piloto</th><th>Tempo</th><th>Pontos</th></tr>';
    ch.ordem.forEach((o,k)=>{
      const rd=riders[o[0]];
      tabela+='<tr'+(rd&&rd.local?' class="me"':'')+'><td>'+(k+1)+'º</td><td>'+campNome(o[0])+'</td><td>'+
        (o[1]===null?'não chegou':fmt(o[1]))+'</td><td>+'+PONTOS_CAMP[k]+'</td></tr>';
    });
  }
  let seguir=null,sub='Campeonato #'+CAMP.cod+' · pista #'+e.pista+' · '+CLIMAS[e.clima].nome;
  if(!ch)sub='Aguardando a ordem de chegada oficial do anfitrião…';
  else if(CAMP.prox===null)seguir='Ver o pódio';
  else if(conv)sub='Aguardando o anfitrião largar a próxima corrida…';
  else seguir=CAMP.prox.bateria>0?'Largar a bateria '+(CAMP.prox.bateria+1):'Próxima etapa';
  return {
    titulo:'Etapa '+(CAMP.etapa+1)+' de '+CAMP.etapas+
      (CAMP.baterias>1?' · bateria '+(CAMP.bateria+1)+' de '+CAMP.baterias:''),
    sub:sub,tabela:tabela,seguir:seguir,
    extra:'<h3>Classificação do campeonato</h3><table id="campTabela">'+campLinhasDaClassificacao()+'</table>'
  };
}
function campPodio(){
  const cl=classificar(CAMP.tab);
  let podio='<div class="podio">';
  [1,0,2].forEach(k=>{
    if(!cl[k])return;
    podio+='<div class="p'+(k+1)+'"><b>'+(k+1)+'º</b><span>'+campNome(cl[k].idx)+'</span><i>'+cl[k].pts+' pts</i></div>';
  });
  podio+='</div>';
  return {
    titulo:'Campeão: '+campNome(cl[0].idx),
    sub:'Campeonato #'+CAMP.cod+' · '+CAMP.etapas+' etapas de '+CAMP.baterias+(CAMP.baterias>1?' baterias':' bateria'),
    tabela:'',seguir:null,semRecorde:true,
    extra:podio+'<h3>Classificação final</h3><table id="campTabela">'+campLinhasDaClassificacao()+'</table>'
  };
}

registrarModo({
  id:'campeonato',nome:'Campeonato',rotuloLargar:'Começar campeonato',
  menu(){
    if(modo.id==='campeonato'&&CAMP.opc.cod===null)CAMP.opc.cod=Math.floor(Math.random()*9000)+1000;
    const o=CAMP.opc,campo=el('campCod');
    if(campInteiro(o.cod,1,99999999)&&parseInt(campo.value,10)!==o.cod)campo.value=o.cod;
    optGroup('optEtapas',[3,5,8].map(v=>({val:v,label:String(v)})),o.etapas,v=>{o.etapas=v;refreshMenu();});
    optGroup('optBaterias',[1,2].map(v=>({val:v,label:String(v)})),o.baterias,v=>{o.baterias=v;refreshMenu();});
    if(campConvidado())campNota('Na sala, o anfitrião escolhe o campeonato: etapas, baterias e código são os dele.');
    else if(campInteiro(o.cod,1,99999999)){
      const e=etapasDoCampeonato(o.cod,o.etapas,CLIMAS.length)[0];
      campNota('campeonato #'+o.cod+' · '+o.etapas+' etapas de '+o.baterias+(o.baterias>1?' baterias':' bateria')+
        ' · começa na pista #'+e.pista+' ('+CLIMAS[e.clima].nome+')');
    } else if(o.cod!==null)campNota(CAMP_COD_INVALIDO,'#D23B22');
    const p=campPendente(),b=el('campContinuar');
    b.hidden=!p;
    if(p)b.textContent='Continuar campeonato · etapa '+(p.etapa+1)+' de '+p.etapas;
  },
  largar(){campNovo();},
  avisoDeLargada(){
    return {t:'etapa',cod:CAMP.cod,etapas:CAMP.etapas,baterias:CAMP.baterias,etapa:CAMP.etapa,
            bateria:CAMP.bateria,laps:CAMP.laps,nAI:CAMP.nAI,nHum:CAMP.nHuman,tab:copiarTabela(CAMP.tab)};
  },
  mensagem(d){
    if(d.t!=='etapa'&&d.t!=='chegada')return false;
    if(campConvidado()){
      if(d.t==='etapa')campEtapaDaRede(d);else campChegadaDaRede(d);
    }
    return true;
  },
  preparar(){
    el('modoRotulo').textContent='Etapa';
    el('modoValor').textContent=(CAMP.etapa+1)+'/'+CAMP.etapas+
      (CAMP.baterias>1?' · bat. '+(CAMP.bateria+1)+'/'+CAMP.baterias:'');
    el('modoLinha').hidden=false;
  },
  voltaCompleta(rd){return rd.crossings-1>=RACE.laps;},
  // As motos de outro computador só têm as voltas pela rede: é aqui que elas "cruzam a linha",
  // para a ordem oficial do anfitrião e para a posição que cada tela anuncia na chegada.
  // Vale com a corrida andando e nos segundos finais dela. Um estado da corrida anterior pode
  // chegar depois da largada da seguinte, já com todas as voltas: a chegada só conta como o passo
  // seguinte à última volta vista nesta corrida.
  remoto(rd){
    if(rd.finished||!rd.net||(RACE.state!=='running'&&RACE.state!=='ending'))return;
    if(rd.net.crossings===RACE.laps)rd.net.naUltima=true;
    else if(rd.net.naUltima&&this.voltaCompleta(rd))finishRider(rd);
  },
  // Na sala, a corrida do anfitrião espera todos os jogadores, mas não para sempre:
  // quem não chega em CAMP_ESPERA segundos entra na ordem pela distância percorrida.
  corridaAcabou(){
    if(!humans.every(h=>h.finished))return false;
    if(!(NET.ligado&&NET.host)||riders.every(r=>!r.human||r.finished))return true;
    return RACE.since-Math.max.apply(null,humans.map(h=>h.finishT))>=CAMP_ESPERA;
  },
  quadro(){encerrarSeAcabou();},      // a espera do anfitrião vence pelo relógio, sem ninguém cruzar a linha
  painel(){},
  fim(lista){
    if(campConvidado())return;
    pontuarCorrida(CAMP.tab,lista.map(r=>r.idx),CAMP.bateria===0);
    CAMP.chegada={ordem:lista.map(r=>[r.idx,r.finished?+r.finishT.toFixed(2):null])};
    if(campProxima()){
      CAMP.base=copiarTabela(CAMP.tab);
      CAMP.ativo=CAMP.prox!==null;
      if(CAMP.prox)CAMP.retomar=CAMP.prox.etapa;
      if(!CAMP.online)gravarProgresso('campeonato',CAMP.prox?campParaSalvar():null);
    }
    if(CAMP.online)netEnviar({t:'chegada',etapa:CAMP.etapa,bateria:CAMP.bateria,
                              ordem:CAMP.chegada.ordem,tab:copiarTabela(CAMP.tab)});
  },
  resultado(){return campTela();},
  seguir(){
    if(!CAMP.chegada)return;
    if(CAMP.prox===null){pintarResultado(campPodio());return;}
    if(campConvidado())return;
    campLargar(CAMP.prox.etapa,CAMP.prox.bateria);
  }
});

el('campCod').addEventListener('input',function(){
  const v=this.value.trim();
  CAMP.opc.cod=/^\d+$/.test(v)?parseInt(v,10):NaN;
  refreshMenu();
});
el('campSortear').addEventListener('click',function(){
  CAMP.opc.cod=Math.floor(Math.random()*9000)+1000;
  refreshMenu();
});
el('campContinuar').addEventListener('click',campContinuar);
