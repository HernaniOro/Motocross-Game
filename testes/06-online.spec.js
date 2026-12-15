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
  // (a CPU que larga atrás dele não o atravessa: contorna, e termina de passar 6 s depois de entrar na sala)
  await host.baixar('KeyW');
  await andar(relay, [host, conv], 9000);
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

// Contato entre motos online (plano de pilotagem, parte D): cada página empurra só a moto que
// ela simula, a partir da posição que recebeu da outra. Encostar as motos pelas teclas não é
// repetível com a rede no meio; por isso estes dois testes põem a moto do convidado no lugar
// (S, riders) e leem as posições, como as jornadas 10 e 11 fazem.
const LARGURA = 0.8;   // m, a largura da cápsula de cada moto no plano
// A largada desta pista fica numa descida, e sem gás as motos andam sozinhas. A pista vem fixa
// porque a de abertura depende de quantos números o three.js sorteia ao montar o mundo.
const PISTA_RAMPA = 6037;
// onde a moto i está em relação à moto do jogador desta página: m à frente e m para o lado dela
const relativa = (j, i) => j.page.evaluate(i => {
  const o = riders[i], fx = Math.sin(S.yaw), fz = Math.cos(S.yaw), ex = o.pos.x - S.pos.x, ez = o.pos.z - S.pos.z;
  return { frente: ex * fx + ez * fz, lado: ex * fz - ez * fx, caida: S.crashed, x: S.pos.x, z: S.pos.z, yaw: S.yaw, v: S.speed, y: S.pos.y, pr: S.progress };
}, i);

test('convidado que encosta no anfitrião é afastado, e bater por trás derruba só quem bate', async ({ abrir }) => {
  const relay = new Relay();
  const host = await abrir({ semente: 11, peer: 'falso', relay });
  const conv = await abrir({ semente: 222, peer: 'falso', relay });
  await host.codigo(PISTA_RAMPA);
  await host.clicar('#btnCriar');
  await relay.quieto();
  const sala = (await status(host)).match(/^Sala (\w{5}) /)[1];
  await conv.page.fill('#salaInput', sala);
  await conv.clicar('#btnEntrar');
  await relay.quieto();
  await host.semear(7777);
  await host.clicar('#go');
  await relay.quieto();
  // largada e mais 4 s: as CPUs vão embora e passam os 3 s sem queda por contato. Ninguém acelera:
  // as duas motos descem a rampa da largada lado a lado, a uns 25 km/h. O último meio segundo vai
  // em passos de 100 ms para o convidado ver o anfitrião com pouco atraso.
  await andar(relay, [host, conv], 7500);
  await andar(relay, [host, conv], 500, 100);

  // põe a moto do convidado a `lado` m para a direita e `atras` m para trás de onde ele vê a do anfitrião, na velocidade dela
  const por = (lado, atras) => conv.page.evaluate(([lado, atras]) => {
    const h = riders[0], fx = Math.sin(h.yaw), fz = Math.cos(h.yaw);
    const x = h.pos.x + fz * lado - fx * atras, z = h.pos.z - fx * lado - fz * atras;
    S.pos.set(x, terrainH(x, z), z); S.yaw = h.yaw; S.speed = h.speed;
    S.smoothG = S.prevSmoothG = S.pos.y;
  }, [lado, atras]);

  // de lado: a 0,5 m do anfitrião as cápsulas se sobrepõem 0,3 m; o convidado sai para o lado dele
  await por(0.5, 0);
  expect(Math.abs((await relativa(conv, 0)).lado)).toBeCloseTo(0.5, 2);
  await andar(relay, [host, conv], 1000, 100);
  const junto = await relativa(conv, 0);
  expect(Math.abs(junto.lado)).toBeGreaterThan(LARGURA - 0.01);   // 1 cm de folga para a interpolação da moto remota
  expect(Math.abs(junto.lado)).toBeLessThan(LARGURA + 0.1);       // afastado só o que sobrepunha
  expect(junto.caida).toBe(false);

  // por trás: o convidado sai 14 m atrás e acelera; chega com mais de 25 km/h de diferença
  await por(0, 14);
  await conv.baixar('KeyW');
  const avisos = { conv: new Set(), host: new Set() };
  for (let t = 0; t < 2500; t += 100) {
    await andar(relay, [host, conv], 100, 100);
    avisos.conv.add(await conv.texto('#toast'));
    avisos.host.add(await host.texto('#toast'));
  }
  expect([...avisos.conv]).toContain('BATEU!');
  expect([...avisos.host]).not.toContain('BATEU!');
});

test('anfitrião é empurrado de lado pela posição que recebe do convidado', async ({ abrir }) => {
  const relay = new Relay();
  const host = await abrir({ semente: 11, peer: 'falso', relay });
  await host.codigo(PISTA_RAMPA);
  await host.clicar('#btnCriar');
  await relay.quieto();
  const sala = (await status(host)).match(/^Sala (\w{5}) /)[1];
  const amigo = relay.fantasma('amigo');                 // o convidado só existe na rede de teste
  const conn = await amigo.conectar('dirtline-' + sala);
  await relay.quieto();
  await host.semear(7777);
  await host.clicar('#go');
  await relay.quieto();
  await host.avancar(8000);                              // largada e mais 4 s; o anfitrião só desce a rampa

  // o convidado diz, a cada 100 ms, que está 0,5 m à direita de onde o anfitrião estava: 0,3 m de sobreposição
  const antes = await relativa(host, 1);
  for (let t = 0; t < 1500; t += 100) {
    const h = await relativa(host, 1);
    const dito = { x: h.x + Math.cos(h.yaw) * 0.5, z: h.z - Math.sin(h.yaw) * 0.5 };
    await amigo.enviar(conn, { t: 's', i: 1, p: [dito.x, h.y, dito.z], y: h.yaw, pi: 0, ro: 0, v: h.v, c: 0, pr: h.pr, g: 1 });
    await relay.quieto();
    await host.avancar(100);
  }
  const depois = await relativa(host, 1);
  // sem contato a moto desce a rampa em linha reta; com ele, saiu para a esquerda da reta em que vinha
  const desvio = (depois.x - antes.x) * Math.cos(antes.yaw) - (depois.z - antes.z) * Math.sin(antes.yaw);
  expect(desvio).toBeLessThan(-0.25);
  expect(depois.caida).toBe(false);
});
