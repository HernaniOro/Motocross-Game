// Jornada 15: modo Campeonato. Fonte: plano dos modos, parte 2 (pontos 25, 22, 20, 18, 16, 15, 14;
// desempate por vitórias, 2ºs lugares e última etapa; etapas sorteadas por um código; progresso salvo
// a cada etapa; tela dividida pontua os dois; online o anfitrião manda etapa e ordem de chegada oficial).
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { test, expect } = require('./suporte/jogo');
const { Relay } = require('./suporte/relay');

const RAIZ = path.resolve(__dirname, '..');
const JOGO = process.env.DIRT_LINE_HTML ? path.dirname(process.env.DIRT_LINE_HTML) : RAIZ;

// As funções de pontos não usam a tela: o teste as carrega do arquivo do jogo, sem navegador.
function pontos() {
  const ctx = vm.createContext({});
  for (const arq of ['nucleo/mundo.js', 'modos/campeonato/pontos.js'])
    vm.runInContext(fs.readFileSync(path.join(JOGO, arq), 'utf8'), ctx, { filename: arq });
  return vm.runInContext('({tabelaNova,pontuarCorrida,classificar,etapasDoCampeonato})', ctx);
}
const ordemDe = (p, tab) => p.classificar(tab).map(l => l.idx);
const pts = tab => tab.map(l => l.pts);

test('pontos: 25, 22, 20, 18, 16, 15 e 14 do 1º ao 7º, e as duas baterias de uma etapa somam', () => {
  const p = pontos();
  const tab = p.tabelaNova(7);
  p.pontuarCorrida(tab, [3, 0, 6, 1, 5, 2, 4], true);
  expect(pts(tab)).toEqual([22, 18, 15, 25, 14, 16, 20]);
  expect(ordemDe(p, tab)).toEqual([3, 0, 6, 1, 5, 2, 4]);
  p.pontuarCorrida(tab, [0, 3, 6, 1, 5, 2, 4], false);          // 2ª bateria da mesma etapa
  expect(pts(tab)).toEqual([47, 36, 30, 47, 28, 32, 40]);
});

test('desempate: mais vitórias, depois mais 2ºs lugares, depois quem foi melhor na última etapa', () => {
  const p = pontos();

  // moto 0: 1º, 7º, 7º = 53; moto 1: 2º, 5º, 6º = 53. A vitória decide.
  let tab = p.tabelaNova(7);
  p.pontuarCorrida(tab, [0, 1, 2, 3, 4, 5, 6], true);
  p.pontuarCorrida(tab, [2, 3, 4, 5, 1, 6, 0], true);
  p.pontuarCorrida(tab, [3, 2, 4, 5, 6, 1, 0], true);
  expect([tab[0].pts, tab[1].pts]).toEqual([53, 53]);
  const o = ordemDe(p, tab);
  expect(o.indexOf(0)).toBeLessThan(o.indexOf(1));

  // sem vitória de nenhum dos dois: moto 5 com 2º e 7º = 36, moto 6 com 3º e 5º = 36. O 2º lugar decide.
  tab = p.tabelaNova(7);
  p.pontuarCorrida(tab, [0, 5, 6, 1, 2, 3, 4], true);
  p.pontuarCorrida(tab, [0, 1, 2, 3, 6, 4, 5], true);
  expect([tab[5].pts, tab[6].pts]).toEqual([36, 36]);
  const o2 = ordemDe(p, tab);
  expect(o2.indexOf(5)).toBeLessThan(o2.indexOf(6));

  // uma vitória e um 2º para cada um: fica na frente quem venceu a última etapa, seja qual for o número da moto
  tab = p.tabelaNova(2);
  p.pontuarCorrida(tab, [0, 1], true);
  p.pontuarCorrida(tab, [1, 0], true);
  expect(ordemDe(p, tab)).toEqual([1, 0]);
  tab = p.tabelaNova(2);
  p.pontuarCorrida(tab, [1, 0], true);
  p.pontuarCorrida(tab, [0, 1], true);
  expect(ordemDe(p, tab)).toEqual([0, 1]);

  // 2 etapas de 2 baterias: motos 0 e 1 com duas vitórias, um 2º e um 3º cada (92 a 92).
  // Na última etapa a moto 0 fez 25 + 22 = 47 e a moto 1 fez 20 + 25 = 45: a moto 0 fica na frente,
  // mesmo tendo a moto 1 vencido a última bateria.
  tab = p.tabelaNova(3);
  p.pontuarCorrida(tab, [1, 2, 0], true);
  p.pontuarCorrida(tab, [0, 1, 2], false);
  p.pontuarCorrida(tab, [0, 2, 1], true);
  p.pontuarCorrida(tab, [1, 0, 2], false);
  expect([tab[0].pts, tab[1].pts]).toEqual([92, 92]);
  expect(ordemDe(p, tab)).toEqual([0, 1, 2]);

  // etapa de 2 baterias empatada em 47 a 47: decide a bateria mais recente
  tab = p.tabelaNova(2);
  p.pontuarCorrida(tab, [0, 1], true);
  p.pontuarCorrida(tab, [1, 0], false);
  expect(ordemDe(p, tab)).toEqual([1, 0]);
});

