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
  expect(await j.hud()).toEqual({ kmh: 93, volta: '0:00.63', melhor: '--:--.--', voltaNum: '1/2', posicao: '2º de 4' });

  await j.avancar(15000);                       // 20 s: no ar
  expect(await j.hud()).toEqual({ kmh: 108, volta: '0:15.59', melhor: '--:--.--', voltaNum: '1/2', posicao: '2º de 4' });
  expect(await j.visivel('#airbox')).toBe(true);
  expect(await j.texto('#airT')).toBe('0.7s');
  expect(await j.mapaPng()).toMatchSnapshot('minimapa-20s.png');

  await j.avancar(25000);                       // 45 s: já passou da linha, melhor volta registrada
  expect(await j.hud()).toEqual({ kmh: 104, volta: '0:02.65', melhor: '0:37.91', voltaNum: '2/2', posicao: '1º de 4' });
  expect(await j.texto('#toast')).toBe('MELHOR VOLTA 0:37.91');
  expect(await j.mapaPng()).toMatchSnapshot('minimapa-45s.png');

  await j.avancar(45000);                       // 90 s: corrida encerrada
  expect(await j.texto('#toast')).toBe('1º LUGAR — 1:16.63');
  expect(await j.visivel('#results')).toBe(true);
  expect(await j.texto('#resTable')).toBe(
    'PilotoTempoMelhor volta' +
    '1ºP11:16.630:37.81' +
    '2ºCPU 441:17.270:37.89' +
    '3ºCPU 111:17.800:38.32' +
    '4ºCPU 8volta 20:39.84');
  await j.foto('resultado.png');
});

// Defeito: cruzar a linha de ré e depois para a frente de novo contava como volta nova, com
// o aviso MELHOR VOLTA e a coluna Melhor volta mostrando os segundos desde a passagem anterior.
// De ré a moto só anda empurrada pelo atrito e pelo arrasto, que ignoram o sentido da velocidade
// e devem mudar com a física nova; por isso o P1 dá meia-volta e passa pela linha na contramão,
// que para o jogo é a mesma passagem de volta (a amostra mais próxima vai do começo ao fim da pista).
test('passar pela linha na contramão e cruzá-la de novo não vira volta', async ({ abrir }) => {
  const j = await abrir();
  const aviso = async () => (await j.visivel('#toast')) ? j.texto('#toast') : null;
  await j.codigo(4821);
  await j.clicarTexto('optLaps', '2');
  await j.largar();
  await j.reproduzir(teclasContramao);

  await j.avancar(57000);                       // depois da 1ª volta, já atrás da linha na contramão
  expect(await j.hud()).toMatchObject({ volta: '0:14.65', melhor: '0:37.91', voltaNum: '1/2' });

  await j.avancar(8500);                        // logo depois de cruzar a linha para a frente de novo
  expect(await aviso()).toBe(null);
  expect(await j.hud()).toMatchObject({ volta: '0:23.15', melhor: '0:37.91', voltaNum: '2/2' });

  await j.avancar(43000);                       // corrida encerrada
  expect(await j.visivel('#results')).toBe(true);
  expect(await j.texto('#resTable tr.me')).toBe('4ºP11:39.680:37.91');
});
