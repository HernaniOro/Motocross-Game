'use strict';

/* ------------------------------------------------------------ perfis de moto */
// Os números que a física lê da moto. A motocross (mx) e a trail têm os mesmos
// valores até a parte das duas motos com jeito próprio: a garagem já escolhe o
// perfil (rd.perfil), mas ele ainda não muda o jeito de pilotar.
const PERFIS={
  mx:{
    nome:'mx',
    potencia:24,            // m/s² de aceleração com o gás todo, em baixa velocidade
    quedaDePotencia:0.86,   // quanto da potência some até a velocidade máxima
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
