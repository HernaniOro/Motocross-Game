'use strict';

/* ------------------------------------------------------------ perfis de moto */
// Os números que a física lê da moto. A motocross (mx) e a trail têm os mesmos
// valores até a parte das duas motos com jeito próprio. Hoje toda moto usa mx
// (makeRider); quando a garagem existir, ela escolhe rd.perfil.
const PERFIS={
  mx:{
    nome:'mx',
    forcaDasMarchas:[25,21.5,17,13.5,7.5],   // m/s² de aceleração com o gás todo em cada marcha, no pico da curva de potência
    marchas:[10,16,22.5,29,33.6],   // m/s em que cada marcha chega ao corte de giro
    curvaDePotencia:[0.55,0.7,0.9,1,0.9,0.62],   // força do motor de 0 ao corte, de 20 em 20% do giro
    giroDeSubir:0.9,        // giro em que a marcha sobe
    giroDeDescer:0.76,      // giro, medido na marcha de baixo, em que a marcha desce
    giroLento:0.12,         // marcha lenta
    giroDeEmbreagem:0.45,   // giro que o gás todo segura em 1ª com a moto quase parada
    tempoDeTroca:0.07,      // s sem força do motor a cada troca para cima
    tempoDeCorte:0.05,      // s de ignição cortada quando o giro bate no limite
    tempoDoGiro:0.05,       // s: constante com que o giro segue a roda no chão
    tempoDoGiroNoAr:0.22,   // s: constante com que o giro sobe no ar, com a roda solta
    freio:19,               // m/s² de frenagem
    reCom:7,                // m/s² de aceleração da ré, com a moto parada e o freio apertado
    atritoPista:0.5,        // m/s² perdidos rodando em terra batida
    atritoFora:4.2,         // m/s² perdidos rodando fora da pista
    arrastoDoAr:0.0021,     // m/s² por (m/s)² no chão
    arrastoNoAr:0.0012,     // m/s² por (m/s)² no ar
    pesoDaLadeira:0.92,     // fração da gravidade que a ladeira tira da velocidade
    perdaNaCurva:8,         // m/s² perdidos com o guidão todo virado a 22 m/s ou mais
    velMinima:-6,           // m/s, de ré
    foraDaPista:0.66,       // fração da velocidade máxima permitida fora da pista
    raioBase:6.2,           // m de raio de curva da moto parada
    raioPorVelocidade:0.78, // m de raio a mais por m/s
    curvaNoAr:0.28,         // fração da curva que o guidão ainda faz no ar
    tempoDoGuidao:0.12/Math.LN10   // s: com a constante de 0,052 s o guidão chega a 90% em 0,12 s
  }
};
PERFIS.trail=Object.assign({},PERFIS.mx,{nome:'trail'});
