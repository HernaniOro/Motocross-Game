// Jornada 12: controle (gamepad) pela Gamepad API, no mapa "standard".
// Gatilho direito = gás, esquerdo = freio, analógico esquerdo = direção,
// Y = câmera, X = voltar à pista. Na tela dividida, o controle n é do jogador n.
const { test, expect } = require('./suporte/jogo');

const GAS = 7, FREIO = 6, X = 2, Y = 3;

const painel = (j, i) => j.page.evaluate(i => +document.querySelectorAll('.phud')[i].querySelector('[data-k=spd]').textContent, i);

async function largarComControle(j) {
  await j.codigo(4821);
  await j.largar();
  await j.controle(0, { botoes: { [GAS]: 1 } });   // o gatilho vale já no portão
  await j.avancar(3000);                           // a contagem acaba e a moto sai
}

test('conectar avisa; gatilhos direito e esquerdo aceleram e freiam', async ({ abrir }) => {
  const j = await abrir();
  await j.codigo(4821);
  await j.controle(0, {});
  expect(await j.texto('#toast')).toBe('CONTROLE CONECTADO');
  await j.largar();

  await j.controle(0, { botoes: { [GAS]: 1 } });
  await j.avancar(6000);
  const cheio = (await j.hud()).kmh;
  expect(cheio).toBeGreaterThan(70);

  await j.controle(0, { botoes: { [FREIO]: 1 } });
  await j.avancar(1500);
  expect((await j.hud()).kmh).toBeLessThan(cheio / 3);
});

test('gatilho apertado pela metade acelera menos que o todo', async ({ abrir }) => {
  // logo depois da largada, antes de a velocidade máxima igualar as duas motos
  const depoisDe = async valor => {
    const j = await abrir();
    await j.codigo(4821);
    await j.largar();
    await j.controle(0, { botoes: { [GAS]: valor } });
    await j.avancar(4500);
    return (await j.hud()).kmh;
  };
  const todo = await depoisDe(1), parcial = await depoisDe(0.7);
  expect(parcial).toBeGreaterThan(5);
  // com as marchas, o gás todo perde 0,07 s de força a cada troca e a diferença em 1,5 s de corrida fica perto de 9%
  expect(parcial).toBeLessThan(todo * 0.95);
});

test('analógico esquerdo: sentido da curva, zona morta e voltar à pista', async ({ abrir }) => {
  const rota = async (eixo) => {
    const j = await abrir();
    await largarComControle(j);
    await j.controle(0, { botoes: { [GAS]: 1 }, eixos: [eixo, 0, 0, 0] });
    await j.avancar(1200);
    return { j, mapa: await j.mapaPng() };
  };
  const reto = await rota(0), zona = await rota(0.1), esq = await rota(-1), dir = await rota(1);
  expect(zona.mapa.equals(reto.mapa)).toBe(true);        // 0,1 fica dentro da zona morta
  expect(esq.mapa.equals(reto.mapa)).toBe(false);
  expect(dir.mapa.equals(reto.mapa)).toBe(false);
  expect(esq.mapa.equals(dir.mapa)).toBe(false);

  await reto.j.controle(0, { botoes: { [X]: 1 } });      // X: volta à pista, devagar
  await reto.j.avancar(100);
  expect((await reto.j.hud()).kmh).toBeLessThan(40);
});

test('Y troca a câmera uma vez por aperto', async ({ abrir }) => {
  const j = await abrir();
  await j.codigo(4821);
  await j.largar();
  await j.controle(0, { botoes: { [Y]: 1 } });
  await j.avancar(300);
  expect(await j.texto('#toast')).toBe('CÂMERA: LONGE');
  await j.avancar(200);                                   // botão segurado não troca de novo
  expect(await j.texto('#toast')).toBe('CÂMERA: LONGE');
  await j.controle(0, {});
  await j.avancar(100);
  await j.controle(0, { botoes: { [Y]: 1 } });
  await j.avancar(300);
  expect(await j.texto('#toast')).toBe('CÂMERA: CAPACETE');
});

test('tela dividida: cada controle comanda o seu jogador', async ({ abrir }) => {
  const j = await abrir();
  await j.codigo(4821);
  await j.clicarTexto('optPlayers', '2 jogadores');
  await j.largar();
  await j.controle(0, {});
  await j.controle(1, {});
  await j.controle(1, { botoes: { [GAS]: 1 } });          // só o segundo controle acelera
  await j.avancar(6000);
  expect(await painel(j, 1)).toBeGreaterThan(40);
  expect(await painel(j, 0)).toBeLessThan((await painel(j, 1)) / 2);
});
