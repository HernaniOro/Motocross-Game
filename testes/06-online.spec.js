// Jornada 6: sala online com PeerJS de mentira. O Playwright faz o papel da rede:
// a página do anfitrião, a do convidado e dois "fantasmas" que só existem no relay.
const { test, expect } = require('./suporte/jogo');
const { Relay } = require('./suporte/relay');

const status = j => j.texto('#netStatus');

async function andar(relay, paginas, totalMs, passoMs = 500) {
  for (let t = 0; t < totalMs; t += passoMs) {
    await Promise.all(paginas.map(p => p.avancar(passoMs)));
    await relay.quieto();
  }
}

test('convidado recebe pista e clima, larga junto e vê o anfitrião; a 4ª conexão é recusada', async ({ abrir }) => {
  const relay = new Relay();
  const host = await abrir({ semente: 11, peer: 'falso', relay });
  const conv = await abrir({ semente: 222, peer: 'falso', relay });

  await host.codigo(4821);
  await host.trocarClima('Fim de tarde');
  const notaHost = await host.texto('#seedNote');
  expect(notaHost).toBe('pista #4821 · 990 m · 10 obstáculos');
  expect(await conv.texto('#seedNote')).not.toBe(notaHost);   // cada página começa com a sua pista

  await host.clicar('#btnCriar');
  await relay.quieto();
  const sala = (await status(host)).match(/^Sala (\w{5}) — passe esse código\. Aguardando…$/)?.[1];
  expect(sala, await status(host)).toBeTruthy();

  await conv.page.fill('#salaInput', sala.toLowerCase());     // o jogo aceita minúsculas
  await conv.clicar('#btnEntrar');
  await relay.quieto();
  expect(await status(conv)).toBe('Na sala ' + sala + ' como piloto 2. Aguardando largada…');
  expect(await status(host)).toBe('Sala ' + sala + ' — 2 pilotos conectados');
  expect(await conv.texto('#seedNote')).toBe(notaHost);
  expect(await conv.page.textContent('#optClima .on')).toBe('Fim de tarde');

  // mais duas conexões cabem (host + 3), a quarta é fechada pelo anfitrião
  const amigos = [relay.fantasma('amigo-2'), relay.fantasma('amigo-3'), relay.fantasma('amigo-4')];
  const conexoes = [];
  for (const a of amigos) {
    conexoes.push(await a.conectar('dirtline-' + sala));
    await relay.quieto();
  }
  expect(await status(host)).toBe('Sala ' + sala + ' — 4 pilotos conectados');
  const ini = a => a.recebidas.find(m => m.k === 'dados' && m.d.t === 'ini')?.d;
  expect(ini(amigos[0])).toEqual({ t: 'ini', idx: 2, seed: 4821, laps: 3, nAI: 3, nHum: 3, clima: 2 });
  expect(ini(amigos[1])).toEqual({ t: 'ini', idx: 3, seed: 4821, laps: 3, nAI: 3, nHum: 4, clima: 2 });
  expect(ini(amigos[2])).toBeUndefined();
  expect(amigos[2].recebidas.some(m => m.k === 'fechar')).toBe(true);
  expect(relay.recusadas).toEqual([conexoes[2]]);

  // só o anfitrião larga
  await conv.clicar('#go');
  expect(await status(conv)).toBe('Só o anfitrião pode dar a largada');
  expect(await conv.visivel('#menu')).toBe(true);

  await host.semear(7777);
  await host.clicar('#go');
  await relay.quieto();
  await conv.avancar(100);
  expect(await conv.visivel('#menu')).toBe(false);
  expect(await conv.visivel('#hud')).toBe(true);
  expect(await host.visivel('#menu')).toBe(false);

  // o anfitrião acelera; o convidado enxerga a seta vermelha dele no minimapa
  const VERMELHO_P1 = 0xC81E14;
  await andar(relay, [host, conv], 1000);
  const largada = await conv.centroDaCor(VERMELHO_P1);
  await host.baixar('KeyW');
  await andar(relay, [host, conv], 7000);
  const noHost = await host.centroDaCor(VERMELHO_P1);
  const noConvidado = await conv.centroDaCor(VERMELHO_P1);
  expect(noHost).not.toBeNull();
  expect(noConvidado).not.toBeNull();
  expect(Math.hypot(noHost.x - largada.x, noHost.y - largada.y)).toBeGreaterThan(15);
  expect(Math.hypot(noConvidado.x - noHost.x, noConvidado.y - noHost.y)).toBeLessThan(8);
  await conv.foto('convidado-na-corrida.png');
});

