// Grava a sequência de teclas do jogador 1 que a jornada 3 reproduz.
// Uso: node testes/suporte/gravar.js
// O piloto automático da própria CPU dirige a moto do P1 numa cópia do jogo que
// expõe o estado interno; só as teclas ficam gravadas, e é a página original,
// sem a cópia, que as reproduz.
const fs = require('fs');
const os = require('os');
const path = require('path');

const raiz = path.resolve(__dirname, '..', '..');
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'dirt-line-gravar-'));
const { copiarJogo } = require('./copiar-jogo');
copiarJogo(pasta);
const copia = path.join(pasta, 'index.html');
const boot = path.join(pasta, 'nucleo', 'boot.js');
fs.appendFileSync(boot,
  "\nwindow.__jogo={get S(){return S},get RACE(){return RACE},aiControl:aiControl};\n");
process.env.DIRT_LINE_HTML = copia;

const { chromium } = require('@playwright/test');
const { Jogo } = require('./jogo');

(async () => {
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const j = await Jogo.abrir(browser, { semente: 1 });
  await j.codigo(4821);
  await j.clicarTexto('optLaps', '2');
  await j.largar();
  const r = await j.page.evaluate(() => {
    const J = window.__jogo, codes = { u: 'KeyW', d: 'KeyS', l: 'KeyA', r: 'KeyD' };
    const atual = { u: false, d: false, l: false, r: false }, ev = [];
    const quadroMs = 1000 / 60;
    let f = 0;
    for (; f < 60 * 400 && J.RACE.state !== 'done'; f++) {
      let q;
      if (J.RACE.state === 'countdown') q = { u: J.RACE.t < 1.6, d: false, l: false, r: false };
      else {
        const S = J.S, antes = S.steer;
        J.aiControl(S, 1 / 60);
        const quer = S.steerIn;
        const passo = 1 - Math.exp(-(1 / 60) / S.perfil.tempoDoGuidao);   // quanto o guidão anda num quadro
        let melhor = 0, erro = 9;
        for (const t of [-1, 0, 1]) {
          const e = Math.abs(antes + (t - antes) * passo - quer);
          if (e < erro) { erro = e; melhor = t; }
        }
        q = { u: S.throttle > 0.5, d: S.brake > 0.5, l: melhor < 0, r: melhor > 0 };
      }
      for (const k of ['u', 'd', 'l', 'r']) {
        if (q[k] !== atual[k]) {
          atual[k] = q[k];
          ev.push([f, q[k] ? 1 : 0, codes[k]]);
          window.dispatchEvent(new KeyboardEvent(q[k] ? 'keydown' : 'keyup', { code: codes[k], cancelable: true }));
        }
      }
      window.__passo(1, quadroMs);
    }
    return { ev, quadros: f, estado: J.RACE.state };
  });
  console.log('quadros', r.quadros, 'estado', r.estado, 'eventos', r.ev.length);
  console.log(await j.texto('#resTable'));
  fs.writeFileSync(path.join(raiz, 'testes', 'dados', 'p1-teclas.json'), JSON.stringify(r.ev));
  await j.fechar();
  await browser.close();
  fs.rmSync(pasta, { recursive: true, force: true });
})();
