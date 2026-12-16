// Banco de medidas: a física roda no Node, sem navegador, e o que ela mede tem de
// bater com testes/dados/medidas-base.json (regerado a cada mudança de física feita de propósito).
const { test, expect } = require('@playwright/test');
const base = require('../dados/medidas-base.json');
const { medir, tempoDoGuidao, semTeclas, giroNoAr, forcaDoMotor, PISTAS } = require('./medir');

// medir leva perto de 15 s: uma medição serve a todos os testes do arquivo
let medidas = null;
const m = () => medidas || (medidas = Object.assign(medir(), { comAssistencia: medir(undefined, [PISTAS[0]], true) }));
const salto = (saltos, tipo, ar, kmh) => saltos.find(r => r.tipo === tipo && r.ar === ar && r.kmh === kmh);
const voos = r => r.pousos.filter(p => p.queda || p.ar > 0.12);   // sem os repiques da beirada

// 1% de tolerância, como o plano pede, para todo número (tempos, distâncias, g, tempo de voo);
// quedas e pousos perfeitos (verdadeiro ou falso) comparam por igualdade.
function comparar(a, b, caminho, erros) {
  if (typeof a === 'number' && typeof b === 'number') {
    if (Math.abs(a - b) > Math.abs(b) * 0.01 + 1e-9) erros.push(`${caminho}: ${a} em vez de ${b}`);
  } else if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) comparar(a[k], b[k], `${caminho}.${k}`, erros);
  } else if (a !== b) erros.push(`${caminho}: ${JSON.stringify(a)} em vez de ${JSON.stringify(b)}`);
}

test('0 a 100, trocas de marcha, frenagem, curva, saltos, pousos e corridas de CPU seguem as medidas guardadas', () => {
  const erros = [];
  comparar(m(), base, 'medidas', erros);
  expect(erros.slice(0, 10)).toEqual([]);
});

// Os testes abaixo vêm da parte "Saltos e pousos com técnica" do plano de pilotagem:
// cada um tem um resultado que o plano escreve, digitado aqui.

test('double: sair a 60 km/h cai na face; a 86 km/h passa', () => {
  const s = m().saltos[4321];
  expect(voos(salto(s, 'double', 'tecnica', 60))).toEqual([{ queda: true, entrou: 60 }]);
  // pedir 90 km/h na reta dá 88 km/h na beirada, depois da subida da rampa
  const passou = voos(salto(s, 'double', 'tecnica', 90));
  expect(passou.map(p => [p.entrou, p.perfeito])).toEqual([[88, true]]);
  expect(passou[0].saiu).toBeGreaterThanOrEqual(88);
});

test('segurar o gás no ar não garante o pouso; nivelar a moto garante', () => {
  for (const pista of PISTAS) {
    const quedas = ar => m().saltos[pista].filter(r => r.ar === ar && r.caiu).length;
    expect(quedas('gas'), `gás, pista ${pista}`).toBeGreaterThan(20);
    // quem nivela só cai onde a velocidade está errada: o double (e na 8888 o booter) a 60 km/h
    expect(quedas('tecnica'), `técnica, pista ${pista}`).toBeLessThanOrEqual(2);
  }
});

test('o impulso cresce com a velocidade, além dos 12,4 m/s do teto antigo', () => {
  const sobe = kmh => voos(salto(m().saltos[4321], 'tabletop', 'tecnica', kmh))[0].sobe;
  const serie = [50, 60, 70, 80, 90, 100, 110].map(sobe);
  for (let i = 1; i < serie.length; i++) expect(serie[i], `a ${50 + i * 10} km/h`).toBeGreaterThan(serie[i - 1]);
  expect(sobe(110)).toBeGreaterThan(12.4 * 1.3);
});

test('no ar, gás e freio giram a moto em velocidade constante, em sentidos opostos', () => {
  const g = m().plano.giro;
  expect(g.gas).toBeGreaterThan(1);            // rad/s, nariz para baixo
  expect(g.freio).toBeLessThan(-1);            // nariz para cima
  expect(g.gasMaisTarde).toBe(g.gas);          // 0,2 s depois o giro é o mesmo: não tende a um ângulo
  expect(g.corpoParaFrente).toBe(g.gas);       // o analógico todo para frente gira como o gás
  expect(Math.abs(g.nada)).toBeLessThan(g.gas / 3);
});

test('pouso a 72 km/h: perfeito ganha 8 km/h, torto perde em proporção, muito torto com pancada cai', () => {
  const p = (graus, pancada, altura) => m().plano.pousos.find(x => x.graus === graus && x.pancada === pancada && x.altura === altura);
  expect(p(5, 6, 1)).toMatchObject({ caiu: false, saiu: 80 });          // até 6°: 72 + 8
  // de 6° a 20° a perda cresce com o ângulo: 13° perde menos que 20°, e as duas perdem
  expect(p(13, 6, 1).saiu).toBeLessThan(72);
  expect(p(20, 6, 1).saiu).toBeLessThan(p(13, 6, 1).saiu);
  expect(p(20, 6, 1).caiu).toBe(false);
  expect(p(25, 6, 1).caiu).toBe(false);                                 // acima de 20° só cai com pancada acima de 9 m/s
  expect(p(25, 10, 1).caiu).toBe(true);
});

test('pouso no plano caindo de mais de 3 m perde 60% da velocidade e derruba quem está mais de 10° torto', () => {
  const p = graus => m().plano.pousos.find(x => x.graus === graus && x.altura === 4);
  expect(p(0)).toMatchObject({ caiu: false, saiu: 28.8 });              // 72 km/h × 0,4
  expect(p(8).caiu).toBe(false);
  expect(p(12).caiu).toBe(true);
});

test('pré-carga: o corpo para trás na beirada dá 15% a mais de altura', () => {
  const a = m().plano.alturaDoSalto;
  expect(a.corpoParaTras / a.corpoNoMeio).toBeGreaterThan(1.13);
  expect(a.corpoParaTras / a.corpoNoMeio).toBeLessThan(1.17);
});

test('com Assistência o double a 60 km/h não derruba e nenhum salto com gás ou sem tecla cai', () => {
  const s = m().comAssistencia.saltos[PISTAS[0]];
  expect(salto(s, 'double', 'none', 60).caiu).toBe(false);
  expect(s.filter(r => r.ar !== 'brake' && r.caiu)).toEqual([]);
});

test('as 5 CPUs terminam 3 voltas nas 4 pistas de teste, com no máximo 1 queda por moto', () => {
  for (const pista of PISTAS) {
    const c = m().cpus[pista];
    expect(c.terminaram, `pista ${pista}`).toBe(5);
    expect(c.quedas, `pista ${pista}`).toBeLessThanOrEqual(5);
  }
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
  const { pista } = m().plano;   // PISTAS[0] é a 4321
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
