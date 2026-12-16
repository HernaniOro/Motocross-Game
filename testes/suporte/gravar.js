// Grava as sequências de teclas do jogador 1 que a jornada 3 reproduz.
// Uso: node testes/suporte/gravar.js
// O piloto automático da própria CPU dirige a moto do P1 numa cópia do jogo que
// expõe o estado interno; só as teclas ficam gravadas, e é a página original,
// sem a cópia, que as reproduz.
//   p1-teclas.json: a corrida inteira.
//   p1-teclas-contramao.json: a mesma corrida, mas logo depois da 1ª volta a moto para,
//     dá meia-volta, cruza a linha de chegada na contramão, dá meia-volta de novo e segue.
//   p1-teclas-relogio.json: duas voltas no contra o relógio, sem CPUs. As teclas da corrida não
//     servem lá: sem as CPUs encostando, a moto sai um pouco de outro jeito de um salto, e com
//     pousos que pedem técnica isso basta para cair e perder o resto da gravação.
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
  "\nwindow.__jogo={get S(){return S},get RACE(){return RACE},aiControl:aiControl," +
  "get P(){return P},get T(){return T},SAMP:SAMP,get dsm(){return dsm}};\n");
process.env.DIRT_LINE_HTML = copia;

const { chromium } = require('@playwright/test');
const { Jogo } = require('./jogo');

async function gravar(browser, arquivo, meiaVolta, relogio) {
  const j = await Jogo.abrir(browser, { semente: 1 });
  await j.codigo(4821);
  if (relogio) await j.clicarTexto('optModo', 'Contra o relógio');
  else await j.clicarTexto('optLaps', '2');
  await j.largar();
  const r = await j.page.evaluate(([meiaVolta, relogio]) => {
    const J = window.__jogo, codes = { u: 'KeyW', d: 'KeyS', l: 'KeyA', r: 'KeyD' };
    const atual = { u: false, d: false, l: false, r: false }, ev = [];
    const quadroMs = 1000 / 60;
    const nada = () => ({ u: false, d: false, l: false, r: false });
    // a CPU decide; a direção dela vira a tecla que mais se aproxima do mesmo volante
    const cpu = S => {
      const antes = S.steer;
      // sem sorteio de traçado para o P1: o sorteio gastaria Math.random e as CPUs da gravação
      // andariam diferente das da reprodução, onde as motos agora se encostam
      S.aiTimer = 1e9;
      J.aiControl(S, 1 / 60);
      const quer = S.steerIn;
      const passo = 1 - Math.exp(-(1 / 60) / S.perfil.tempoDoGuidao);   // quanto o guidão anda num quadro
      let melhor = 0, erro = 9;
      for (const t of [-1, 0, 1]) {
        const e = Math.abs(antes + (t - antes) * passo - quer);
        if (e < erro) { erro = e; melhor = t; }
      }
      return { u: S.throttle > 0.5, d: S.brake > 0.5, l: melhor < 0, r: melhor > 0 };
    };
    // fases da meia-volta: cpu → freia → vira → contramao → freia2 → vira2 → cpu2
    let fase = 'cpu', f = 0;
    const ALIVIO = [1, 1.3];   // s de volta
    // o contra o relógio não termina: para 1 s depois de fechar a 2ª volta
    let fim = Infinity;
    for (; f < 60 * 400 && J.RACE.state !== 'done' && f < fim; f++) {
      const S = J.S;
      if (relogio && S.crossings === 3 && fim === Infinity) fim = f + 60;
      const i = Math.round(S.progress * J.SAMP) % J.SAMP;
      const alinhada = Math.sin(S.yaw) * J.T[i].x + Math.cos(S.yaw) * J.T[i].z;  // 1 no sentido da pista, -1 na contramão
      let q = nada();
      if (J.RACE.state === 'countdown') q.u = J.RACE.t < 1.6;
      else if (fase === 'cpu' || fase === 'cpu2') {
        q = cpu(S);
        // a jornada 13 pede a 2ª volta mais rápida que a 1ª: na 1ª o gás alivia um instante
        if (relogio && S.crossings === 1 && S.lapT > ALIVIO[0] && S.lapT < ALIVIO[1]) q.u = false;
        if (meiaVolta && fase === 'cpu' && S.crossings === 2 && S.progress > 0.01) fase = 'freia';
      } else if (fase === 'freia' || fase === 'freia2') {
        q.d = S.speed > 1;
        if (!q.d) fase = fase === 'freia' ? 'vira' : 'vira2';
      } else if (fase === 'vira' || fase === 'vira2') {
        q.u = S.speed < 4; q.l = true;
        if (fase === 'vira' && alinhada < -0.9) fase = 'contramao';
        if (fase === 'vira2' && alinhada > 0.9) fase = 'cpu2';
      } else if (fase === 'contramao') {
        // mira 8 m para trás na linha central, a 8 m/s, até 20 amostras antes da linha
        const p = J.P[(i - Math.round(8 / J.dsm) + J.SAMP) % J.SAMP];
        let diff = Math.atan2(p.x - S.pos.x, p.z - S.pos.z) - S.yaw;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        q.u = S.speed < 8; q.l = diff > 0.08; q.r = diff < -0.08;
        if (S.crossings === 1 && S.progress > 0.85 && S.progress < 1 - 20 / J.SAMP) fase = 'freia2';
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
    return { ev, quadros: f, estado: J.RACE.state, fase };
  }, [meiaVolta, relogio]);
  console.log(arquivo, 'quadros', r.quadros, 'estado', r.estado, 'fase', r.fase, 'eventos', r.ev.length);
  console.log(await j.texto('#resTable'));
  fs.writeFileSync(path.join(raiz, 'testes', 'dados', arquivo), JSON.stringify(r.ev));
  await j.fechar();
}

(async () => {
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  await gravar(browser, 'p1-teclas.json', false);
  await gravar(browser, 'p1-teclas-contramao.json', true);
  await gravar(browser, 'p1-teclas-relogio.json', false, true);
  await browser.close();
  fs.rmSync(pasta, { recursive: true, force: true });
})();