test('código do campeonato: mesmo código, mesmas etapas; 3 etapas são o começo das 8; nenhuma pista repete', () => {
  const p = pontos();
  const oito = p.etapasDoCampeonato(4821, 8, 4);
  expect(oito.slice(0, 3)).toEqual([{ pista: 8394, clima: 3 }, { pista: 8126, clima: 3 }, { pista: 1258, clima: 1 }]);
  expect(p.etapasDoCampeonato(4821, 3, 4)).toEqual(oito.slice(0, 3));
  expect(p.etapasDoCampeonato(4821, 8, 4)).toEqual(oito);
  expect(new Set(oito.map(e => e.pista)).size).toBe(8);
  expect(p.etapasDoCampeonato(4822, 3, 4)).not.toEqual(oito.slice(0, 3));
});

// ---- no jogo ----
const ligados = (j, grupo) => j.page.evaluate(g =>
  [...document.querySelectorAll('#' + g + ' button.on')].map(b => b.textContent), grupo);
const linhaEscondida = (j, id) => j.page.evaluate(i => document.getElementById(i).closest('.optrow').hidden, id);
const tela = j => j.page.evaluate(() => {
  const t = id => document.getElementById(id).textContent;
  const b = document.getElementById('resAgain');
  return { titulo: t('resTitulo'), sub: t('resSub'), corrida: t('resTable'), extra: t('resExtra'), botao: b.hidden ? null : b.textContent };
});
const continuar = j => j.page.evaluate(() => {
  const b = document.getElementById('campContinuar');
  return b.hidden ? null : b.textContent;
});
const progresso = j => j.page.evaluate(() => (JSON.parse(localStorage.getItem('dirtline')) || { progresso: {} }).progresso);

async function escolherCampeonato(j, codigo, o = {}) {
  await j.semear(31);
  await j.clicarTexto('optModo', 'Campeonato');
  await j.page.fill('#campCod', String(codigo));
  await j.clicarTexto('optEtapas', String(o.etapas || 3));
  if (o.baterias) await j.clicarTexto('optBaterias', String(o.baterias));
  await j.clicarTexto('optLaps', '2');
}
// P1 corre com o acelerador no fundo: cai algumas vezes e chega bem depois das CPUs
async function correr(j, botao, teclas = ['KeyW']) {
  await j.semear(7777);
  await j.clicar(botao);
  await j.esperarLargada();
  for (const t of teclas) await j.baixar(t);
  await j.ateResultado();
  for (const t of teclas) await j.soltar(t);
}

