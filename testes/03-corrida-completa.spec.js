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

  await j.avancar(16500);                       // 21,5 s: no ar
  expect(await j.hud()).toEqual({ kmh: 67, volta: '0:17.12', melhor: '--:--.--', voltaNum: '1/2', posicao: '2º de 4' });
  expect(await j.visivel('#airbox')).toBe(true);
  expect(await j.texto('#airT')).toBe('0.8s');
  expect(await j.mapaPng()).toMatchSnapshot('minimapa-21s.png');

  await j.avancar(500);                         // pousou sem ser perfeito: o aviso diz quanto voou
  expect(await j.visivel('#toast')).toBe(true);
  expect(await j.texto('#toast')).toBe('19 M DE VOO');

  await j.avancar(26000);                       // 48 s: já passou da linha, melhor volta registrada
  expect(await j.hud()).toEqual({ kmh: 99, volta: '0:00.92', melhor: '0:42.67', voltaNum: '2/2', posicao: '3º de 4' });
  expect(await j.texto('#toast')).toBe('MELHOR VOLTA 0:42.67');
  expect(await j.mapaPng()).toMatchSnapshot('minimapa-48s.png');

  await j.avancar(43000);                       // 91 s: o P1 cruzou a chegada
  expect(await j.texto('#toast')).toBe('3º LUGAR — 1:26.25');
  await j.avancar(9000);                        // 100 s: corrida encerrada
  expect(await j.visivel('#results')).toBe(true);
  expect(await j.texto('#resTable')).toBe(
    'PilotoTempoMelhor volta' +
    '1ºCPU 111:25.320:42.05' +
    '2ºCPU 81:25.370:42.10' +
    '3ºP11:26.250:42.67' +
    '4ºCPU 441:26.650:42.35');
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
  expect(await j.hud()).toMatchObject({ volta: '0:14.92', melhor: '0:42.67', voltaNum: '1/2' });

  await j.avancar(8000);                        // logo depois de cruzar a linha para a frente de novo
  expect(await aviso()).toBe(null);
  expect(await j.hud()).toMatchObject({ volta: '0:22.92', melhor: '0:42.67', voltaNum: '2/2' });

  await j.avancar(45000);                       // corrida encerrada
  expect(await j.visivel('#results')).toBe(true);
  expect(await j.texto('#resTable tr.me')).toBe('4ºP11:47.750:42.67');
});
