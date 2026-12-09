'use strict';

/* ------------------------------------------------------------------- modos */
// Um modo é um objeto com (as linhas do menu que ele usa levam data-modos="id" em index.html):
//   id, nome          o botão da linha "Modo" do menu
//   preparar()        depois de criar os pilotos, antes da contagem
//   voltaCompleta(rd) regra de volta: true quando esse piloto terminou o modo
//   corridaAcabou()   regra de fim: true quando a corrida deve ser encerrada
//   painel(dt)        extras do painel a cada quadro
//   resultado(lista)  linhas <tr> da tela de resultado, na ordem de chegada
const MODOS=[];
let modo=null;

function registrarModo(m){MODOS.push(m);}
function escolherModo(id){
  modo=MODOS.find(m=>m.id===id)||MODOS[0];
  document.querySelectorAll('[data-modos]').forEach(e=>{
    e.hidden=e.dataset.modos.split(' ').indexOf(modo.id)<0;
  });
}
