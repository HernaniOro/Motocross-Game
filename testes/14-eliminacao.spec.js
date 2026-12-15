// Jornada 14: modo Eliminação. Cada vez que o líder fecha uma volta, o último colocado sai,
// até sobrar o vencedor; quem sai assiste com a câmera no líder.
// Fonte: plano dos modos, parte 4 (voltas = motos − 1; sai o último a cada volta do líder; quem
// sai assiste com a câmera no líder, na tela dividida a metade dele; o resultado ordena pela
// saída; exige ao menos 2 motos; na sala online o anfitrião decide quem sai e avisa todos).
const { test, expect } = require('./suporte/jogo');
const { Relay } = require('./suporte/relay');
const teclas = require('./dados/p1-teclas.json');

const VERMELHO_P1 = 0xC81E14, AZUL_P2 = 0x1F5FD0;
const NOTA = ' Cada vez que o líder fecha uma volta, o último colocado sai.';

const painel = j => j.page.evaluate(() => {
  const t = id => document.getElementById(id).textContent;
  return { volta: t('lapNum'), posicao: t('posNum'), sai: t('elimProx'), eu: document.getElementById('elimProx').className === 'eu' };
});
const paineis = j => j.page.evaluate(() => [...document.querySelectorAll('.phud')].map(p => {
  const k = n => p.querySelector('[data-k=' + n + ']').textContent;
  return { nome: p.querySelector('.tag').textContent, pos: k('pos'), volta: k('lap') };
}));
// o elemento ocupa espaço na página (nem ele nem a linha dele estão escondidos)
const naTela = (j, id) => j.page.evaluate(i => document.getElementById(i).getClientRects().length > 0, id);
async function escolher(j) {
  await j.codigo(4821);
  await j.clicarTexto('optModo', 'Eliminação');
}

test('menu: sem linha Voltas, diz quantas voltas a corrida terá e não larga com uma moto só', async ({ abrir }) => {
  const j = await abrir({ viewport: { width: 1280, height: 720 } });
  await escolher(j);
  expect(await naTela(j, 'optLaps')).toBe(false);
  for (const id of ['optPlayers', 'optAI', 'optClima', 'btnCriar']) expect(await naTela(j, id), id).toBe(true);
  expect(await j.texto('#elimNota')).toBe('4 motos: 3 voltas.' + NOTA);
  await j.clicarTexto('optAI', '5');
  expect(await j.texto('#elimNota')).toBe('6 motos: 5 voltas.' + NOTA);

  await j.clicarTexto('optAI', '0');
  const falta = 'Eliminação precisa de pelo menos 2 motos: escolha adversários ou 2 jogadores.';
  expect(await j.texto('#elimNota')).toBe(falta);
  await j.clicar('#go');
  await j.avancar(100);
  expect(await j.visivel('#menu')).toBe(true);
  expect(await j.visivel('#hud')).toBe(false);
  expect(await j.texto('#elimNota')).toBe(falta);

  await j.clicarTexto('optPlayers', '2 jogadores');
  expect(await j.texto('#elimNota')).toBe('2 motos: 1 volta.' + NOTA);
  await j.clicarTexto('optPlayers', '1 jogador');
  await j.clicarTexto('optAI', '3');
  await j.foto('menu-eliminacao.png');
});

