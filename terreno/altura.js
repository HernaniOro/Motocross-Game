'use strict';

/* ---------------------------------------------------------------- terreno */
// terreno praticamente plano, como pista de motocross de verdade:
// o desnível vem dos obstáculos construídos, não de morro atrás de morro
function baseH(x,z){
  return 1.15*Math.sin(x*0.0092)*Math.cos(z*0.0081)
       + 0.55*Math.sin(x*0.0231+1.4)*Math.sin(z*0.0197-0.8)
       + 0.22*Math.sin(x*0.058+0.3)*Math.cos(z*0.051-1.1);
}

