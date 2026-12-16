// Jornada 15: saltos e pousos com técnica (parte "Saltos e pousos com técnica" do plano de
// pilotagem): bater na face derruba, a velocidade certa passa o double, gás e freio giram a
// moto no ar, o corpo para trás dá mais altura e a Assistência do menu perdoa como antes.
// Para chegar a um salto numa velocidade exata, a jornada põe a moto do P1 antes dele e a
// leva pelas teclas olhando onde ela está (`S`, `features`, `P`, `T`, `dsm`, `SAMP`,
// `terrainH`, `nearestSample`); no teste do giro, lê `S.pitch`. Só pelas teclas, sem olhar
// a moto, a velocidade na beirada não sai repetível.
const { test, expect } = require('./suporte/jogo');

const ligados = (j, grupo) => j.page.evaluate(g =>
  [...document.querySelectorAll('#' + g + ' button.on')].map(b => b.textContent), grupo);

async function largar(j, { assistencia = false } = {}) {
  await j.codigo(4321);
  await j.clicarTexto('optAI', '0');
  if (assistencia) await j.clicarTexto('optAssist', 'sim');
  await j.largar();
  await j.avancar(4000);   // a contagem acaba; a moto fica parada na largada
}
// Põe a moto do P1 de pé, alinhada com a pista, 30 m antes do primeiro obstáculo do tipo, a kmh.
// Daí em diante `pilotar` segura essa velocidade no chão e segue a pista pelas teclas A e D.
const porAntesDo = (j, tipo, kmh) => j.page.evaluate(([tipo, kmh]) => {
  const f = features.find(x => x.type === tipo);
  const i = (f.i0 - Math.round(30 / dsm) + SAMP) % SAMP;
  S.pos.set(P[i].x, terrainH(P[i].x, P[i].z), P[i].z);
  S.yaw = Math.atan2(T[i].x, T[i].z);
  S.speed = kmh / 3.6; S.vy = 0; S.pitch = 0; S.roll = 0; S.steer = 0; S.grounded = true;
  S.smoothG = S.prevSmoothG = S.pos.y; S.rateMax = 0; S.cam.ready = false;
  const apertadas = {};
  window.__pilotar = noAr => {
    const quer = { KeyW: false, KeyS: false, KeyA: false, KeyD: false };
    const ns = nearestSample(S.pos.x, S.pos.z, 2);
    if (ns && !S.crashed) {
      let d = Math.atan2(T[ns.i].x, T[ns.i].z) - S.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      const guidao = -d * 4 - ns.lat * 0.15;
      quer.KeyA = guidao < -0.25; quer.KeyD = guidao > 0.25;
    }
    if (S.grounded) { quer.KeyW = S.speed < kmh / 3.6; quer.KeyS = S.speed > kmh / 3.6 + 1; }
    else if (noAr) quer[noAr] = true;
    for (const k in quer) if (quer[k] !== !!apertadas[k]) {
      apertadas[k] = quer[k];
      window.dispatchEvent(new KeyboardEvent(quer[k] ? 'keydown' : 'keyup', { code: k, cancelable: true }));
    }
  };
}, [tipo, kmh]);
// Pilota quadro a quadro por `ms`, com a tecla `noAr` segurada enquanto a moto voa (null: nenhuma).
// Devolve os avisos que apareceram, na ordem, o maior tempo de voo mostrado e o nariz quadro a quadro no ar.
async function pilotar(j, ms, noAr = null) {
  const avisos = [], nariz = []; let voo = 0;
  for (let t = 0; t < ms; t += 1000 / 60) {
    const q = await j.page.evaluate(noAr => {
      window.__pilotar(noAr);
      window.__passo(1, 1000 / 60);
      const aviso = document.getElementById('toast'), ar = document.getElementById('airbox');
      return { aviso: aviso.classList.contains('on') ? aviso.textContent : '',
        voo: ar.classList.contains('on') ? parseFloat(document.getElementById('airT').textContent) : 0,
        nariz: S.grounded ? null : S.pitch };
    }, noAr);
    if (q.aviso && avisos[avisos.length - 1] !== q.aviso) avisos.push(q.aviso);
    voo = Math.max(voo, q.voo);
    if (q.voo > 0 && q.nariz !== null) nariz.push(q.nariz);
  }
  return { avisos, voo, nariz };
}
const quedas = avisos => avisos.filter(a => /FACE|TORTO|PANCADA!|CAIU/.test(a));

