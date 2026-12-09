// Jornada 9: o que o jogo faz quando o 3D falha — contexto perdido e devolvido,
// erros de desenho em sequência, quadros lentos e rede que não carregou.
const { test, expect } = require('./suporte/jogo');

async function emCorrida(abrir, opcoes) {
  const j = await abrir(opcoes);
  await j.codigo(4821);
  await j.largar();
  await j.baixar('KeyW');
  await j.avancar(6000);
  return j;
}

const falha = j => j.page.evaluate(() => ({
  visivel: document.getElementById('fault').classList.contains('on'),
  titulo: document.getElementById('faultTitle').textContent,
  msg: document.getElementById('faultMsg').textContent,
  codigo: document.getElementById('faultCode').textContent,
}));

const perdaDeContexto = (j, acao) => j.page.evaluate(a => {
  const cv = document.getElementById('c');
  const gl = cv.getContext('webgl2') || cv.getContext('webgl');
  // com o contexto perdido getExtension devolve null: guarda a extensão na ida
  window.__perda = window.__perda || gl.getExtension('WEBGL_lose_context');
  window.__perda[a]();
}, acao);

test('contexto 3D perdido congela a corrida, mostra a falha e volta ao restaurar', async ({ abrir }) => {
  const j = await emCorrida(abrir);
  const antes = await j.hud();
  await perdaDeContexto(j, 'loseContext');
  await j.page.waitForFunction(() => document.getElementById('fault').classList.contains('on'), null, { polling: 50 });
  const f = await falha(j);
  expect(f.titulo).toBe('O 3D parou');
  expect(f.codigo).toBe('webglcontextlost');
  expect(f.msg).toContain('A placa de vídeo derrubou o contexto 3D');
  await j.avancar(3000);
  expect(await j.hud()).toEqual(antes);          // sem contexto o jogo não avança
  await j.foto('falha-contexto-perdido.png');

  await perdaDeContexto(j, 'restoreContext');
  await j.page.waitForFunction(() => document.getElementById('faultTitle').textContent === 'Recuperado', null, { polling: 50 });
  expect((await falha(j)).msg).toBe('O contexto 3D voltou. É só continuar.');
  await j.clicar('#faultRetry');
  expect((await falha(j)).visivel).toBe(false);
  await j.avancar(2000);
  expect((await j.hud()).volta).not.toBe(antes.volta);
});

test('três erros de desenho seguidos se recuperam; quatro derrubam o loop', async ({ abrir }) => {
  const j = await emCorrida(abrir);
  const veloz = (await j.hud()).kmh;
  expect(veloz).toBeGreaterThan(60);

  await j.page.evaluate(() => { window.__falhas = 3; });
  await j.avancar(100);                          // 6 quadros: 3 falham, 3 passam
  expect((await falha(j)).visivel).toBe(false);
  expect((await j.hud()).kmh).toBeLessThan(40);  // a recuperação recoloca as motos na pista
  expect(j.tirarErros()).toHaveLength(3);

  await j.page.evaluate(() => { window.__falhas = 4; });
  await j.avancar(100);
  const f = await falha(j);
  expect(f.visivel).toBe(true);
  expect(f.msg).toBe('O loop do jogo travou. Seu progresso desta volta se perde, mas dá pra continuar.');
  expect(f.codigo).toBe('falha de desenho forçada');
  const erros = j.tirarErros();
  expect(erros).toHaveLength(4);
  for (const e of erros) expect(e).toContain('[DIRT LINE]');
  await j.foto('falha-loop-travou.png');

  const parado = await j.hud();
  await j.avancar(2000);
  expect(await j.hud()).toEqual(parado);
  await j.clicar('#faultRetry');
  await j.avancar(2000);
  expect((await falha(j)).visivel).toBe(false);
  expect((await j.hud()).volta).not.toBe(parado.volta);
});

test('quadros lentos por 2,5 s baixam a qualidade das sombras', async ({ abrir }) => {
  const j = await emCorrida(abrir);
  expect(await j.texto('#qual')).toBe('Qualidade: média');
  await j.avancar(5000);                         // 60 quadros por segundo: nada muda
  expect(await j.texto('#qual')).toBe('Qualidade: média');

  await j.avancar(3500, 40);                     // 25 quadros por segundo
  expect(await j.texto('#qual')).toBe('Qualidade: baixa');
  expect(await j.texto('#toast')).toBe('QUALIDADE REDUZIDA');
  await j.avancar(6000, 40);
  expect(await j.texto('#qual')).toBe('Qualidade: baixa');       // já é o piso
});

test('sem a biblioteca de rede, criar e entrar em sala avisam em vez de quebrar', async ({ abrir }) => {
  const j = await abrir({ peer: 'ausente' });
  expect(j.tirarErros()).toHaveLength(1);        // o navegador reclama do script que não veio
  await j.clicar('#btnCriar');
  expect(await j.texto('#netStatus')).toBe('Biblioteca de rede não carregou');
  await j.page.fill('#salaInput', 'ABCDE');
  await j.clicar('#btnEntrar');
  expect(await j.texto('#netStatus')).toBe('Biblioteca de rede não carregou');
});
