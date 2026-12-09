// Jornada 8: opções do menu com seus limites e atalhos de teclado durante a corrida.
const { test, expect } = require('./suporte/jogo');

const ligados = (j, grupo) => j.page.evaluate(g =>
  [...document.querySelectorAll('#' + g + ' button.on')].map(b => b.textContent), grupo);

test('menu: estado inicial, opções e limite de pilotos', async ({ abrir }) => {
  const j = await abrir({ viewport: { width: 1280, height: 720 } });
  expect(await ligados(j, 'optPlayers')).toEqual(['1 jogador']);
  expect(await ligados(j, 'optAI')).toEqual(['3']);
  expect(await ligados(j, 'optLaps')).toEqual(['3']);
  expect(await ligados(j, 'optClima')).toEqual(['Sol alto']);
  expect(await j.texto('#qual')).toBe('Qualidade: média');
  expect(await j.texto('#ctrlHint')).toBe('W A S D ou setas · C troca a câmera');
  // os três botões de ação ficam numa linha só e a nota da pista cabe na janela, sem rolar
  const caixa = await j.page.evaluate(() => {
    const meio = id => { const r = document.getElementById(id).getBoundingClientRect(); return (r.top + r.bottom) / 2; };
    return { meios: [meio('go'), meio('newTrack'), meio('qual')], notaFundo: document.getElementById('seedNote').getBoundingClientRect().bottom, janela: innerHeight };
  });
  expect(Math.max(...caixa.meios) - Math.min(...caixa.meios)).toBeLessThan(10);
  expect(caixa.notaFundo).toBeLessThanOrEqual(caixa.janela);
  await j.foto('menu.png');

  await j.clicarTexto('optAI', '5');
  await j.clicarTexto('optLaps', '5');
  expect(await ligados(j, 'optAI')).toEqual(['5']);
  expect(await ligados(j, 'optLaps')).toEqual(['5']);

  // 2 jogadores + 5 CPUs passariam de 7 motos: o menu baixa as CPUs para 4
  await j.clicarTexto('optPlayers', '2 jogadores');
  expect(await ligados(j, 'optPlayers')).toEqual(['2 jogadores']);
  expect(await ligados(j, 'optAI')).toEqual([]);
  expect(await j.texto('#ctrlHint')).toBe('P1: W A S D · P2: setas · C e V trocam a câmera');
  await j.largar();
  await j.tecla('F3');
  expect(await j.texto('#diag')).toContain('pilotos 6');
  expect(await j.page.evaluate(() => document.querySelectorAll('.phud').length)).toBe(2);

  // com 1 jogador o teto é 7 motos no total
  await j.tecla('Escape');
  await j.clicarTexto('optPlayers', '1 jogador');
  await j.clicarTexto('optAI', '5');
  await j.largar();
  await j.avancar(4000);
  expect(await j.texto('#posNum')).toMatch(/ de 6$/);

  await j.tecla('Escape');
  await j.clicarTexto('optAI', '0');
  await j.largar();
  await j.avancar(4000);
  expect(await j.texto('#posNum')).toBe('1º de 1');
});

test('menu: sombras, nova pista e atalhos da corrida', async ({ abrir }) => {
  const j = await abrir();
  expect(await j.texto('#qual')).toBe('Qualidade: média');   // janela pequena já começa em média
  for (const t of ['Qualidade: baixa', 'Qualidade: alta', 'Qualidade: média']) {
    await j.clicar('#qual');
    expect(await j.texto('#qual')).toBe(t);
  }

  await j.semear(5);
  const antes = await j.texto('#seedNote');
  await j.clicar('#newTrack');
  await j.page.waitForFunction(() => document.getElementById('loading').classList.contains('hide'), null, { polling: 50 });
  const depois = await j.texto('#seedNote');
  expect(depois).not.toBe(antes);
  expect(depois).toBe('pista #7207 · 993 m · 9 obstáculos');   // com Math.random semeado em 5

  await j.largar();
  await j.baixar('KeyW');
  await j.avancar(6000);
  const veloz = (await j.hud()).kmh;
  expect(veloz).toBeGreaterThan(50);

  await j.tecla('KeyM');
  expect(await j.texto('#toast')).toBe('SOM OFF');
  await j.tecla('KeyM');
  expect(await j.texto('#toast')).toBe('SOM ON');

  await j.tecla('KeyR');                         // volta à pista com 6 m/s
  await j.avancar(20);
  expect((await j.hud()).kmh).toBeLessThan(veloz - 30);

  await j.tecla('F3');
  expect(await j.visivel('#diag')).toBe(true);
  await j.tecla('F3');
  expect(await j.visivel('#diag')).toBe(false);

  await j.tecla('Escape');
  expect(await j.visivel('#menu')).toBe(true);
  expect(await j.visivel('#hud')).toBe(false);
  const parado = await j.hud();
  await j.avancar(2000);
  expect(await j.hud()).toEqual(parado);         // pausado: o relógio da corrida não anda
});
