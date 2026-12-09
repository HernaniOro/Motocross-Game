'use strict';

/* ------------------------------------------------------------------ direção */
// O guidão anda no passo da física (120 por segundo), não por quadro: a resposta
// leva o mesmo tempo a 30, 60 ou 144 quadros por segundo. As CPUs mandam o valor
// direto, como sempre fizeram.
function atualizarDirecao(rd,dt){
  if(!rd.human){rd.steer=rd.steerIn;return;}
  rd.steer+=(rd.steerIn-rd.steer)*(1-Math.exp(-dt/rd.perfil.tempoDoGuidao));
}
