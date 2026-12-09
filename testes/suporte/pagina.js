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

  // Áudio de mentira que só anota o que o jogo pediu.
  const som = window.__som = { motor: 0, ultimaFreq: 0, ultimoGanho: 0, batidas: [] };
  const param = (v, aoAlvo) => ({ value: v, setTargetAtTime(x) { if (aoAlvo) aoAlvo(x); this.value = x; } });
  function no(extra) {
    const n = { prox: null, connect(o) { this.prox = o; return o; }, disconnect() {} };
    return Object.assign(n, extra);
  }
  window.AudioContext = window.webkitAudioContext = function () {
    return {
      state: 'running', currentTime: 0, sampleRate: 44100, destination: no({}), resume() {},
      createGain() { return no({ gain: param(1), tipo: 'ganho' }); },
      createBiquadFilter() { return no({ frequency: param(0), Q: param(0), type: '' }); },
      createOscillator() {
        const o = no({ type: '', detune: param(0), start() {} });
        o.frequency = param(0, x => {
          if (o.type === 'sawtooth') { som.motor++; som.ultimaFreq = x; }
        });
        return o;
      },
      createBuffer(c, len) { const d = new Float32Array(len); return { getChannelData: () => d }; },
      createBufferSource() {
        const s = no({ buffer: null });
        s.start = () => {
          let n = s, ganho = null;
          while (n) { if (n.tipo === 'ganho') ganho = n.gain.value; n = n.prox; }
          som.batidas.push(+ganho.toFixed(3));
        };
        return s;
      },
    };
  };
};
