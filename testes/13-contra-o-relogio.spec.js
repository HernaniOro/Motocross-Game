// Jornada 13: modo Contra o relógio. Um jogador sozinho, o fantasma da melhor volta da pista,
// a diferença ao vivo no painel e a Pista do dia.
// Fonte: plano dos modos, parte 3 (um jogador, sem CPUs, voltas sem limite até Esc; fantasma
// translúcido da melhor volta; diferença verde se à frente; até cerca de 15 KB por pista e os
// 40 mais recentes; Pista do dia pela data local; só no jogo local).
const { test, expect } = require('./suporte/jogo');
const { Relay } = require('./suporte/relay');
const teclas = require('./dados/p1-teclas-relogio.json');

const VERMELHO_P1 = 0xC81E14, AZUL_FANTASMA = 0x9BD8FF;
// As teclas gravadas no contra o relógio fazem duas voltas na pista 4821: 0:41.96 e depois 0:41.82.
// A largada leva 3,6 s e a moto cruza a linha 0,82 s depois; a 1ª volta fecha no quadro 2785.
// Logo depois o jogador solta tudo e segura o freio: a moto freia e não fecha outra volta.
const SO_A_PRIMEIRA_VOLTA = teclas.filter(([quadro]) => quadro < 2800)
  .concat(['KeyW', 'KeyA', 'KeyD'].map(c => [2800, 0, c]), [[2800, 1, 'KeyS']]);

const painel = j => j.page.evaluate(() => {
  const t = id => document.getElementById(id).textContent;
  const [m, s] = t('curTime').split(':');
  return { volta: t('lapNum'), tempo: +m * 60 + +s, dif: t('fantDelta'),
    lado: document.getElementById('fantDelta').className, recorde: t('recTime') };
});
// avança até o cronômetro da volta `volta` marcar `seg`
async function ate(j, volta, seg) {
  for (;;) {
    const p = await painel(j);
    if (+p.volta > volta) throw new Error('a volta ' + volta + ' acabou antes de ' + seg + ' s');
    if (+p.volta === volta && p.tempo >= seg) return p;
    await j.avancar(+p.volta === volta ? Math.max(17, (seg - p.tempo) * 1000) : 100);
  }
}
async function entrar(j, lista) {
  await j.codigo(4821);
  await j.clicarTexto('optModo', 'Contra o relógio');
  await j.largar();
  await j.reproduzir(lista);
}
// o elemento ocupa espaço na página (nem ele nem a linha dele estão escondidos)
const naTela = (j, id) => j.page.evaluate(i => document.getElementById(i).getClientRects().length > 0, id);
const numero = dif => +dif.replace('−', '-');
const guardado = j => j.page.evaluate(() => JSON.parse(localStorage.getItem('dirtline')));
// um fantasma guardado mínimo: duas amostras
const fantasmaCurto = (t, n) => ({ t, p: 1, d: 'A'.repeat(30), n });

test('menu: o modo troca as opções, corre com 1 moto e devolve a corrida como estava', async ({ abrir }) => {
  const j = await abrir({ viewport: { width: 1280, height: 720 } });
  const linha = id => j.page.evaluate(i => !document.getElementById(i).closest('.optrow').hidden, id);
  await j.clicarTexto('optPlayers', '2 jogadores');
  await j.clicarTexto('optModo', 'Contra o relógio');
  expect(await linha('optClima')).toBe(true);
  expect(await linha('diaGo')).toBe(true);
  for (const id of ['optPlayers', 'optAI', 'optLaps', 'btnCriar']) expect(await linha(id), id).toBe(false);
  expect(await j.texto('#ctrlHint')).toBe('W A S D ou setas · C troca a câmera');

  await j.largar();
  await j.tecla('F3');
  expect(await j.texto('#diag')).toContain('pilotos 1');
  expect(await j.page.evaluate(() => document.querySelectorAll('.phud').length)).toBe(0);
  expect(await naTela(j, 'fantDelta')).toBe(true);
  expect(await naTela(j, 'recTime')).toBe(true);
  expect(await naTela(j, 'posNum')).toBe(false);
  expect(await naTela(j, 'bestTime')).toBe(false);
  expect(await painel(j)).toMatchObject({ volta: '1', dif: '--', recorde: '--:--.--' });

  await j.tecla('Escape');
  await j.clicarTexto('optModo', 'Corrida');
  expect(await linha('optPlayers')).toBe(true);
  expect(await linha('diaGo')).toBe(false);
  await j.largar();
  await j.avancar(600);                                        // o quadro de diagnóstico se refaz a cada 0,5 s
  expect(await naTela(j, 'fantDelta')).toBe(false);
  expect(await j.texto('#diag')).toContain('pilotos 5');       // 2 jogadores + 3 CPUs, como no menu
  expect(await j.page.evaluate(() => document.querySelectorAll('.phud').length)).toBe(2);
});

