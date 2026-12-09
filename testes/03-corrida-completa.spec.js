// Jornada 3: corrida de ponta a ponta, 1 jogador e 3 CPUs, 2 voltas, pista 4821.
// As teclas do P1 vêm de testes/dados/p1-teclas.json (gravadas por suporte/gravar.js).
const { test, expect } = require('./suporte/jogo');
const teclas = require('./dados/p1-teclas.json');

test('corrida completa: HUD, minimapa, tempo de voo e resultado', async ({ abrir }) => {
  const j = await abrir();
  await j.codigo(4821);
  await j.clicarTexto('optLaps', '2');
  await j.largar();
  await j.reproduzir(teclas);

  await j.avancar(5000);
  expect(await j.texto('#toast')).toBe('HOLESHOT!');
  expect(await j.hud()).toEqual({ kmh: 93, volta: '0:00.63', melhor: '--:--.--', voltaNum: '1/2', posicao: '2º de 4' });

  await j.avancar(15000);                       // 20 s: no ar
  expect(await j.hud()).toEqual({ kmh: 108, volta: '0:15.60', melhor: '--:--.--', voltaNum: '1/2', posicao: '1º de 4' });
  expect(await j.visivel('#airbox')).toBe(true);
  expect(await j.texto('#airT')).toBe('0.8s');
  expect(await j.mapaPng()).toMatchSnapshot('minimapa-20s.png');

  await j.avancar(25000);                       // 45 s: já passou da linha, melhor volta registrada
  expect(await j.hud()).toEqual({ kmh: 112, volta: '0:02.58', melhor: '0:37.97', voltaNum: '2/2', posicao: '3º de 4' });
  expect(await j.texto('#toast')).toBe('MELHOR VOLTA 0:37.97');
  expect(await j.mapaPng()).toMatchSnapshot('minimapa-45s.png');

  await j.avancar(45000);                       // 90 s: corrida encerrada
  expect(await j.texto('#toast')).toBe('3º LUGAR — 1:16.52');
  expect(await j.visivel('#results')).toBe(true);
  expect(await j.texto('#resTable')).toBe(
    'PilotoTempoMelhor volta' +
    '1ºCPU 441:16.300:37.47' +
    '2ºCPU 111:16.500:37.77' +
    '3ºP11:16.520:37.64' +
    '4ºCPU 8volta 20:39.81');
  await j.foto('resultado.png');
});