test('menu: o campeonato mostra etapas, baterias e código, e o código sorteia sempre a mesma 1ª etapa', async ({ abrir }) => {
  const j = await abrir({ viewport: { width: 1280, height: 720 } });
  expect(await continuar(j)).toBeNull();
  await j.semear(31);
  await j.clicarTexto('optModo', 'Campeonato');
  expect(await ligados(j, 'optModo')).toEqual(['Campeonato']);
  expect(await ligados(j, 'optEtapas')).toEqual(['5']);
  expect(await ligados(j, 'optBaterias')).toEqual(['1']);
  expect(await linhaEscondida(j, 'optClima')).toBe(true);       // clima e pista vêm do código
  expect(await linhaEscondida(j, 'seedInput')).toBe(true);
  expect(await linhaEscondida(j, 'optLaps')).toBe(false);
  expect(await j.texto('#go')).toBe('Começar campeonato');

  await j.page.fill('#campCod', '4821');
  expect(await j.texto('#campNota')).toBe('campeonato #4821 · 5 etapas de 1 bateria · começa na pista #8394 (Nublado)');
  await j.clicarTexto('optEtapas', '8');
  await j.clicarTexto('optBaterias', '2');
  expect(await j.texto('#campNota')).toBe('campeonato #4821 · 8 etapas de 2 baterias · começa na pista #8394 (Nublado)');
  await j.page.fill('#campCod', '77');
  expect(await j.texto('#campNota')).not.toContain('#8394');
  await j.page.fill('#campCod', '4821');
  expect(await j.texto('#campNota')).toContain('começa na pista #8394 (Nublado)');

  await j.page.fill('#campCod', 'abc');
  expect(await j.texto('#campNota')).toBe('código inválido: use um número de 1 a 99999999');
  await j.clicar('#go');
  await j.avancar(500);
  // código inválido não larga nem começa a montar a pista da 1ª etapa
  expect(await j.page.evaluate(() => document.getElementById('loading').classList.contains('hide'))).toBe(true);
  expect(await j.visivel('#menu')).toBe(true);
  await j.page.fill('#campCod', '0');                            // 0 não é código nem pedido de sorteio
  expect(await j.page.inputValue('#campCod')).toBe('0');
  expect(await j.texto('#campNota')).toBe('código inválido: use um número de 1 a 99999999');

  await j.clicarTexto('optModo', 'Corrida');
  expect(await linhaEscondida(j, 'optClima')).toBe(false);
  expect(await linhaEscondida(j, 'optEtapas')).toBe(true);
  expect(await j.texto('#go')).toBe('Largar');
});

test('campeonato de 3 etapas: pontos por etapa, parar na etapa 2, recarregar, continuar e coroar o campeão', async ({ abrir }) => {
  const j = await abrir({ viewport: { width: 1280, height: 720 } });
  await escolherCampeonato(j, 4821);
  await correr(j, '#go');
  expect(await j.texto('#modoValor')).toBe('1/3');
  expect.soft(await tela(j)).toEqual({
    titulo: 'Etapa 1 de 3', sub: 'Campeonato #4821 · pista #8394 · Nublado',
    corrida: 'PilotoTempoPontos' + '1ºCPU 111:16.57+25' + '2ºCPU 441:17.37+22' + '3ºCPU 81:18.00+20' + '4ºP12:43.25+18',
    extra: 'Classificação do campeonato' + 'PilotoPontosVitórias' + '1ºCPU 11251' + '2ºCPU 44220' + '3ºCPU 8200' + '4ºP1180',
    botao: 'Próxima etapa',
  });
  await j.foto('etapa-1.png');

  // etapa 1 concluída: o progresso está salvo e sobrevive a recarregar
  await j.clicar('#resMenu');
  expect(await continuar(j)).toBe('Continuar campeonato · etapa 2 de 3');
  await j.page.reload();
  await j.esperarCarga();
  expect(await ligados(j, 'optModo')).toEqual(['Corrida']);
  expect(await continuar(j)).toBe('Continuar campeonato · etapa 2 de 3');

  // sair no meio da etapa 2 não a conclui: depois de recarregar ela recomeça
  await j.semear(7777);
  await j.clicar('#campContinuar');
  await j.esperarLargada();
  expect(await j.texto('#seedNote')).toContain('pista #8126');
  expect(await j.page.textContent('#optClima .on')).toBe('Nublado');
  await j.baixar('KeyW');
  await j.avancar(30000);
  await j.soltar('KeyW');
  await j.tecla('Escape');
  expect(await continuar(j)).toBe('Continuar campeonato · etapa 2 de 3');
  await j.page.reload();
  await j.esperarCarga();
  expect(await continuar(j)).toBe('Continuar campeonato · etapa 2 de 3');

  await correr(j, '#campContinuar');
  expect(await j.texto('#modoValor')).toBe('2/3');
  expect.soft(await tela(j)).toEqual({
    titulo: 'Etapa 2 de 3', sub: 'Campeonato #4821 · pista #8126 · Nublado',
    corrida: 'PilotoTempoPontos' + '1ºCPU 441:13.00+25' + '2ºCPU 111:16.18+22' + '3ºCPU 81:17.52+20' + '4ºP12:53.52+18',
    // CPU 44 e CPU 11 empatam em 47 pontos, 1 vitória e 1 2º lugar cada: desempata a etapa 2, que a CPU 44 venceu
    extra: 'Classificação do campeonato' + 'PilotoPontosVitórias' + '1ºCPU 44471' + '2ºCPU 11471' + '3ºCPU 8400' + '4ºP1360',
    botao: 'Próxima etapa',
  });

  await correr(j, '#resAgain');
  expect.soft(await tela(j)).toEqual({
    titulo: 'Etapa 3 de 3', sub: 'Campeonato #4821 · pista #1258 · Sol alto',
    corrida: 'PilotoTempoPontos' + '1ºCPU 441:17.28+25' + '2ºCPU 111:18.08+22' + '3ºCPU 81:18.85+20' + '4ºP12:52.22+18',
    // CPU 44: 22 + 25 + 25; CPU 11: 25 + 22 + 22; três 3ºs da CPU 8 (3 x 20), três 4ºs do P1 (3 x 18)
    extra: 'Classificação do campeonato' + 'PilotoPontosVitórias' + '1ºCPU 44722' + '2ºCPU 11691' + '3ºCPU 8600' + '4ºP1540',
    botao: 'Ver o pódio',
  });

  await j.clicar('#resAgain');
  expect.soft(await tela(j)).toEqual({
    titulo: 'Campeão: CPU 44', sub: 'Campeonato #4821 · 3 etapas de 1 bateria', corrida: '',
    extra: '2ºCPU 1169 pts' + '1ºCPU 4472 pts' + '3ºCPU 860 pts' +
      'Classificação final' + 'PilotoPontosVitórias' + '1ºCPU 44722' + '2ºCPU 11691' + '3ºCPU 8600' + '4ºP1540',
    botao: null,
  });
  await j.foto('campeao.png');

  // campeonato encerrado: não há mais o que continuar, nem depois de recarregar
  await j.clicar('#resMenu');
  expect(await continuar(j)).toBeNull();
  expect(await progresso(j)).toEqual({});
  await j.page.reload();
  await j.esperarCarga();
  expect(await continuar(j)).toBeNull();
});

