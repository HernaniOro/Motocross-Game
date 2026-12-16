'use strict';

/* ----------------------------------------------------------------------- ar */
// moto no ar: gravidade, giro do nariz e pouso. Responde true quando o passo
// termina aqui (queda no pouso ou repique curto), sem contar a volta.
function fisicaNoAr(rd,dt,fwd,gH){
  const ajuda=assistencia&&rd.human;
  rd.vy-=GRAV*dt;rd.pos.y+=rd.vy*dt;rd.airTime+=dt;
  if(rd.pos.y>rd.airPeak)rd.airPeak=rd.pos.y;
  const nose=(rd.throttle>0.5?1:0)-(rd.brake>0.5?1:0);
  if(ajuda){
    // com assistência a tecla define a ATITUDE ALVO da moto: segurar o gás para o nariz em -15°
    const tgtPitch=nose>0?-0.26:(nose<0?0.5:0);
    rd.pitch=lerp(rd.pitch,tgtPitch,1-Math.exp(-dt/0.36));
  } else {
    // gás baixa o nariz e freio levanta, em velocidade constante; sem tecla o nariz só desce
    // devagar, do jeito que a moto saiu da beirada. O corpo no analógico (rd.lean, + é para
    // frente) gira como as teclas, na medida do eixo. As teclas pegam aos poucos entre esperaDoGiro
    // e giroCheio, para quem segura o gás nos whoops não cravar o nariz em cada onda.
    // O limite de 86° impede a moto de dar a volta e pousar como se estivesse certa.
    const p=rd.perfil;
    const giro=clamp(nose+rd.lean,-1,1)*p.giroNoAr*smoothstep(p.esperaDoGiro,p.giroCheio,rd.airTime);
    rd.pitch=clamp(rd.pitch-(p.giroDaBeirada+giro)*dt,-1.5,1.5);
  }
  rd.roll=lerp(rd.roll,rd.steer*0.72,1-Math.exp(-dt/0.22));
  if(rd.pos.y>gH)return false;
  return pouso(rd,fwd,gH,ajuda);
}
