// Contato entre motos (plano de pilotagem, parte D): a física roda no Node com duas motos
// num chão plano. Cada moto é uma cápsula de 2,1 m por 0,8 m; encostar de lado empurra as
// duas e tira 5% da velocidade; bater por trás com mais de 25 km/h de diferença derruba
// quem bate; nos 3 primeiros segundos depois da largada ninguém cai por contato; uma moto
// que vem pela rede fica onde a rede disse e só a moto deste computador sai do lugar.
const { test, expect } = require('@playwright/test');
const { carregar, novoPiloto } = require('./carregar');

const LARGURA = 0.8;      // m, do plano
const COMPRIMENTO = 2.1;  // m, do plano

// duas motos apontadas para +z num chão plano de terra batida; x é o lado, z é a frente
function cena(a, b) {
  const A = carregar();
  A.setSeed(4321); A.buildTrackData(); A.buildBuckets(); A.buildHeightmap();
  A.H.fill(0); A.M.fill(1);
  const motos = [a, b].map(m => {
    const rd = novoPiloto(A);
    rd.pos.set(m.x, 0, m.z); rd.speed = m.kmh / 3.6; rd.remoto = !!m.remoto;
    return rd;
  });
  const andar = s => { for (let n = 0; n < Math.round(s * 60); n++) A.passoDeFisica(1 / 60, motos); };
  return { A, motos, andar };
}

test('encostar de lado afasta as duas motos até caberem lado a lado e tira 5% da velocidade de cada uma', () => {
  const { motos: [a, b], andar } = cena({ x: 0, z: 0, kmh: 72 }, { x: 0.5, z: 0, kmh: 72 });
  andar(0.05);
  expect(b.pos.x - a.pos.x).toBeGreaterThanOrEqual(LARGURA - 1e-6);
  expect(a.pos.x).toBeCloseTo(-0.15, 3);        // os 0,3 m de sobreposição saem metade de cada moto
  expect(b.pos.x).toBeCloseTo(0.65, 3);
  // 72 km/h menos 5% são 68,4; atrito e arrasto tiram perto de 0,25 km/h em 0,05 s
  expect(a.speed * 3.6).toBeGreaterThan(68.0); expect(a.speed * 3.6).toBeLessThan(68.4);
  expect(b.speed * 3.6).toBeGreaterThan(68.0); expect(b.speed * 3.6).toBeLessThan(68.4);
  expect(a.crashed || b.crashed).toBe(false);
});

test('bater por trás com 30 km/h de diferença derruba quem bate, não quem vai na frente', () => {
  const { motos: [tras, frente], andar } = cena({ x: 0, z: 0, kmh: 70 }, { x: 0, z: 4, kmh: 40 });
  andar(0.5);
  expect(tras.crashed).toBe(true);
  expect(frente.crashed).toBe(false);
});

test('chegar por trás com 20 km/h de diferença não derruba nem atravessa a moto da frente', () => {
  const { motos: [tras, frente], andar } = cena({ x: 0, z: 0, kmh: 60 }, { x: 0, z: 4, kmh: 40 });
  andar(1);
  expect(tras.crashed || frente.crashed).toBe(false);
  expect(frente.pos.z - tras.pos.z).toBeGreaterThanOrEqual(COMPRIMENTO - 1e-6);
});

test('nos 3 primeiros segundos depois da largada, bater por trás com 30 km/h de diferença não derruba', () => {
  const { A, motos: [tras, frente], andar } = cena({ x: 0, z: 0, kmh: 70 }, { x: 0, z: 4, kmh: 40 });
  A.RACE.since = 2.4;
  andar(0.5);
  expect(tras.crashed || frente.crashed).toBe(false);
  expect(frente.pos.z - tras.pos.z).toBeGreaterThanOrEqual(COMPRIMENTO - 1e-6);
});

test('moto que vem pela rede não sai do lugar: a deste computador se afasta sozinha', () => {
  const { motos: [minha, remota], andar } = cena({ x: 0, z: 0, kmh: 0 }, { x: 0.5, z: 0, kmh: 0, remoto: true });
  andar(0.05);
  expect(remota.pos.x).toBe(0.5);
  expect(minha.pos.x).toBeCloseTo(-0.3, 3);     // 0,5 − 0,8: sai a sobreposição inteira
});