test('2 baterias na tela dividida: os dois pontuam, a etapa soma as baterias e sair no meio a recomeça', async ({ abrir }) => {
  const j = await abrir();
  await j.clicarTexto('optPlayers', '2 jogadores');
  await j.clicarTexto('optAI', '0');
  await escolherCampeonato(j, 4821, { baterias: 2 });
  // P2 larga 4 s depois: P1 vence as duas baterias
  const bateria = async botao => {
    await j.semear(7777);
    await j.clicar(botao);
    await j.esperarLargada();
    await j.baixar('KeyW');
    await j.avancar(8000);
    await j.baixar('ArrowUp');
    await j.ateResultado();
    await j.soltar('KeyW'); await j.soltar('ArrowUp');
  };
  await bateria('#go');
  let t = await tela(j);
  expect(t.titulo).toBe('Etapa 1 de 3 · bateria 1 de 2');
  expect(t.corrida).toMatch(/^PilotoTempoPontos1ºP1\d:\d\d\.\d\d\+252ºP2\d:\d\d\.\d\d\+22$/);
  expect(t.extra).toBe('Classificação do campeonato' + 'PilotoPontosVitórias' + '1ºP1251' + '2ºP2220');
  expect(t.botao).toBe('Largar a bateria 2');
  expect(await progresso(j)).toEqual({});                       // meia etapa não é progresso

  // sai depois da 1ª bateria e continua: a etapa recomeça da bateria 1, sem os pontos dela
  await j.clicar('#resMenu');
  expect(await continuar(j)).toBe('Continuar campeonato · etapa 1 de 3');
  await bateria('#campContinuar');
  t = await tela(j);
  expect(t.titulo).toBe('Etapa 1 de 3 · bateria 1 de 2');
  expect(t.extra).toBe('Classificação do campeonato' + 'PilotoPontosVitórias' + '1ºP1251' + '2ºP2220');

  await bateria('#resAgain');
  expect(await j.texto('#seedNote')).toContain('pista #8394');   // a 2ª bateria é na mesma pista
  t = await tela(j);
  expect(t.titulo).toBe('Etapa 1 de 3 · bateria 2 de 2');
  expect(t.extra).toBe('Classificação do campeonato' + 'PilotoPontosVitórias' + '1ºP1502' + '2ºP2440');
  expect(t.botao).toBe('Próxima etapa');
  expect((await progresso(j)).campeonato).toMatchObject({ cod: 4821, etapas: 3, baterias: 2, nHuman: 2, nAI: 0, etapa: 1 });
});