test('menu: Assistência começa em "não", explica o que muda e deixa o Largar à vista em 1280×720', async ({ abrir }) => {
  const j = await abrir({ viewport: { width: 1280, height: 720 } });
  expect(await j.page.evaluate(() => document.getElementById('go').getBoundingClientRect().bottom)).toBeLessThanOrEqual(720);
  expect(await ligados(j, 'optAssist')).toEqual(['não']);
  expect(await j.texto('#assistNota')).toBe('Com técnica: no ar, acelerar baixa o nariz e frear levanta. Pouse no ângulo do chão.');
  await j.clicarTexto('optAssist', 'sim');
  expect(await ligados(j, 'optAssist')).toEqual(['sim']);
  expect(await j.texto('#assistNota')).toBe('Com assistência: no ar o nariz se ajeita sozinho e os pousos perdoam.');
});

test('double: a 60 km/h a moto bate na face e cai; a 90 km/h passa', async ({ abrir }) => {
  const curto = await abrir();
  await largar(curto);
  await porAntesDo(curto, 'double', 60);
  const c = await pilotar(curto, 4000);
  expect(quedas(c.avisos)).toEqual(['BATEU NA FACE']);

  const certo = await abrir();
  await largar(certo);
  await porAntesDo(certo, 'double', 90);
  const r = await pilotar(certo, 4000);
  expect(quedas(r.avisos)).toEqual([]);
  expect(r.avisos).toContain('POUSO PERFEITO +');            // pousou na descida, no ângulo do chão
  expect(r.voo).toBe(1.8);
  expect((await certo.hud()).kmh).toBe(90);                  // e segue andando
});

test('com Assistência, o double a 60 km/h não derruba', async ({ abrir }) => {
  const j = await abrir();
  await largar(j, { assistencia: true });
  await porAntesDo(j, 'double', 60);
  const r = await pilotar(j, 4000);
  expect(quedas(r.avisos)).toEqual([]);
  expect(r.avisos).toContain('22 M DE VOO');
});

test('no ar, acelerar baixa o nariz, frear levanta e sem tecla a moto quase não gira', async ({ abrir }) => {
  // tabletop a 85 km/h: quanto o nariz girou (rad, + é para cima) nos primeiros 0,75 s de voo mostrados
  const voar = async tecla => {
    const j = await abrir();
    await largar(j);
    await porAntesDo(j, 'tabletop', 85);
    const r = await pilotar(j, 4500, tecla);
    return Object.assign(r, { girou: r.nariz[45] - r.nariz[0] });
  };
  const gas = await voar('KeyW'), freio = await voar('KeyS'), nada = await voar(null);
  expect(gas.girou).toBeLessThan(-0.6);
  expect(freio.girou).toBeGreaterThan(0.3);
  expect(Math.abs(nada.girou)).toBeLessThan(0.3);
  // quem segura o gás (ou o freio) o voo inteiro chega torto e cai
  expect(quedas(gas.avisos)).toEqual(['POUSO TORTO']);
  expect(quedas(freio.avisos)).toEqual(['POUSO TORTO']);
  expect(nada.avisos).toContain('POUSO PERFEITO +');
});

test('controle: o corpo para trás na beirada faz o salto durar mais', async ({ abrir }) => {
  const voo = async eixoDoCorpo => {
    const j = await abrir();
    await largar(j);
    await porAntesDo(j, 'tabletop', 60);
    await j.controle(0, { eixos: [0, 0, 0, eixoDoCorpo] });
    let r = { voo: 0 };
    for (let n = 0; n < 300 && r.voo === 0; n++) r = await pilotar(j, 1000 / 60);
    await j.controle(0, {});                    // solta o analógico no ar para o corpo não girar a moto
    return Math.max(r.voo, (await pilotar(j, 2500)).voo);
  };
  const semCorpo = await voo(0), paraTras = await voo(1);   // analógico direito para baixo = corpo para trás
  expect(semCorpo).toBe(1);
  expect(paraTras).toBe(1.1);
});