// O convidado não é o riders[0]: painel, envio pela rede e as teclas R e C têm de seguir a moto dele.
test('convidado pilota a própria moto: o painel é dele, o anfitrião o vê andar e R e C valem para ela', async ({ abrir }) => {
  const relay = new Relay();
  const host = await abrir({ semente: 11, peer: 'falso', relay });
  const conv = await abrir({ semente: 222, peer: 'falso', relay });
  await host.clicar('#btnCriar');
  await relay.quieto();
  const sala = (await status(host)).match(/^Sala (\w{5}) /)[1];
  await conv.page.fill('#salaInput', sala);
  await conv.clicar('#btnEntrar');
  await relay.quieto();
  await host.semear(7777);
  await host.clicar('#go');
  await relay.quieto();

  // só o anfitrião acelera: o convidado, sem acelerar, só desce a rampa da largada e todos passam por ele
  await host.baixar('KeyW');
  await andar(relay, [host, conv], 7000);
  const doHost = (await host.hud()).kmh;
  expect(doHost).toBeGreaterThan(40);
  const doConvidado = await conv.hud();
  expect(doConvidado.kmh).toBeLessThan(doHost - 30);
  expect(doConvidado.posicao).toBe('5º de 5');

  // o convidado acelera: o anfitrião vê a seta azul dele sair da largada, no mesmo lugar que o convidado vê
  const AZUL_P2 = 0x1F5FD0;
  const largada = await host.centroDaCor(AZUL_P2);
  await conv.baixar('KeyW');
  await andar(relay, [host, conv], 5000);
  // o relay só entrega entre um passo e outro: com passos de 500 ms o anfitrião vê o convidado
  // meio segundo atrasado (~7 px a 78 km/h); o último segundo em passos de 100 ms deixa ~2 px
  await andar(relay, [host, conv], 1000, 100);
  const veloz = (await conv.hud()).kmh;
  expect(veloz).toBeGreaterThan(40);
  const noHost = await host.centroDaCor(AZUL_P2);
  const noConvidado = await conv.centroDaCor(AZUL_P2);
  expect(Math.hypot(noHost.x - largada.x, noHost.y - largada.y)).toBeGreaterThan(15);
  expect(Math.hypot(noConvidado.x - noHost.x, noConvidado.y - noHost.y)).toBeLessThan(8);

  await conv.tecla('KeyR');                      // volta à pista com 6 m/s
  await conv.avancar(20);
  expect((await conv.hud()).kmh).toBeLessThan(veloz - 30);

  await conv.tecla('KeyC');
  await conv.avancar(500);
  expect(await conv.texto('#toast')).toBe('CÂMERA: LONGE');
  await conv.foto('convidado-camera-longe.png');
});

test('sala inexistente e código curto demais avisam o convidado', async ({ abrir }) => {
  const relay = new Relay();
  const conv = await abrir({ semente: 222, peer: 'falso', relay });
  await conv.page.fill('#salaInput', 'AB');
  await conv.clicar('#btnEntrar');
  expect(await status(conv)).toBe('Digite o código da sala');
  await conv.page.fill('#salaInput', 'ZZZZZ');
  await conv.clicar('#btnEntrar');
  await relay.quieto();
  expect(await status(conv)).toBe('Não achou a sala ZZZZZ');
});

test('online trava a tela dividida e "Sair" volta ao jogo local', async ({ abrir }) => {
  const relay = new Relay();
  const host = await abrir({ semente: 11, peer: 'falso', relay });
  await host.clicar('#btnCriar');
  await relay.quieto();
  await host.clicarTexto('optPlayers', '2 jogadores');
  expect(await status(host)).toBe('Online já é multiplayer: a tela dividida fica para jogo local');
  expect(await host.page.evaluate(() => [...document.querySelectorAll('#optPlayers .on')].map(b => b.textContent))).toEqual(['1 jogador']);
  await host.clicar('#btnSair');
  expect(await status(host)).toBe('Jogo local. Para correr com amigos pela internet, crie uma sala e passe o código.');
});