test('armazenamento bloqueado: o campeonato corre e pontua, só não há o que continuar depois de recarregar', async ({ abrir }) => {
  const j = await abrir();
  await j.page.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new DOMException('bloqueado', 'SecurityError'); };
    Storage.prototype.setItem = () => { throw new DOMException('bloqueado', 'SecurityError'); };
  });
  await j.page.reload();
  await j.esperarCarga();
  await escolherCampeonato(j, 4821);
  await correr(j, '#go');
  const t = await tela(j);
  expect(t.extra).toBe('Classificação do campeonato' + 'PilotoPontosVitórias' + '1ºCPU 11251' + '2ºCPU 44220' + '3ºCPU 8200' + '4ºP1180');
  expect(t.botao).toBe('Próxima etapa');
  await j.clicar('#resMenu');
  expect(await continuar(j)).toBe('Continuar campeonato · etapa 2 de 3');   // na memória, enquanto a página vive
  await j.page.reload();
  await j.esperarCarga();
  expect(await continuar(j)).toBeNull();
});

test('salvo de campeonato com formato errado é ignorado', async ({ abrir }) => {
  const j = await abrir();
  const bom = { cod: 4821, etapas: 3, baterias: 1, laps: 2, nAI: 1, nHuman: 1, etapa: 1,
    tab: [{ idx: 0, pts: 25, col: [1, 0, 0, 0, 0, 0, 0], ult: 25, ultPos: 1 }, { idx: 1, pts: 22, col: [0, 1, 0, 0, 0, 0, 0], ult: 22, ultPos: 2 }] };
  const gravar = c => j.page.evaluate(v => localStorage.setItem('dirtline',
    JSON.stringify({ v: 1, recordes: {}, progresso: { campeonato: v } })), c);
  await gravar(bom);
  await j.page.reload(); await j.esperarCarga();
  expect(await continuar(j)).toBe('Continuar campeonato · etapa 2 de 3');
  for (const ruim of [
    Object.assign({}, bom, { etapa: 3 }),                        // etapa além do fim
    Object.assign({}, bom, { etapas: 4 }),                       // tamanho que o menu não oferece
    Object.assign({}, bom, { tab: bom.tab.slice(0, 1) }),        // tabela sem uma das motos
    Object.assign({}, bom, { cod: '<b>1</b>' }),
    'texto',
  ]) {
    await gravar(ruim);
    await j.page.reload(); await j.esperarCarga();
    expect(await continuar(j), JSON.stringify(ruim)).toBeNull();
  }
});

// ---- sala online ----
const status = j => j.texto('#netStatus');
async function andar(relay, paginas, totalMs, passoMs = 500) {
  for (let t = 0; t < totalMs; t += passoMs) {
    await Promise.all(paginas.map(p => p.avancar(passoMs)));
    await relay.quieto();
  }
}

