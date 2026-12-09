'use strict';

/* ----------------------------------------------- campeonato: pontos e etapas */
// Funções puras, sem tela nem estado do jogo: o teste de pontos as carrega direto.
const PONTOS_CAMP=[25,22,20,18,16,15,14];         // do 1º ao 7º, a escala do MXGP

// Uma linha por moto. col[k] conta as chegadas em (k+1)º lugar; ult são os pontos da
// etapa mais recente e ultPos a posição na corrida mais recente, usados só no desempate.
function tabelaNova(n){
  const tab=[];
  for(let i=0;i<n;i++)tab.push({idx:i,pts:0,col:[0,0,0,0,0,0,0],ult:0,ultPos:0});
  return tab;
}
function copiarTabela(tab){
  return tab.map(l=>({idx:l.idx,pts:l.pts,col:l.col.slice(),ult:l.ult,ultPos:l.ultPos}));
}

// ordem: o idx de cada moto, da primeira à última. Na 1ª bateria de uma etapa
// (novaEtapa) os pontos "da etapa" recomeçam; na 2ª, somam.
function pontuarCorrida(tab,ordem,novaEtapa){
  if(novaEtapa)tab.forEach(l=>{l.ult=0;});
  ordem.forEach((idx,k)=>{
    const l=tab[idx],p=PONTOS_CAMP[k];
    if(!l||p===undefined)return;
    l.pts+=p;l.ult+=p;l.col[k]++;l.ultPos=k+1;
  });
}

// Mais pontos; empatou, mais vitórias, depois mais 2ºs lugares e assim por diante;
// persistindo, quem foi melhor na última etapa (pontos dela, depois a última corrida).
function classificar(tab){
  return tab.slice().sort((a,b)=>{
    if(a.pts!==b.pts)return b.pts-a.pts;
    for(let k=0;k<a.col.length;k++)if(a.col[k]!==b.col[k])return b.col[k]-a.col[k];
    if(a.ult!==b.ult)return b.ult-a.ult;
    if(a.ultPos!==b.ultPos)return a.ultPos-b.ultPos;
    return a.idx-b.idx;
  });
}

// Mesmo código, mesmas etapas, e a lista de 3 é o começo da de 5 e da de 8.
// Nenhuma pista se repete dentro de um campeonato.
function etapasDoCampeonato(cod,n,nClimas){
  const r=mulberry32((cod^0x43414D50)>>>0);
  const lista=[];
  while(lista.length<n){
    const pista=1000+Math.floor(r()*9000),clima=Math.floor(r()*nClimas);
    if(!lista.some(e=>e.pista===pista))lista.push({pista:pista,clima:clima});
  }
  return lista;
}
