// Roda dentro da página, antes do jogo. Troca as três fontes de não-determinismo
// (aleatório, relógio e áudio) por versões que o teste controla.
module.exports = function iniciarPagina(cfg) {
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  let sorteio = mulberry32(cfg.semente);
  Math.random = () => sorteio();
  window.__semear = n => { sorteio = mulberry32(n); };

  // Relógio virtual: o tempo só anda quando o teste manda.
  let agora = 0, ids = 0, fila = [];
  window.__quadro = 0;
  let agenda = [];
  performance.now = () => agora;
  window.requestAnimationFrame = cb => { fila.push(cb); return ++ids; };
  window.cancelAnimationFrame = () => {};
  window.__agendar = lista => {
    const ini = window.__quadro;
    agenda = lista.map(([f, subiu, code]) => ({ f: ini + f, subiu, code }));
  };
  window.__passo = (n, ms) => {
    for (let i = 0; i < n; i++) {
      agora += ms;
      while (agenda.length && agenda[0].f <= window.__quadro) {
        const e = agenda.shift();
        window.dispatchEvent(new KeyboardEvent(e.subiu ? 'keydown' : 'keyup', { code: e.code, cancelable: true }));
      }
      window.__quadro++;
      const cbs = fila; fila = [];
      cbs.forEach(cb => cb(agora));
    }
  };

  // Controles (gamepad) de mentira, no mapa "standard": o teste muda o estado de cada um.
  const controles = [];
  navigator.getGamepads = () => controles.slice();
  window.__controle = (i, e) => {
    const botoes = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    Object.entries(e.botoes || {}).forEach(([b, v]) => { botoes[b] = { pressed: v > 0.5, value: v }; });
    const novo = !controles[i];
    controles[i] = { index: i, id: 'controle de teste', connected: true, mapping: 'standard', axes: e.eixos || [0, 0, 0, 0], buttons: botoes };
    if (novo) window.dispatchEvent(new Event('gamepadconnected'));
  };
  window.__sem_controle = i => { controles[i] = null; window.dispatchEvent(new Event('gamepaddisconnected')); };

  // Áudio de mentira: guarda o grafo que o jogo monta e responde o que cada fonte tocaria
  // (amostra, velocidade, volume final até a saída e posição), sem tocar nada.
  const param = (v) => ({ value: v, setTargetAtTime(x) { this.value = x; }, setValueAtTime(x) { this.value = x; } });
  const fontes = [];
  const tiros = [];
  function no(extra) {
    const n = { prox: null, connect(o) { this.prox = o; return o; }, disconnect() { this.prox = null; } };
    return Object.assign(n, extra);
  }
  function nomeDe(buffer) {
    const b = AUD.buf;
    const i = b.motor.indexOf(buffer);
    if (i >= 0) return 'motor' + i;
    return ['vento', 'publico', 'pouso', 'torrao'].find(k => b[k] === buffer) || '?';
  }
  function ao(fonte) {
    let n = fonte, volume = 1, pos = null;
    while (n) {
      if (n.tipo === 'ganho') volume *= n.gain.value;
      if (n.tipo === 'panner') pos = [n.positionX.value, n.positionY.value, n.positionZ.value];
      n = n.prox;
    }
    return { nome: nomeDe(fonte.buffer), taxa: +fonte.playbackRate.value.toFixed(3), volume: +volume.toFixed(3), pos };
  }
  window.__somLer = () => ({
    loops: fontes.filter(f => f.loop && !f.parada).map(ao),
    tiros: tiros.slice(),
    ouvinte: window.__ouvinte,
  });
  window.AudioContext = window.webkitAudioContext = function () {
    const ouvinte = window.__ouvinte = {
      positionX: param(0), positionY: param(0), positionZ: param(0),
      forwardX: param(0), forwardY: param(0), forwardZ: param(-1), upX: param(0), upY: param(1), upZ: param(0),
    };
    return {
      state: 'running', currentTime: 0, sampleRate: 44100, destination: no({}), listener: ouvinte, resume() {},
      decodeAudioData(ab, ok) {
        const buf = { duration: 1, bytes: ab.byteLength };
        ok(buf);
        return Promise.resolve(buf);
      },
      createGain() { return no({ gain: param(1), tipo: 'ganho' }); },
      createPanner() {
        return no({ tipo: 'panner', positionX: param(0), positionY: param(0), positionZ: param(0) });
      },
      createBufferSource() {
        const s = no({
          buffer: null, loop: false, parada: false, playbackRate: param(1),
          stop() { this.parada = true; },
        });
        s.start = () => {
          fontes.push(s);
          if (!s.loop) tiros.push(ao(s));
        };
        return s;
      },
    };
  };
};
