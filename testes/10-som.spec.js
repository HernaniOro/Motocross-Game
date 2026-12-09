// Jornada 10: o som. Motor de amostras gravadas trocadas pelo giro, motos de outros pilotos
// com som posicional, e os sons de pouso, torrões, vento e público.
// Mesma corrida da jornada 3 (P1 + 3 CPUs, pista 4821). O áudio é o grafo de mentira de suporte/pagina.js:
// ele diz qual amostra cada fonte toca, a que velocidade e com que volume até a saída.
const { test, expect } = require('./suporte/jogo');
const teclas = require('./dados/p1-teclas.json');

const AMOSTRAS = ['motor0', 'motor1', 'motor2', 'motor3', 'motor4', 'motor5', 'vento', 'publico'];
const audiveis = som => som.loops.filter(l => l.volume > 0.005);
const doJogador = som => audiveis(som).filter(l => l.pos === null && l.nome.startsWith('motor'));
const das = (som, nome) => som.loops.find(l => l.nome === nome && l.pos === null);

async function largarComTeclas(abrir) {
  const j = await abrir();
  await j.codigo(4821);
  await j.largar();
  await j.reproduzir(teclas);
  return j;
}
const posicoesDasCPUs = j => j.page.evaluate(() => riders.slice(1).map(r => [r.pos.x, r.pos.z]));

test('som: motor de amostras que troca pelo giro, vento e público', async ({ abrir }) => {
  const j = await largarComTeclas(abrir);

  await j.avancar(1000);                       // parado no portão
  let som = await j.som();
  expect(som.loops.every(l => AMOSTRAS.includes(l.nome))).toBe(true);
  expect(doJogador(som).map(l => l.nome)).toEqual(['motor0']);   // só o loop grave de marcha lenta
  const lento = das(som, 'motor0');
  expect(lento.taxa).toBeLessThan(1);
  expect(das(som, 'vento').volume).toBe(0);
  expect(das(som, 'publico').volume).toBeGreaterThan(0.3);        // na reta de largada, com a torcida

  await j.avancar(3000);                       // 4 s: em disparada
  som = await j.som();
  const ligeiro = doJogador(som);
  expect(ligeiro.map(l => l.nome)).toEqual(['motor5']);
  expect(ligeiro[0].taxa).toBeGreaterThan(lento.taxa + 0.5);
  expect(das(som, 'vento').volume).toBeGreaterThan(0.1);

  await j.avancar(6000);                       // 10 s: no outro lado da pista
  som = await j.som();
  expect(das(som, 'publico').volume).toBeLessThan(0.1);
});

test('som: cada moto de CPU toca da sua posição e o ouvinte segue a câmera do jogador', async ({ abrir }) => {
  const j = await largarComTeclas(abrir);
  await j.avancar(4000);

  const som = await j.som();
  const cpus = som.loops.filter(l => l.pos && l.volume > 0.005);
  const alvo = await posicoesDasCPUs(j);
  expect(alvo).toHaveLength(3);
  for (const [x, z] of alvo) {
    const nele = cpus.filter(l => Math.abs(l.pos[0] - x) < 0.01 && Math.abs(l.pos[2] - z) < 0.01);
    expect(nele.length, 'camadas audíveis da moto em ' + x.toFixed(1) + ',' + z.toFixed(1)).toBeGreaterThan(0);
  }
  const cam = await j.page.evaluate(() => [cams[0].position.x, cams[0].position.y, cams[0].position.z]);
  const o = som.ouvinte;
  expect([o.positionX.value, o.positionY.value, o.positionZ.value]).toEqual(cam);
});

test('som: moto de CPU longe fica muda e nova largada não deixa motores velhos tocando', async ({ abrir }) => {
  const j = await largarComTeclas(abrir);
  await j.avancar(4000);

  let som = await j.som();
  expect(som.loops.length).toBe(6 + 2 + 6 * 3);   // motor do jogador, vento, público, 3 CPUs
  const antes = som.loops.filter(l => l.pos && l.volume > 0.005).length;
  expect(antes).toBeGreaterThan(0);

  // chama o som direto: um quadro de física devolveria as motos de volta à pista
  await j.page.evaluate(() => { riders.slice(1).forEach(r => { r.pos.x += 5000; }); engineSound(0); });
  som = await j.som();
  expect(som.loops.filter(l => l.pos && l.volume > 0.005)).toEqual([]);

  await j.tecla('Escape');
  await j.largar();
  await j.avancar(500);
  expect((await j.som()).loops.length).toBe(6 + 2 + 6 * 3);
});

test('som: pouso e torrões tocam do jogador, com volume pelo impacto, e M cala tudo', async ({ abrir }) => {
  const j = await largarComTeclas(abrir);
  await j.avancar(20000);                      // voando em 20 s, igual à jornada 3
  expect(await j.visivel('#airbox')).toBe(true);
  let tiros = (await j.som()).tiros;
  expect(tiros.some(t => t.nome === 'torrao' && t.pos === null)).toBe(true);
  const pousosAntes = tiros.filter(t => t.nome === 'pouso' && t.pos === null).length;

  await j.avancar(1500);                       // o pouso desse salto
  tiros = (await j.som()).tiros;
  const pousos = tiros.filter(t => t.nome === 'pouso' && t.pos === null);
  expect(pousos.length).toBeGreaterThan(pousosAntes);
  const ultimo = pousos[pousos.length - 1];
  expect(ultimo.volume).toBeGreaterThan(0.15);
  expect(ultimo.volume).toBeLessThanOrEqual(1);

  await j.tecla('KeyM');
  expect(await j.texto('#toast')).toBe('SOM OFF');
  const n = tiros.length;
  await j.avancar(2000);
  const mudo = await j.som();
  expect(audiveis(mudo)).toEqual([]);
  expect(mudo.tiros.length).toBe(n);

  await j.tecla('KeyM');
  await j.avancar(500);
  expect(audiveis(await j.som()).length).toBeGreaterThan(0);
});

test('som: pausa cala motor, vento e público', async ({ abrir }) => {
  const j = await largarComTeclas(abrir);
  await j.avancar(4000);
  expect(audiveis(await j.som()).length).toBeGreaterThan(0);
  await j.tecla('Escape');
  expect(audiveis(await j.som())).toEqual([]);
});
