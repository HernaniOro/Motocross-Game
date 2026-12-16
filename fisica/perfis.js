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
    impulsoJoelho:22,       // m/s de subida na beirada até onde o salto cresce junto com a velocidade
    impulsoTeto:25,         // m/s: nenhum salto sai acima disto (o booter a fundo dá 21,7)
    preCarga:0.15,          // fração a mais de altura com o corpo todo para trás na beirada
    giroNoAr:1.4,           // rad/s que gás, freio ou corpo giram a moto no ar
    esperaDoGiro:0.3,       // s no ar antes de as teclas começarem a girar a moto
    giroCheio:0.6,          // s no ar a partir de onde as teclas giram com giroNoAr inteiro
    giroDaBeirada:0.35,     // rad/s que o nariz desce sozinho depois da beirada, sem tecla
    pousoPerfeito:6*Math.PI/180,   // rad entre a moto e o chão até onde o pouso é perfeito
    ganhoPerfeito:8/3.6,    // m/s ganhos no pouso perfeito
    pousoTorto:20*Math.PI/180,     // rad a partir de onde a pancada derruba
    pancadaTorta:9,         // m/s de descida que derrubam a moto torta
    perdaTorto:0.35,        // fração da velocidade perdida ao pousar no limite do torto
    faceDoSalto:0.45,       // rad de subida à frente que fazem do chão a face de um salto
    pancadaNaFace:5,        // m/s de descida em cima da face que derrubam
    planoDoPouso:0.10,      // rad de inclinação até onde o chão conta como plano
    alturaDaPancada:3,      // m de queda no plano a partir de onde o pouso é pancada
    perdaNaPancada:0.6,     // fração da velocidade perdida na pancada
    tortoNaPancada:10*Math.PI/180, // rad a partir de onde a pancada derruba
    tempoDoGuidao:0.12/Math.LN10   // s: com a constante de 0,052 s o guidão chega a 90% em 0,12 s
  }
};
PERFIS.trail=Object.assign({},PERFIS.mx,{nome:'trail'});

// Assistência do menu: com true, o salto, o ar e o pouso de quem joga perdoam como
// antes da técnica (impulso achatado, nariz num ângulo fixo, queda só em pancada extrema).
let assistencia=false;