test('online: o anfitrião manda a etapa e a ordem oficial, as duas telas mostram a mesma tabela e quem não chega não prende a sala', async ({ abrir }) => {
  const relay = new Relay();
  const host = await abrir({ semente: 11, peer: 'falso', relay });
  const conv = await abrir({ semente: 222, peer: 'falso', relay });
  await host.codigo(4821);
  await host.clicar('#btnCriar');
  await relay.quieto();
  const sala = (await status(host)).match(/^Sala (\w{5}) /)[1];
  await conv.page.fill('#salaInput', sala);
  await conv.clicar('#btnEntrar');
  await relay.quieto();
  // um terceiro piloto entra na sala e nunca sai do lugar
  const parado = relay.fantasma('parado');
  await parado.conectar('dirtline-' + sala);
  await relay.quieto();
  const dados = t => parado.recebidas.filter(m => m.k === 'dados' && m.d.t === t).map(m => m.d);
  // as mensagens de sempre continuam com o mesmo conteúdo
  expect(dados('ini')).toEqual([{ t: 'ini', idx: 2, seed: 4821, laps: 3, nAI: 3, nHum: 3, clima: 1 }]);

  await host.clicarTexto('optAI', '0');
  await escolherCampeonato(host, 4821);
  await relay.quieto();
  // o menu do convidado foi junto para o Campeonato e não descreve um campeonato que a sala não vai correr
  expect(await ligados(conv, 'optModo')).toEqual(['Campeonato']);
  expect(await conv.texto('#campNota')).toBe('Na sala, o anfitrião escolhe o campeonato: etapas, baterias e código são os dele.');
  await host.semear(7777);
  await host.clicar('#go');
  await relay.quieto();
  await host.esperarLargada();
  await conv.esperarLargada();
  const zerada = i => ({ idx: i, pts: 0, col: [0, 0, 0, 0, 0, 0, 0], ult: 0, ultPos: 0 });
  expect(dados('etapa')).toEqual([{ t: 'etapa', cod: 4821, etapas: 3, baterias: 1, etapa: 0, bateria: 0,
    laps: 2, nAI: 0, nHum: 3, tab: [zerada(0), zerada(1), zerada(2)] }]);
  expect(dados('go')).toEqual([]);

  // o convidado foi levado à pista e ao clima da etapa 1
  expect(await conv.texto('#seedNote')).toContain('pista #8394');
  expect(await conv.page.textContent('#optClima .on')).toBe('Nublado');
  expect(await conv.texto('#modoValor')).toBe('1/3');

  // o convidado acelera 5 s depois, para o anfitrião chegar na frente
  await host.baixar('KeyW');
  await andar(relay, [host, conv], 5000);
  await conv.baixar('KeyW');
  let s = 0;
  for (; s < 400 && !/º LUGAR/.test(await host.texto('#toast')); s += 1) await andar(relay, [host, conv], 1000);
  expect(await host.texto('#toast')).toMatch(/º LUGAR/);
  // o anfitrião cruzou a linha, mas a corrida dele não fecha nos 3,5 s de sempre: há pilotos na pista
  await andar(relay, [host, conv], 6000);
  expect(await host.visivel('#results')).toBe(false);
  for (; s < 400 && !(await conv.visivel('#results')); s += 1) await andar(relay, [host, conv], 1000);
  expect(await conv.visivel('#results')).toBe(true);
  // cada tela anunciou na chegada a posição do seu piloto entre todos, não só entre os daquela tela
  const anuncio = { P1: (await host.texto('#toast')).slice(0, 8), P2: (await conv.texto('#toast')).slice(0, 8) };

  // o convidado terminou, mas o anfitrião ainda espera o piloto parado: sem ordem oficial não há pontos
  expect(await host.visivel('#results')).toBe(false);
  let noConv = await tela(conv);
  expect(noConv.sub).toBe('Aguardando a ordem de chegada oficial do anfitrião…');
  expect(noConv.corrida).toBe('');
  expect(noConv.extra).toBe('Classificação do campeonato' + 'PilotoPontosVitórias' + '1ºP100' + '2ºP200' + '3ºP300');
  expect(noConv.botao).toBeNull();
  expect(dados('chegada')).toEqual([]);

  // 20 s depois de o anfitrião cruzar a linha a corrida dele fecha mesmo sem o piloto parado
  await andar(relay, [host, conv], 20000);
  expect(await host.visivel('#results')).toBe(true);
  const noHost = await tela(host);
  expect(noHost.titulo).toBe('Etapa 1 de 3');
  // os dois que correram ficam com 25 e 22, na ordem em que o anfitrião os viu chegar; o parado, com 20
  const m = noHost.corrida.match(/^PilotoTempoPontos1º(P[12])\d:\d\d\.\d\d\+252º(P[12])\d:\d\d\.\d\d\+223ºP3não chegou\+20$/);
  expect(m, noHost.corrida).not.toBeNull();
  expect([m[1], m[2]]).toEqual(['P1', 'P2']);
  expect(anuncio).toEqual({ P1: '1º LUGAR', P2: '2º LUGAR' });
  expect(noHost.extra).toBe('Classificação do campeonato' + 'PilotoPontosVitórias' + '1º' + m[1] + '251' + '2º' + m[2] + '220' + '3ºP3200');
  expect(noHost.botao).toBe('Próxima etapa');

  // a ordem oficial chegou: o convidado mostra a mesma corrida e a mesma classificação, e espera o anfitrião
  noConv = await tela(conv);
  expect(noConv.corrida).toBe(noHost.corrida);
  expect(noConv.extra).toBe(noHost.extra);
  expect(noConv.sub).toBe('Aguardando o anfitrião largar a próxima corrida…');
  expect(noConv.botao).toBeNull();
  const chegada = dados('chegada');
  expect(chegada).toHaveLength(1);
  const vencedor = +m[1][1] - 1, segundo = +m[2][1] - 1;
  expect(chegada[0].ordem.map(o => o[0])).toEqual([vencedor, segundo, 2]);
  expect(chegada[0].ordem[2][1]).toBeNull();
  const pontosDe = tab => [tab[vencedor].pts, tab[segundo].pts, tab[2].pts];
  expect(pontosDe(chegada[0].tab)).toEqual([25, 22, 20]);
  expect(await progresso(host)).toEqual({});                    // campeonato de sala não vai para o salvo

  // o anfitrião larga a etapa 2 e o convidado vai junto, com a tabela da etapa 1
  await host.semear(7777);
  await host.clicar('#resAgain');
  await relay.quieto();
  await host.esperarLargada();
  await conv.esperarLargada();
  expect(await conv.texto('#seedNote')).toContain('pista #8126');
  expect(await conv.texto('#modoValor')).toBe('2/3');
  expect(dados('etapa')[1]).toMatchObject({ etapa: 1, bateria: 0 });
  expect(pontosDe(dados('etapa')[1].tab)).toEqual([25, 22, 20]);
});

