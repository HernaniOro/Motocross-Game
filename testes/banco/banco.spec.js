// Banco de medidas: a física roda no Node, sem navegador, e o que ela mede tem de
// bater com testes/dados/medidas-base.json (a física de antes da separação em módulos).
const { test, expect } = require('@playwright/test');
const base = require('../dados/medidas-base.json');
const { medir, tempoDoGuidao, semTeclas } = require('./medir');

// 1% de tolerância, como o plano pede, para todo número (tempos, distâncias, g, tempo de voo);
// quedas e pousos perfeitos (verdadeiro ou falso) comparam por igualdade.
function comparar(a, b, caminho, erros) {
  if (typeof a === 'number' && typeof b === 'number') {
    if (Math.abs(a - b) > Math.abs(b) * 0.01 + 1e-9) erros.push(`${caminho}: ${a} em vez de ${b}`);
  } else if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) comparar(a[k], b[k], `${caminho}.${k}`, erros);
  } else if (a !== b) erros.push(`${caminho}: ${JSON.stringify(a)} em vez de ${JSON.stringify(b)}`);
}

test('0 a 100, frenagem, curva, saltos e pousos seguem as medidas de antes dos módulos', () => {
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

// Defeito corrigido: o atrito e o arrasto eram subtraídos da velocidade com qualquer sinal, e a
// moto parada em chão plano, sem gás nem freio, andava de ré sozinha até 6 m/s.
test('sem gás nem freio no plano, a moto parada fica parada e a solta para, para a frente ou de ré', () => {
  const m = semTeclas();
  expect(m.parada).toEqual({ pista: { kmh: 0, andou: 0 }, fora: { kmh: 0, andou: 0 } });
  // de 6 m/s, com 0,5 m/s² de atrito e 0,0021 m/s² de arrasto por (m/s)², a conta dá 11,4 s e
  // 33,5 m até parar; de ré o atrito e o arrasto são os mesmos, no outro sentido
  expect(m.paraFrente).toEqual({ tempo: 11.4, andou: 33.5, kmhDepois: 0, andouDepois: 33.5 });
  expect(m.deRe).toEqual({ tempo: 11.4, andou: -33.5, kmhDepois: 0, andouDepois: -33.5 });
});
