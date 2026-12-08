// Jornada 5: 2 jogadores na mesma tela. P1 usa W A S D, P2 usa as setas.
const { test, expect } = require('./suporte/jogo');

const painel = (j, i) => j.page.evaluate(i => {
  const p = document.querySelectorAll('.phud')[i];
  const k = n => p.querySelector('[data-k=' + n + ']').textContent;
  return { nome: p.querySelector('.tag').textContent, pos: k('pos'), volta: k('lap'), tempo: k('time'), kmh: +k('spd') };
}, i);

test('tela dividida: painéis, teclas de cada jogador e foto', async ({ abrir }) => {
  const j = await abrir();
  await j.codigo(4821);
  await j.clicarTexto('optPlayers', '2 jogadores');
  expect(await j.texto('#ctrlHint')).toBe('P1: W A S D · P2: setas · C e V trocam a câmera');
  await j.largar();

  expect(await j.page.evaluate(() => document.body.classList.contains('split'))).toBe(true);
  expect(await j.page.locator('.phud').count()).toBe(2);
  for (const sel of ['#timing', '#plate', '#mapwrap', '#keys']) expect(await j.visivel(sel), sel).toBe(false);
  expect((await painel(j, 0)).nome).toBe('P1');
  expect((await painel(j, 1)).nome).toBe('P2');

  await j.baixar('KeyW');                       // só o P1 acelera
  await j.avancar(6000);
  const p1 = await painel(j, 0), p2 = await painel(j, 1);
  expect(p1.kmh).toBeGreaterThan(40);
  expect(p2.kmh).toBeLessThan(p1.kmh / 2);       // P2 só rola ladeira abaixo
  expect(p1.tempo).not.toBe('0:00.00');

  await j.soltar('KeyW');
  await j.baixar('ArrowUp');                    // agora só o P2
  await j.avancar(6000);
  const depois2 = await painel(j, 1);
  expect(depois2.kmh).toBeGreaterThan(40);
  expect(depois2.kmh).toBeGreaterThan(p2.kmh + 20);
  expect((await painel(j, 0)).kmh).toBeLessThan(p1.kmh);
  await j.foto('tela-dividida.png');
});
