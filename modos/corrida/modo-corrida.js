'use strict';

/* ------------------------------------------------------------ modo Corrida */
// A corrida de sempre: N voltas, vence quem cruza primeiro. Os pilotos humanos
// encerram a corrida quando todos terminam.
registrarModo({
  id:'corrida',nome:'Corrida',
  preparar(){},
  voltaCompleta(rd){return rd.crossings-1>=RACE.laps;},
  corridaAcabou(){return humans.every(h=>h.finished);},
  painel(){},
  resultado(lista){
    let html='<tr><th></th><th>Piloto</th><th>Tempo</th><th>Melhor volta</th></tr>';
    lista.forEach((r,i)=>{
      html+='<tr'+(r.human?' class="me"':'')+'><td>'+(i+1)+'º</td><td>'+r.name+'</td><td>'+
        (r.finished?fmt(r.finishT):('volta '+Math.max(1,r.crossings)))+'</td><td>'+fmt(r.best)+'</td></tr>';
    });
    return html;
  }
});
