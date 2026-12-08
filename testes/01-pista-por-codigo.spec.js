// Jornada 1: o código da pista decide o traçado. O mesmo código dá a mesma pista
// (nota do menu e minimapa) e um código inválido é recusado.
const { test, expect } = require('./suporte/jogo');

const PISTAS = [
  { codigo: 1234, nota: 'pista #1234 · 984 m · 12 obstáculos' },
  { codigo: 4821, nota: 'pista #4821 · 990 m · 10 obstáculos' },
  { codigo: 9000, nota: 'pista #9000 · 984 m · 11 obstáculos' },
];

async function minimapaDaLargada(j) {
  await j.largar();
  await j.avancar(200);
  return j.mapaPng();
}

test('cada código gera a sua pista, e o mesmo código a mesma pista', async ({ abrir }) => {
  const j = await abrir();
  const mapas = {};
  for (const p of PISTAS) {
    await j.codigo(p.codigo);
    expect(await j.texto('#seedNote')).toBe(p.nota);
    expect(await j.page.inputValue('#seedInput')).toBe(String(p.codigo));
    mapas[p.codigo] = await minimapaDaLargada(j);
    expect(mapas[p.codigo]).toMatchSnapshot('minimapa-' + p.codigo + '.png');
    await j.tecla('Escape');
  }
  expect(mapas[1234].equals(mapas[4821])).toBe(false);
  expect(mapas[4821].equals(mapas[9000])).toBe(false);

  await j.codigo(4821);
  expect(await j.texto('#seedNote')).toBe(PISTAS[1].nota);
  expect((await minimapaDaLargada(j)).equals(mapas[4821])).toBe(true);
});

test('código inválido é recusado e a pista continua a mesma', async ({ abrir }) => {
  const j = await abrir();
  await j.codigo(4821);
  for (const ruim of ['0', '-5', 'abc', '']) {
    await j.page.evaluate(v => { document.getElementById('seedInput').value = v; }, ruim);
    await j.clicar('#seedGo');
    expect(await j.texto('#toast')).toBe('CÓDIGO INVÁLIDO');
    expect(await j.texto('#seedNote')).toBe(PISTAS[1].nota);
    await j.page.evaluate(() => { document.getElementById('toast').textContent = ''; });
  }
});