test('fantasma: a 1ª volta volta na 2ª pelo mesmo traçado, sobrevive a recarregar e a diferença tem o sinal certo', async ({ abrir }) => {
  const j = await abrir({ viewport: { width: 1280, height: 720 } });
  await entrar(j, SO_A_PRIMEIRA_VOLTA);

  // volta 1: sem fantasma; guarda onde a seta do jogador estava em três instantes
  const instantes = [8, 19, 31];
  const tracado = [];
  for (const seg of instantes) {
    expect((await ate(j, 1, seg)).dif).toBe('--');
    expect(await j.centroDaCor(AZUL_FANTASMA)).toBe(null);
    tracado.push(await j.centroDaCor(VERMELHO_P1));
  }

  // volta 2: o jogador solta tudo depois da linha e o fantasma segue sozinho
  const p = await ate(j, 2, 1.6);
  expect(p.recorde).toBe('0:41.96');
  expect(p.lado).toBe('atras');
  expect(p.dif).toMatch(/^\+\d+\.\d\d$/);
  await j.foto('fantasma-a-frente.png');
  for (const [i, seg] of instantes.entries()) {
    await ate(j, 2, seg);
    const f = await j.centroDaCor(AZUL_FANTASMA);
    expect(Math.hypot(f.x - tracado[i].x, f.y - tracado[i].y), 'fantasma aos ' + seg + ' s').toBeLessThan(1.5);
  }
  // depois do tempo da volta gravada o fantasma some, e a diferença continua contando
  expect(await j.centroDaCor(AZUL_FANTASMA)).not.toBe(null);
  const fim = await ate(j, 2, 42.4);
  expect(await j.centroDaCor(AZUL_FANTASMA)).toBe(null);
  expect(fim.lado).toBe('atras');

  await j.tecla('Escape');
  expect(await j.texto('#recordeNota')).toBe('seu recorde nesta pista: 0:41.96');
  expect((await guardado(j)).fantasmas[4821].d.length).toBeLessThanOrEqual(15000);

  // recarregada, a página traz fantasma e recorde; as mesmas teclas andam junto com ele
  await j.page.reload();
  await j.esperarCarga();
  await entrar(j, teclas);
  const junto = await ate(j, 1, 19);
  expect(junto.recorde).toBe('0:41.96');
  expect(Math.abs(numero(junto.dif))).toBeLessThan(0.05);
  // a 2ª volta das teclas é 0,14 s mais rápida que o fantasma: perto do fim, verde e negativa
  const frente = await ate(j, 2, 41.4);
  expect(frente.lado).toBe('frente');
  expect(numero(frente.dif)).toBeGreaterThan(-0.22);
  expect(numero(frente.dif)).toBeLessThan(-0.06);
  expect((await ate(j, 3, 0.1)).recorde).toBe('0:41.82');
  expect((await guardado(j)).fantasmas[4821].t).toBeCloseTo(41.82, 2);
});

test('uma volta mais lenta não troca o fantasma guardado', async ({ abrir }) => {
  const j = await abrir();
  await j.page.evaluate(f => localStorage.setItem('dirtline',
    JSON.stringify({ v: 1, recordes: { 4821: 30.5 }, progresso: {}, fantasmas: { 4821: f } })), fantasmaCurto(30.5, 1));
  await entrar(j, SO_A_PRIMEIRA_VOLTA);
  expect((await ate(j, 2, 0.5)).recorde).toBe('0:30.50');
  expect((await guardado(j)).fantasmas[4821]).toEqual(fantasmaCurto(30.5, 1));
});