test('online: a contagem do convidado desconta o tempo que ele levou montando a pista da etapa', async ({ abrir }) => {
  const relay = new Relay();
  const host = await abrir({ semente: 11, peer: 'falso', relay });
  const conv = await abrir({ semente: 222, peer: 'falso', relay });
  await host.clicar('#btnCriar');
  await relay.quieto();
  const sala = (await status(host)).match(/^Sala (\w{5}) /)[1];
  await conv.page.fill('#salaInput', sala);
  await conv.clicar('#btnEntrar');
  await relay.quieto();
  await escolherCampeonato(host, 4821);
  // um convidado lento: a montagem da pista da etapa fica parada até o teste soltar
  await conv.page.evaluate(() => {
    const real = window.setTimeout;
    window.setTimeout = f => { window.__montarPista = f; window.setTimeout = real; return 0; };
  });
  await host.semear(7777);
  await host.clicar('#go');
  await host.esperarLargada();
  await relay.quieto();
  await andar(relay, [host, conv], 1500);                        // 1,5 s de contagem já correram no anfitrião
  await conv.page.evaluate(() => window.__montarPista());
  await conv.esperarLargada();
  // a contagem tem 3,6 s: aos 3,4 s do anfitrião os dois ainda estão no "1", e o portão cai junto
  await andar(relay, [host, conv], 1900, 100);
  expect([await host.texto('#toast'), await conv.texto('#toast')]).toEqual(['1', '1']);
  await andar(relay, [host, conv], 400, 100);
  expect([await host.texto('#toast'), await conv.texto('#toast')]).toEqual(['VAI!', 'VAI!']);

  // o anfitrião volta ao menu e escolhe Corrida: o convidado, que estava no campeonato, vai junto
  expect(await ligados(conv, 'optModo')).toEqual(['Campeonato']);
  await host.tecla('Escape');
  await host.clicarTexto('optModo', 'Corrida');
  await relay.quieto();
  expect(await ligados(conv, 'optModo')).toEqual(['Corrida']);
});