// As teclas gravadas fazem duas voltas boas na pista 4821: o P1 passa pela 1ª saída e perde o
// 2º lugar para a CPU 44 no fim da 2ª volta, quando é o último e sai; a CPU 11 sai na 3ª.
test('3 CPUs, 3 voltas: uma saída a cada volta do líder e o resultado na ordem das saídas', async ({ abrir }) => {
  const j = await abrir();
  await escolher(j);
  await j.largar();
  await j.reproduzir(teclas);
  expect(await painel(j)).toEqual({ volta: '1/3', posicao: '- de 4', sai: '-', eu: false });

  await j.avancar(40000);                       // 40 s: 1ª volta, ninguém saiu; o P1 lidera
  expect(await painel(j)).toEqual({ volta: '1/3', posicao: '1º de 4', sai: 'CPU 8', eu: false });

  await j.avancar(5000);                        // 45 s: o P1 fechou a 1ª volta e a CPU 8 saiu
  expect(await painel(j)).toEqual({ volta: '2/3', posicao: '1º de 4', sai: 'CPU 44', eu: false });

  await j.avancar(30000);                       // 75 s: a CPU 44 segue em último
  expect(await painel(j)).toEqual({ volta: '2/3', posicao: '1º de 4', sai: 'CPU 44', eu: false });

  await j.avancar(10000);                       // 85 s: a CPU 44 passou a CPU 11, que saiu; o P1 parou e a CPU 44 lidera
  expect(await painel(j)).toEqual({ volta: '3/3', posicao: '2º de 4', sai: 'P1', eu: true });
  expect(await j.visivel('#elimAviso')).toBe(false);

  await j.avancar(9500);                        // 82,5 s: a CPU 44 passou o P1, a CPU 11 fechou a 2ª volta e o P1 saiu
  expect(await j.texto('#toast')).toBe('VOCÊ FOI ELIMINADO');
  expect(await j.texto('#elimAviso')).toBe('Eliminado · câmera em CPU 11');
  expect(await j.visivel('#elimAviso')).toBe(true);
  expect(await painel(j)).toEqual({ volta: '3/3', posicao: '3º · fora', sai: 'CPU 44', eu: false });

  await j.avancar(36000);                       // a CPU 44 passa a CPU 11 e fecha a 3ª volta: a CPU 11 sai e ela vence
  expect(await j.texto('#toast')).toBe('CPU 11 ELIMINADO');
  expect(await j.texto('#elimAviso')).toBe('Eliminado · câmera em CPU 44');
  expect(await painel(j)).toEqual({ volta: '3/3', posicao: '3º · fora', sai: '-', eu: false });

  await j.avancar(4000);
  expect(await j.visivel('#results')).toBe(true);
  expect(await j.texto('#resTable')).toBe(
    'PilotoSaídaMelhor volta' +
    '1ºCPU 44venceu em 1:55.450:37.40' +
    '2ºP1saiu na volta 30:37.81' +
    '3ºCPU 11saiu na volta 20:38.32' +
    '4ºCPU 8saiu na volta 1--:--.--');
  await j.foto('resultado-eliminacao.png');
});

// O P1 não acelera: é o último quando o líder fecha a 1ª volta (a CPU 44, que larga atrás dele, perde tempo para contorná-lo). A câmera é também o ouvinte do
// som, e é por ele que o teste sabe onde ela está: presa à moto parada do P1 ela não sairia do lugar.
test('quem sai some da pista e do minimapa e assiste com a câmera no líder', async ({ abrir }) => {
  const j = await abrir();
  await escolher(j);
  await j.largar();
  await j.avancar(40000);
  expect(await painel(j)).toEqual({ volta: '1/3', posicao: '4º de 4', sai: 'P1', eu: true });
  expect(await j.centroDaCor(VERMELHO_P1)).not.toBeNull();
  expect(await j.visivel('#elimAviso')).toBe(false);
  const parada = (await j.som()).ouvinte;

  await j.avancar(4500);                        // 44,5 s: a CPU 11 fechou a volta meio segundo antes
  expect(await j.texto('#toast')).toBe('VOCÊ FOI ELIMINADO');
  expect(await j.texto('#elimAviso')).toBe('Eliminado · câmera em CPU 11');
  expect(await j.visivel('#elimAviso')).toBe(true);
  expect(await painel(j)).toEqual({ volta: '2/3', posicao: '4º · fora', sai: 'CPU 44', eu: false });
  expect(await j.centroDaCor(VERMELHO_P1)).toBeNull();

  const dist = (a, b) => Math.hypot(a.positionX.value - b.positionX.value, a.positionZ.value - b.positionZ.value);
  const antes = (await j.som()).ouvinte;
  expect(dist(antes, parada)).toBeGreaterThan(20);     // saiu de perto da moto do P1
  await j.avancar(2000);
  const depois = (await j.som()).ouvinte;
  expect(dist(depois, antes)).toBeGreaterThan(30);     // e acompanha uma moto que corre

  await j.tecla('KeyR');                        // voltar à pista não vale para quem saiu
  await j.avancar(500);
  expect((await j.hud()).kmh).toBe(0);
  expect(await j.centroDaCor(VERMELHO_P1)).toBeNull();
  await j.foto('assistindo-o-lider.png');
});

