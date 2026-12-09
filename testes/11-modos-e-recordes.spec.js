// Jornada 11: a linha Modo do menu e o recorde de volta de cada pista, guardado no navegador.
// Fonte: plano dos modos, parte 1 (Corrida continua o modo padrão; recorde por código de pista).
const { test, expect } = require('./suporte/jogo');
const teclas = require('./dados/p1-teclas.json');

const ligados = (j, grupo) => j.page.evaluate(g =>
  [...document.querySelectorAll('#' + g + ' button.on')].map(b => b.textContent), grupo);

async function correr(j) {
  await j.codigo(4821);
  await j.clicarTexto('optLaps', '2');
  await j.largar();
  await j.reproduzir(teclas);
  await j.avancar(90000);
  expect(await j.visivel('#results')).toBe(true);
}
const aviso = j => j.page.evaluate(() => {
  const e = document.getElementById('resRecorde');
  return getComputedStyle(e).display !== 'none';
});
const voltarAoMenu = j => j.clicar('#resMenu');

test('menu: Modo começa em Corrida e mostra as opções da corrida', async ({ abrir }) => {
  const j = await abrir({ viewport: { width: 1280, height: 720 } });
  expect(await ligados(j, 'optModo')).toEqual(['Corrida']);
  expect(await j.page.evaluate(() => !document.getElementById('optLaps').closest('.optrow').hidden)).toBe(true);
  expect(await j.visivel('#optLaps')).toBe(true);
  expect(await j.texto('#recordeNota')).toBe('');
});

test('recorde: NOVO RECORDE na 1ª corrida, sobrevive a recarregar e não repete com tempo igual', async ({ abrir }) => {
  const j = await abrir();
  await correr(j);
  expect(await aviso(j)).toBe(true);
  await voltarAoMenu(j);
  expect(await j.texto('#recordeNota')).toBe('seu recorde nesta pista: 0:37.64');

  await j.page.reload();
  await j.esperarCarga();
  await j.codigo(4821);
  expect(await j.texto('#recordeNota')).toBe('seu recorde nesta pista: 0:37.64');
  await j.codigo(1871);
  expect(await j.texto('#recordeNota')).toBe('');

  await correr(j);                              // mesma corrida, mesmo tempo: não bate o recorde
  expect(await aviso(j)).toBe(false);
  await voltarAoMenu(j);
  expect(await j.texto('#recordeNota')).toBe('seu recorde nesta pista: 0:37.64');
});

test('recorde: um tempo pior não substitui o guardado', async ({ abrir }) => {
  const j = await abrir();
  await j.page.evaluate(() => localStorage.setItem('dirtline',
    JSON.stringify({ v: 1, recordes: { 4821: 30.5 }, progresso: {} })));
  await correr(j);
  expect(await aviso(j)).toBe(false);
  await voltarAoMenu(j);
  expect(await j.texto('#recordeNota')).toBe('seu recorde nesta pista: 0:30.50');
});

test('janela anônima e dados ruins: o jogo corre sem recorde e sem erro', async ({ abrir }) => {
  const j = await abrir();
  await j.page.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new DOMException('bloqueado', 'SecurityError'); };
    Storage.prototype.setItem = () => { throw new DOMException('bloqueado', 'SecurityError'); };
  });
  await j.page.reload();
  await j.esperarCarga();
  await correr(j);
  expect(await aviso(j)).toBe(false);
  await voltarAoMenu(j);
  expect(await j.texto('#recordeNota')).toBe('');
});

test('dados corrompidos ou de outra versão são ignorados', async ({ abrir }) => {
  const j = await abrir();
  for (const ruim of ['{quebrado', JSON.stringify({ v: 2, recordes: { 4821: 1 }, progresso: {} }), '[]']) {
    await j.page.evaluate(v => localStorage.setItem('dirtline', v), ruim);
    await j.page.reload();
    await j.esperarCarga();
    await j.codigo(4821);
    expect(await j.texto('#recordeNota')).toBe('');
  }
  await correr(j);
  expect(await aviso(j)).toBe(true);
});

test('um salvo de versão mais nova não é sobrescrito', async ({ abrir }) => {
  const j = await abrir();
  const novo = JSON.stringify({ v: 2, recordes: { 4821: 99 }, modos: 'futuro' });
  await j.page.evaluate(v => localStorage.setItem('dirtline', v), novo);
  await correr(j);
  expect(await aviso(j)).toBe(false);
  expect(await j.page.evaluate(() => localStorage.getItem('dirtline'))).toBe(novo);
});

// A moto só anda de ré quando o atrito e o arrasto, que ignoram o sentido da velocidade,
// a empurram para trás; um teste por teclas dependeria disso, que a física nova deve mudar.
// Por isso a moto é posta antes e depois da linha.
test('volta com passagem de ré pela linha não vira recorde', async ({ abrir }) => {
  const j = await abrir();
  await j.page.evaluate(() => localStorage.setItem('dirtline',
    JSON.stringify({ v: 1, recordes: { 4821: 30.5 }, progresso: {} })));
  await j.codigo(4821);
  await j.largar();
  await j.avancar(4500);
  const por = (i) => j.page.evaluate(i => {
    const p = P[(i + SAMP) % SAMP];
    S.pos.set(p.x, terrainH(p.x, p.z), p.z);
  }, i);
  await j.page.evaluate(() => { S.crossings = 2; });
  await por(40); await j.avancar(50);           // depois da linha
  await por(-40); await j.avancar(50);          // de volta antes dela: de ré
  await por(40); await j.avancar(50);           // à frente de novo: cruza a linha com poucos segundos de volta
  await j.tecla('Escape');
  expect(await j.texto('#recordeNota')).toBe('seu recorde nesta pista: 0:30.50');
});