test('online: quem cruza a linha nos segundos finais, depois da espera, ainda entra na ordem com tempo', async ({ abrir }) => {
  const relay = new Relay();
  const host = await abrir({ semente: 11, peer: 'falso', relay });
  await host.clicar('#btnCriar');
  await relay.quieto();
  const sala = (await status(host)).match(/^Sala (\w{5}) /)[1];
  const tardio = relay.fantasma('tardio');
  const conn = await tardio.conectar('dirtline-' + sala);
  await relay.quieto();
  await host.clicarTexto('optAI', '0');
  await escolherCampeonato(host, 4821);
  await host.semear(7777);
  await host.clicar('#go');
  await host.esperarLargada();
  await host.baixar('KeyW');
  for (let s = 0; s < 400 && !/º LUGAR/.test(await host.texto('#toast')); s += 1) await andar(relay, [host], 1000);
  expect(await host.texto('#toast')).toMatch(/^1º LUGAR/);
  await host.soltar('KeyW');
  // passados os 20 s de espera a corrida entra nos 3,5 s finais; o outro piloto fecha a 2ª volta dentro deles
  await andar(relay, [host], 21000);
  expect(await host.visivel('#results')).toBe(false);
  const estado = (c, pr) => ({ t: 's', i: 1, p: [0, 0, 0], y: 0, pi: 0, ro: 0, v: 0, c, pr, g: 1 });
  await tardio.enviar(conn, estado(2, 0.99));
  await relay.quieto();
  await andar(relay, [host], 500);
  await tardio.enviar(conn, estado(3, 0.01));
  await relay.quieto();
  await andar(relay, [host], 3500);
  expect(await host.visivel('#results')).toBe(true);
  expect((await tela(host)).corrida).toMatch(/^PilotoTempoPontos1ºP1\d:\d\d\.\d\d\+252ºP2\d:\d\d\.\d\d\+22$/);
});

test('online: um estado que sobrou da corrida anterior, com todas as voltas, não vale como chegada na seguinte', async ({ abrir }) => {
  const relay = new Relay();
  const host = await abrir({ semente: 11, peer: 'falso', relay });
  await host.clicar('#btnCriar');
  await relay.quieto();
  const sala = (await status(host)).match(/^Sala (\w{5}) /)[1];
  const outro = relay.fantasma('outro');
  const conn = await outro.conectar('dirtline-' + sala);
  await relay.quieto();
  await host.clicarTexto('optAI', '0');
  await escolherCampeonato(host, 4821);
  await host.semear(7777);
  await host.clicar('#go');
  await host.esperarLargada();
  // ainda na contagem chega um estado de quem acabou de fechar as 2 voltas de outra corrida
  await outro.enviar(conn, { t: 's', i: 1, p: [0, 0, 0], y: 0, pi: 0, ro: 0, v: 0, c: 3, pr: 0.01, g: 1 });
  await relay.quieto();
  await host.baixar('KeyW');
  for (let s = 0; s < 400 && !/º LUGAR/.test(await host.texto('#toast')); s += 1) await andar(relay, [host], 1000);
  expect(await host.texto('#toast')).toMatch(/^1º LUGAR/);
  await host.soltar('KeyW');
  await andar(relay, [host], 24000);
  expect(await host.visivel('#results')).toBe(true);
  expect((await tela(host)).corrida).toMatch(/^PilotoTempoPontos1ºP1\d:\d\d\.\d\d\+252ºP2não chegou\+22$/);
});

test('online: quem entra depois de o campeonato começar fica fora dele', async ({ abrir }) => {
  const relay = new Relay();
  const host = await abrir({ semente: 11, peer: 'falso', relay });
  const tarde = await abrir({ semente: 222, peer: 'falso', relay });
  await host.clicar('#btnCriar');
  await relay.quieto();
  const sala = (await status(host)).match(/^Sala (\w{5}) /)[1];
  await escolherCampeonato(host, 4821);
  await host.semear(7777);
  await host.clicar('#go');
  await host.esperarLargada();
  await host.tecla('Escape');

  await tarde.page.fill('#salaInput', sala);
  await tarde.clicar('#btnEntrar');
  await relay.quieto();
  await host.semear(7777);
  await host.clicar('#campContinuar');                           // recomeça a etapa 1, só com quem estava no início
  await relay.quieto();
  await host.esperarLargada();
  expect(await status(tarde)).toBe('Campeonato em andamento na sala: você entra no próximo');
  expect(await tarde.visivel('#menu')).toBe(true);
});