test('tela dividida: a metade de quem saiu passa a seguir o líder', async ({ abrir }) => {
  const j = await abrir();
  await escolher(j);
  await j.clicarTexto('optPlayers', '2 jogadores');
  await j.clicarTexto('optAI', '2');
  expect(await j.texto('#elimNota')).toBe('4 motos: 3 voltas.' + NOTA);
  await j.largar();
  await j.reproduzir(teclas);                   // só o P1 corre; o P2 fica na largada

  await j.avancar(40000);
  expect(await paineis(j)).toEqual([
    { nome: 'P1', pos: '1º', volta: 'V1/3' },
    { nome: 'P2', pos: '4º', volta: 'V1/3' }]);

  await j.avancar(6000);                        // 46 s: o P1 fechou a 1ª volta na frente
  expect(await j.texto('#toast')).toBe('P2 ELIMINADO');
  expect(await paineis(j)).toEqual([
    { nome: 'P1', pos: '1º', volta: 'V2/3' },
    { nome: 'P2', pos: '4º', volta: 'FORA · vendo P1' }]);
  await j.foto('tela-dividida-eliminado.png');
});

test('sala online: o anfitrião decide as saídas e as duas telas mostram o mesmo resultado', async ({ abrir }) => {
  const relay = new Relay();
  const host = await abrir({ semente: 11, peer: 'falso', relay });
  const conv = await abrir({ semente: 222, peer: 'falso', relay });
  await host.codigo(4821);
  await host.clicar('#btnCriar');
  await relay.quieto();
  const sala = (await host.texto('#netStatus')).match(/^Sala (\w{5}) /)[1];
  await conv.page.fill('#salaInput', sala);
  await conv.clicar('#btnEntrar');
  await relay.quieto();

  // o modo escolhido pelo anfitrião chega ao menu do convidado
  expect(await conv.page.textContent('#optModo .on')).toBe('Corrida');
  await host.clicarTexto('optModo', 'Eliminação');
  await host.clicarTexto('optAI', '2');
  await relay.quieto();
  expect(await conv.page.textContent('#optModo .on')).toBe('Eliminação');
  expect(await host.texto('#elimNota')).toBe('4 motos: 3 voltas.' + NOTA);
  expect(await conv.texto('#elimNota')).toBe('Na sala, o anfitrião escolhe as motos.' + NOTA);

  await host.largar();
  await relay.quieto();
  await host.reproduzir(teclas);                // o anfitrião corre; o convidado fica na largada
  const andar = async ms => {
    for (let t = 0; t < ms; t += 500) {
      await Promise.all([host.avancar(500), conv.avancar(500)]);
      await relay.quieto();
    }
  };

  await andar(40000);
  expect((await painel(conv)).posicao).toBe('4º de 4');
  expect(await conv.centroDaCor(AZUL_P2)).not.toBeNull();
  expect(await host.centroDaCor(AZUL_P2)).not.toBeNull();

  await andar(5000);                            // 45 s: o líder fechou a 1ª volta
  expect(await host.texto('#toast')).toBe('P2 ELIMINADO');
  expect(await conv.texto('#toast')).toBe('VOCÊ FOI ELIMINADO');
  expect(await conv.visivel('#elimAviso')).toBe(true);
  expect(await host.visivel('#elimAviso')).toBe(false);
  expect(await conv.centroDaCor(AZUL_P2)).toBeNull();
  expect(await host.centroDaCor(AZUL_P2)).toBeNull();

  await andar(80000);                           // a CPU 44 fecha a 3ª volta e vence
  expect(await host.visivel('#results')).toBe(true);
  expect(await conv.visivel('#results')).toBe(true);
  const tabela = await host.texto('#resTable');
  expect(tabela).toBe(
    'PilotoSaídaMelhor volta' +
    '1ºCPU 44venceu em 1:57.670:37.81' +
    '2ºP1saiu na volta 30:37.81' +
    '3ºCPU 8saiu na volta 20:39.74' +
    '4ºP2saiu na volta 1--:--.--');
  expect(await conv.texto('#resTable')).toBe(tabela);
});