test('só os fantasmas das 40 pistas mais recentes ficam guardados', async ({ abrir }) => {
  const j = await abrir();
  const antes = {};
  for (let n = 1; n <= 40; n++) antes[1000 + n] = fantasmaCurto(40, n);
  await j.page.evaluate(f => localStorage.setItem('dirtline',
    JSON.stringify({ v: 1, recordes: {}, progresso: {}, fantasmas: f })), antes);
  await entrar(j, SO_A_PRIMEIRA_VOLTA);
  await ate(j, 2, 0.5);
  const pistas = Object.keys((await guardado(j)).fantasmas);
  expect(pistas).toHaveLength(40);
  expect(pistas).toContain('4821');
  expect(pistas).not.toContain('1001');                         // o mais antigo saiu
  expect(pistas).toContain('1002');
});

test('janela anônima: o fantasma vale enquanto a aba está aberta, sem erro', async ({ abrir }) => {
  const j = await abrir();
  await j.page.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new DOMException('bloqueado', 'SecurityError'); };
    Storage.prototype.setItem = () => { throw new DOMException('bloqueado', 'SecurityError'); };
  });
  await j.page.reload();
  await j.esperarCarga();
  await entrar(j, SO_A_PRIMEIRA_VOLTA);
  expect((await ate(j, 1, 19)).dif).toBe('--');
  const p = await ate(j, 2, 3);
  expect(p.recorde).toBe('0:41.96');
  expect(p.lado).toBe('atras');
  expect(await j.centroDaCor(AZUL_FANTASMA)).not.toBe(null);
});

test('Pista do dia: a data local vira o código e o tempo é copiado para compartilhar', async ({ abrir }) => {
  const j = await abrir({ viewport: { width: 1280, height: 720 } });
  // 7 de dezembro de 2026, 23:30 em São Paulo: em UTC já é dia 8
  await j.page.addInitScript(() => {
    const Real = Date, fixo = new Real(2026, 11, 7, 23, 30).getTime();
    window.Date = class extends Real {
      constructor(...a) { if (a.length) super(...a); else super(fixo); }
      static now() { return fixo; }
    };
    window.__copiado = [];
    navigator.clipboard.writeText = txt => { window.__copiado.push(txt); return Promise.resolve(); };
  });
  await j.page.reload();
  await j.esperarCarga();
  await j.clicarTexto('optModo', 'Contra o relógio');
  expect(await j.texto('#diaNota')).toBe('A pista de hoje é a #20261207, a mesma para todos.');

  await j.semear(9200);
  await j.clicar('#diaGo');
  await j.page.waitForFunction(() => document.getElementById('loading').classList.contains('hide')
    && document.getElementById('seedNote').textContent.startsWith('pista #20261207 '), null, { polling: 50 });
  expect(await j.page.inputValue('#seedInput')).toBe('20261207');

  await j.clicar('#diaCopiar');
  expect(await j.texto('#diaNota')).toBe('Faça uma volta na pista de hoje antes de copiar o tempo.');
  expect(await j.page.evaluate(() => window.__copiado)).toEqual([]);

  await j.page.evaluate(() => localStorage.setItem('dirtline',
    JSON.stringify({ v: 1, recordes: { 20261207: 36.17 }, progresso: {} })));
  await j.clicar('#diaCopiar');
  await expect.poll(() => j.texto('#diaNota')).toBe('Copiado: Pista do dia 20261207: 0:36.17');
  expect(await j.page.evaluate(() => window.__copiado)).toEqual(['Pista do dia 20261207: 0:36.17']);
  await j.foto('menu-contra-o-relogio.png');
});

test('dentro de uma sala online o modo não pode ser escolhido', async ({ abrir }) => {
  const relay = new Relay();
  const j = await abrir({ peer: 'falso', relay });
  await j.clicar('#btnCriar');
  await relay.quieto();
  await j.clicarTexto('optModo', 'Contra o relógio');
  expect(await j.texto('#netStatus')).toBe('Contra o relógio é só no jogo local: saia da sala para escolher');
  expect(await j.page.textContent('#optModo .on')).toBe('Corrida');
  expect(await j.visivel('#btnCriar')).toBe(true);
});
