'use strict';
// Gera audio/amostras.js a partir das gravações CC0 do OpenGameArt (veja CREDITOS.md).
// Uso: node audio/preparar-amostras.js   (precisa de ffmpeg e rede)
// As amostras vão embutidas em base64 porque o jogo abre por file://, onde o navegador não deixa buscar arquivos.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const BASE = 'https://opengameart.org/sites/default/files/';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dirt-line-amostras-'));

async function baixar(nome) {
  const dest = path.join(tmp, nome);
  const r = await fetch(BASE + encodeURIComponent(nome).replace(/%2F/g, '/'));
  if (!r.ok) throw new Error(nome + ': ' + r.status);
  fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
  return dest;
}
function pcm(arq, taxa) {
  const b = execFileSync('ffmpeg', ['-v', 'error', '-i', arq, '-f', 'f32le', '-ac', '1', '-ar', String(taxa), '-'],
    { maxBuffer: 1 << 28 });
  return new Float32Array(b.buffer, b.byteOffset, b.length / 4).slice();
}
function normalizar(x, pico) {
  let m = 0; for (const v of x) m = Math.max(m, Math.abs(v));
  if (!(m > 0.01) || !isFinite(m)) throw new Error('amostra muda ou inválida (pico ' + m + ')');
  const k = pico / m; return x.map(v => v * k);
}
function rms(x) { let s = 0; for (const v of x) s += v * v; return Math.sqrt(s / x.length); }
// fusao em amostras inteiras: com fração, seg[L+i] vira undefined e a amostra inteira vira NaN (mudo).
// Costura o fim no começo com fusão de potência igual, para o loop não estalar.
function emLoop(seg, fusao) {
  const L = seg.length - fusao, out = seg.slice(0, L);
  for (let i = 0; i < fusao; i++) {
    const t = i / fusao;
    out[i] = seg[i] * Math.sin(t * Math.PI / 2) + seg[L + i] * Math.cos(t * Math.PI / 2);
  }
  return out;
}
function wav(x, taxa) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(taxa, 24); b.writeUInt32LE(taxa * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2);
  return b;
}
function fade(x, ini, fim) {
  const o = x.slice();
  for (let i = 0; i < ini; i++) o[i] *= i / ini;
  for (let i = 0; i < fim; i++) o[o.length - 1 - i] *= i / fim;
  return o;
}

(async () => {
  const saida = {};
  // Seis loops de motor, do mais grave ao mais agudo (f0 medido em ~43, 60, 65, 70, 73, 76 Hz).
  const motores = ['loop_0.wav', 'loop_1_0.wav', 'loop_2_0.wav', 'loop_3_0.wav', 'loop_4_0.wav', 'loop_5_0.wav'];
  saida.motor = [];
  for (const n of motores) saida.motor.push(wav(normalizar(pcm(await baixar(n), 22050), 0.9), 22050));

  const vento = pcm(await baixar('wind background noise 2.wav'), 11025).slice(20 * 11025, 24 * 11025);
  saida.vento = wav(normalizar(emLoop(vento, 5512), 0.9), 11025);

  const publico = pcm(await baixar('crowd_shouting.ogg'), 11025).slice(4 * 11025, 10 * 11025);
  saida.publico = wav(normalizar(emLoop(publico, 11025), 0.9), 11025);

  // Batida do tronco caindo: só o impacto inicial, sem a cauda de madeira rolando.
  const pouso = pcm(await baixar('chop-tree-fall.ogg'), 22050).slice(0, Math.round(0.5 * 22050));
  saida.pouso = wav(fade(normalizar(pouso, 0.95), 8, 2200), 22050);
  // Pá cavando: o raspão de terra do começo.
  const torrao = pcm(await baixar('shovel.ogg'), 22050).slice(0, Math.round(0.3 * 22050));
  saida.torrao = wav(fade(normalizar(torrao, 0.95), 8, 1500), 22050);

  const b64 = b => b.toString('base64');
  const js = "'use strict';\n\n// Gerado por audio/preparar-amostras.js a partir de gravações CC0 (audio/CREDITOS.md). Não edite à mão.\n" +
    'const AMOSTRAS={\n' +
    '  motor:[\n' + saida.motor.map(b => "    '" + b64(b) + "'").join(',\n') + '\n  ],\n' +
    ['vento', 'publico', 'pouso', 'torrao'].map(k => '  ' + k + ":'" + b64(saida[k]) + "'").join(',\n') + '\n};\n';
  fs.writeFileSync(path.join(__dirname, 'amostras.js'), js);
  console.log('amostras.js', (js.length / 1024).toFixed(0) + ' KB');
  fs.rmSync(tmp, { recursive: true, force: true });
})().catch(e => { console.error(e); process.exit(1); });
