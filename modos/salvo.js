'use strict';

/* ---------------------------------------------------------- salvo no navegador */
// Uma chave só, com versão: se o formato mudar, sobe VERSAO_SALVO e o que está
// guardado de antes é ignorado em vez de lido errado.
const CHAVE_SALVO='dirtline';
const VERSAO_SALVO=1;

// Um salvo de versão mais nova que esta (outra aba ou cópia antiga do jogo) nunca é sobrescrito.
function salvoMaisNovo(){
  try{
    const o=JSON.parse(localStorage.getItem(CHAVE_SALVO));
    return !!o&&typeof o.v==='number'&&o.v>VERSAO_SALVO;
  }catch(e){return false;}
}

function salvoVazio(){return {v:VERSAO_SALVO,recordes:{},progresso:{}};}

// localStorage lança em janela anônima ou com dados bloqueados, e o texto guardado
// pode estar corrompido: qualquer falha vira "nada salvo", nunca um erro.
function lerSalvo(){
  try{
    const txt=localStorage.getItem(CHAVE_SALVO);
    if(!txt)return salvoVazio();
    const o=JSON.parse(txt);
    if(o&&o.v===VERSAO_SALVO&&o.recordes&&typeof o.recordes==='object'&&
       o.progresso&&typeof o.progresso==='object')return o;
  }catch(e){}
  return salvoVazio();
}
function gravarSalvo(o){
  try{localStorage.setItem(CHAVE_SALVO,JSON.stringify(o));return true;}
  catch(e){return false;}
}

// O progresso de um modo que continua outro dia (uma entrada por id de modo); dados=null apaga.
function lerProgresso(id){
  const p=lerSalvo().progresso[id];
  return (p&&typeof p==='object')?p:null;
}
function gravarProgresso(id,dados){
  if(salvoMaisNovo())return false;
  const s=lerSalvo();
  if(dados===null)delete s.progresso[id];
  else s.progresso[id]=dados;
  return gravarSalvo(s);
}

function recordeDaPista(codigo){
  const t=lerSalvo().recordes[codigo];
  return (typeof t==='number'&&isFinite(t)&&t>0)?t:null;
}
// Devolve true só quando a volta virou o recorde e ficou realmente guardada:
// sem armazenamento não há "NOVO RECORDE" para mostrar.
function registrarVolta(codigo,tempo){
  if(!(tempo>0)||!isFinite(tempo)||salvoMaisNovo())return false;
  const s=lerSalvo();
  const antigo=s.recordes[codigo];
  if(typeof antigo==='number'&&antigo<=tempo)return false;
  s.recordes[codigo]=tempo;
  return gravarSalvo(s);
}
