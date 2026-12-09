'use strict';

/* ------------------------------------------------------------------- modos */
// Um modo é um objeto com (as linhas do menu que ele usa levam data-modos="id" em index.html):
//   id, nome          o botão da linha "Modo" do menu
//   soLocal           (opcional) true: o modo não pode ser escolhido dentro de uma sala online
//   pilotos()         (opcional) {humanos,cpus} da largada; sem ele valem as escolhas do menu
//   preparar()        depois de criar os pilotos, antes da contagem
//   voltaCompleta(rd,tempo,nula) regra de volta: true quando esse piloto terminou o modo;
//                     tempo é o da volta fechada e nula diz se ela teve passagem de ré pela linha
//   corridaAcabou()   regra de fim: true quando a corrida deve ser encerrada
//   painel(dt)        extras do painel a cada quadro
//   mapa(g,escala)    (opcional) desenho extra no minimapa, por baixo das motos
//   resultado(lista)  linhas <tr> da tela de resultado, na ordem de chegada
//   sair()            (opcional) quando outro modo é escolhido: tira da cena o que o modo pôs
const MODOS=[];
let modo=null;

function registrarModo(m){MODOS.push(m);}
function pilotosDoModo(){return modo.pilotos?modo.pilotos():{humanos:RACE.nHuman,cpus:RACE.nAI};}
function escolherModo(id){
  const novo=MODOS.find(m=>m.id===id)||MODOS[0];
  if(modo&&modo!==novo&&modo.sair)modo.sair();
  modo=novo;
  document.body.dataset.modo=modo.id;
  document.querySelectorAll('[data-modos]').forEach(e=>{
    e.hidden=e.dataset.modos.split(' ').indexOf(modo.id)<0;
  });
}
