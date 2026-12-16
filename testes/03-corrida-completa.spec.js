// Jornada 3: corrida de ponta a ponta, 1 jogador e 3 CPUs, 2 voltas, pista 4821.
// As teclas do P1 vêm de testes/dados/p1-teclas.json e p1-teclas-contramao.json (gravadas por suporte/gravar.js).
const { test, expect } = require('./suporte/jogo');
const teclas = require('./dados/p1-teclas.json');
const teclasContramao = require('./dados/p1-teclas-contramao.json');

test('corrida completa: HUD, minimapa, tempo de voo e resultado', async ({ abrir }) => {
  const j = await abrir();
  await j.codigo(4821);
  await j.clicarTexto('optLaps', '2');
  await j.largar();
  await j.reproduzir(teclas);

  await j.avancar(5000);
  expect(await j.texto('#toast')).toBe('HOLESHOT!');
  expect(await j.hud()).toEqual({ kmh: 94, volta: '0:00.59', melhor: '--:--.--', voltaNum: '1/2', posicao: '2º de 4' });

  await j.avancar(16000);                       // 21 s: no ar
  expect(await j.hud()).toEqual({ kmh: 67, volta: '0:16.59', melhor: '--:--.--', voltaNum: '1/2', posicao: '2º de 4' });
  expect(await j.visivel('#airbox')).toBe(true);
  expect(await j.texto('#airT')).toBe('0.9s');
  expect(await j.mapaPng()).toMatchSnapshot('minimapa-21s.png');

  await j.avancar(500);                         // pousou sem ser perfeito: o aviso diz quanto voou
  expect(await j.visivel('#toast')).toBe(true);
  expect(await j.texto('#toast')).toBe('19 M DE VOO');

  await j.avancar(26500);                       // 48 s: já passou da linha, melhor volta registrada
  expect(await j.hud()).toEqual({ kmh: 102, volta: '0:01.15', melhor: '0:42.42', voltaNum: '2/2', posicao: '3º de 4' });
  expect(await j.texto('#toast')).toBe('MELHOR VOLTA 0:42.42');
  expect(await j.mapaPng()).toMatchSnapshot('minimapa-48s.png');

  await j.avancar(42000);                       // 90 s: o P1 cruzou a chegada
  expect(await j.texto('#toast')).toBe('3º LUGAR — 1:25.15');
  await j.avancar(10000);                       // 100 s: corrida encerrada
  expect(await j.visivel('#results')).toBe(true);
  expect(await j.texto('#resTable')).toBe(
    'PilotoTempoMelhor volta' +
    '1ºCPU 111:23.480:41.17' +
    '2ºCPU 441:24.470:41.04' +
    '3ºP11:25.150:41.87' +
    '4ºCPU 81:25.170:41.87');
  await j.foto('resultado.png');
});

// Defeito: cruzar a linha de ré e depois para a frente de novo contava como volta nova, com
// o aviso MELHOR VOLTA e a coluna Melhor volta mostrando os segundos desde a passagem anterior.
// Nenhuma tecla leva a moto de ré (ela só anda para trás descendo uma ladeira); por isso o P1 dá
// meia-volta e passa pela linha na contramão, que para o jogo é a mesma passagem de volta (a
// amostra mais próxima vai do começo ao fim da pista).
test('passar pela linha na contramão e cruzá-la de novo não vira volta', async ({ abrir }) => {
  const j = await abrir();
  const aviso = async () => (await j.visivel('#toast')) ? j.texto('#toast') : null;
  await j.codigo(4821);
  await j.clicarTexto('optLaps', '2');
  await j.largar();
  await j.reproduzir(teclasContramao);

  await j.avancar(62000);                       // depois da 1ª volta, já atrás da linha na contramão
  expect(await j.hud()).toMatchObject({ volta: '0:15.15', melhor: '0:42.42', voltaNum: '1/2' });

  await j.avancar(8000);                        // logo depois de cruzar a linha para a frente de novo
  expect(await aviso()).toBe(null);
  expect(await j.hud()).toMatchObject({ volta: '0:23.15', melhor: '0:42.42', voltaNum: '2/2' });

  await j.avancar(45000);                       // corrida encerrada
  expect(await j.visivel('#results')).toBe(true);
  expect(await j.texto('#resTable tr.me')).toBe('4ºP11:47.770:42.42');
});
