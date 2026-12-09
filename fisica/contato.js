'use strict';

/* ------------------------------------------------------------------ contato */
// O que a moto encontra além do chão que ela pisa: a borda do mundo e a ladeira
// fora da pista. Responde true quando a moto já foi tratada e o passo termina.
function contatoComABorda(rd){
  if(Math.hypot(rd.pos.x,rd.pos.z)<=HALF-10)return false;
  if(rd.human)flash('VOLTOU PRA PISTA','#F2D024');
  respawn(rd);
  return true;
}
function contatoComALadeira(rd,onTrack,slope){
  if(!onTrack&&rd.grounded&&Math.abs(slope)>0.95&&rd.speed>16)crash(rd,'FORA DA PISTA');
}
