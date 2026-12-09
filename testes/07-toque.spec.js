// Jornada 7: no celular os botões da tela fazem o papel das teclas.
const { test, expect } = require('./suporte/jogo');

const toque = (j, id, tipo) => j.page.dispatchEvent('#' + id, tipo);

async function correr(abrir, botoes) {
  const j = await abrir({ touch: true, viewport: { width: 640, height: 360 } });
  await j.codigo(4821);
  await j.largar();
  await toque(j, 'tGas', 'touchstart');
  await j.avancar(5000);                        // 3,6 s de contagem + 1,4 s andando
  for (const b of botoes) await toque(j, b, 'touchstart');
  await j.avancar(1500);
  return j;
}

test('em tela de toque o jogo liga os botões e baixa as sombras', async ({ abrir }) => {
  const j = await abrir({ touch: true, viewport: { width: 640, height: 360 } });
  expect(await j.page.evaluate(() => document.body.classList.contains('touch'))).toBe(true);
  expect(await j.texto('#qual')).toBe('Qualidade: média');
  await j.codigo(4821);
  await j.largar();
  expect(await j.visivel('#touch')).toBe(true);
  for (const id of ['tL', 'tR', 'tGas', 'tBrk']) expect(await j.visivel('#' + id), id).toBe(true);
  await j.foto('toque-largada.png');
});

test('gás acelera, freio freia e soltar o botão apaga o destaque', async ({ abrir }) => {
  const j = await abrir({ touch: true, viewport: { width: 640, height: 360 } });
  await j.codigo(4821);
  await j.largar();
  await toque(j, 'tGas', 'touchstart');
  expect(await j.page.evaluate(() => document.getElementById('tGas').classList.contains('on'))).toBe(true);
  await j.avancar(6000);
  const veloz = (await j.hud()).kmh;
  expect(veloz).toBeGreaterThan(50);
  await toque(j, 'tGas', 'touchend');
  await toque(j, 'tBrk', 'touchstart');
  await j.avancar(2000);
  expect((await j.hud()).kmh).toBeLessThan(veloz - 30);
  await toque(j, 'tBrk', 'touchend');
  expect(await j.page.evaluate(() => document.querySelectorAll('.tbtn.on').length)).toBe(0);
});

test('os botões de direção levam a moto para lados opostos', async ({ abrir }) => {
  const esq = await correr(abrir, ['tL']);
  const dir = await correr(abrir, ['tR']);
  const a = await esq.centroDaCor(0xC81E14), b = await dir.centroDaCor(0xC81E14);
  expect(a).not.toBeNull();
  expect(b).not.toBeNull();
  // a pista faz a primeira curva para a direita da tela: seguir o botão direito acompanha a curva
  expect(b.x).toBeLessThan(a.x - 10);
});
