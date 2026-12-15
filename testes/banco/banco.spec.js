// Banco de medidas: a física roda no Node, sem navegador, e o que ela mede tem de
// bater com testes/dados/medidas-base.json (as medidas da física com as 5 marchas).
const { test, expect } = require('@playwright/test');
const base = require('../dados/medidas-base.json');
const { medir, tempoDoGuidao, semTeclas, giroNoAr, forcaDoMotor } = require('./medir');

// 1% de tolerância, como o plano pede, para todo número (tempos, distâncias, g, tempo de voo);
// quedas e pousos perfeitos (verdadeiro ou falso) comparam por igualdade.
function comparar(a, b, caminho, erros) {
  if (typeof a === 'number' && typeof b === 'number') {
    if (Math.abs(a - b) > Math.abs(b) * 0.01 + 1e-9) erros.push(`${caminho}: ${a} em vez de ${b}`);
  } else if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) comparar(a[k], b[k], `${caminho}.${k}`, erros);
  } else if (a !== b) erros.push(`${caminho}: ${JSON.stringify(a)} em vez de ${JSON.stringify(b)}`);
}

test('0 a 100, trocas de marcha, frenagem, curva, saltos e pousos seguem as medidas guardadas', () => {
  const erros = [];
  comparar(medir(), base, 'medidas', erros);
  expect(erros.slice(0, 10)).toEqual([]);
});

test('o guidão chega a 90% em 0,12 s a 30, 60 e 144 quadros por segundo', () => {
  for (const fps of [30, 60, 144]) {
    // o tempo é medido por quadro: o erro máximo é um quadro mais um passo de física
    expect(Math.abs(tempoDoGuidao(fps) - 0.12), `${fps} fps`).toBeLessThanOrEqual(1 / fps + 1 / 120);
  }
});

// Defeito: o atrito e o arrasto eram subtraídos da velocidade com qualquer sinal, e a
// moto parada em chão plano, sem gás nem freio, andava de ré sozinha até 6 m/s.
test('sem gás nem freio no plano, a moto parada fica parada e a solta para, para a frente ou de ré', () => {
  const m = semTeclas();
  expect(m.parada).toEqual({ pista: { kmh: 0, andou: 0 }, fora: { kmh: 0, andou: 0 } });
  // de 6 m/s, com 0,5 m/s² de atrito e 0,0021 m/s² de arrasto por (m/s)², a conta dá 11,4 s e
  // 33,5 m até parar; de ré o atrito e o arrasto são os mesmos, no outro sentido
  expect(m.paraFrente).toEqual({ tempo: 11.4, andou: 33.5, kmhDepois: 0, andouDepois: 33.5 });
  expect(m.deRe).toEqual({ tempo: 11.4, andou: -33.5, kmhDepois: 0, andouDepois: -33.5 });
});

// Parte de marchas do plano de pilotagem: 5 marchas que trocam sozinhas pelo giro, curva de
// potência forte no meio e caindo no topo, corte de giro, 0 a 100 em 2,4 s com 10% de
// tolerância e máxima de 118 km/h.
test('acelerando do zero a moto passa pelas 5 marchas em ordem e segue o ritmo do plano', () => {
  const { pista } = medir(undefined, [4321]).plano;
  expect(pista.trocas.map(t => t.marcha)).toEqual([2, 3, 4, 5]);
  expect(pista.t100).toBeGreaterThanOrEqual(2.16);
  expect(pista.t100).toBeLessThanOrEqual(2.64);
  expect(pista.topo).toBeGreaterThanOrEqual(117);
  expect(pista.topo).toBeLessThanOrEqual(119);
});

test('o motor empurra mais no meio do giro do que embaixo ou no topo, e nada no corte', () => {
  const meio = forcaDoMotor(3, 0.6);
  expect(meio).toBeGreaterThan(forcaDoMotor(3, 0.2) * 1.2);
  expect(meio).toBeGreaterThan(forcaDoMotor(3, 0.95) * 1.2);
  expect(forcaDoMotor(3, 1)).toBe(0);
});

test('no ar, com o gás apertado, o giro sobe até o corte e não passa dele; sem gás volta ao giro da roda', () => {
  const quadros = giroNoAr(60, [...Array(90).fill(true), ...Array(60).fill(false)]);
  const comGas = quadros.slice(0, 90), semGas = quadros.slice(90);
  expect(comGas[0].giro).toBeLessThan(0.9);                    // saiu do chão no giro da roda
  expect(Math.max(...comGas.map(q => q.giro))).toBe(1);        // bate no corte
  expect(comGas.some(q => q.cortando)).toBe(true);
  expect(new Set(quadros.map(q => q.marcha)).size).toBe(1);    // no ar a marcha não troca
  const fim = semGas[semGas.length - 1];
  expect(fim.giro).toBeLessThan(0.9);
  expect(fim.cortando).toBe(false);
});
