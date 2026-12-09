// Confere que as pastas por feature têm exatamente o código do index.html de antes da divisão.
// Uso: node testes/suporte/conferir-divisao.js [commit-antigo] [raiz-nova]
// Aceita só estas diferenças: o invólucro (function(){ 'use strict'; })(), o 'use strict' de cada
// arquivo, o código morto removido (bruteNearest e NET.prontos) e a media query móvel, repartida
// por pasta. A ordem das regras de CSS não é comparada: dividir por pasta as reordena entre
// arquivos. Só confere se cada regra existe, com a mesma media query.
const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const commit = process.argv[2] || 'ea86f6c';
const raiz = path.resolve(process.argv[3] || path.join(__dirname, '..', '..'));
const velho = cp.execFileSync('git', ['show', commit + ':index.html'], { cwd: __dirname, maxBuffer: 1e8 }).toString();
const novo = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const falhas = [];
const falha = (m) => falhas.push(m);

const PASTAS = ['nucleo', 'render', 'clima', 'terreno', 'pista', 'cenario', 'moto', 'efeitos', 'audio',
  'corrida', 'online', 'ia', 'controles', 'fisica', 'camera', 'hud', 'menu'];

// ---- JavaScript ----
const bloco = velho.match(/<script>\n\(function\(\)\{\n'use strict';\n\n([\s\S]*?)\n\}\)\(\);\n<\/script>/);
if (!bloco) throw new Error('bloco de script antigo não encontrado');
let esperado = bloco[1];
const brute = /function bruteNearest\(x,z\)\{\n[\s\S]*?\n\}\n/;
if (!brute.test(esperado)) throw new Error('bruteNearest não achado no código antigo');
esperado = esperado.replace(brute, '').replace(',prontos:0', '');

const srcs = [...novo.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]).filter(s => !/^https?:/.test(s));
if (/<script>/.test(novo)) falha('index.html ainda tem script embutido');
if (/<style>/.test(novo)) falha('index.html ainda tem CSS embutido');
const usadas = new Set(srcs.map(s => s.split('/')[0]));
PASTAS.forEach(p => { if (!usadas.has(p)) falha('pasta sem script: ' + p); });
usadas.forEach(p => { if (!PASTAS.includes(p)) falha('pasta fora da lista: ' + p); });
const partes = srcs.map(s => {
  const t = fs.readFileSync(path.join(raiz, s), 'utf8');
  if (!t.startsWith("'use strict';\n\n")) falha(s + ' não começa com use strict');
  return t.slice("'use strict';\n\n".length).replace(/\n$/, '');
});
if (partes.join('\n') !== esperado) {
  const a = partes.join('\n').split('\n'), b = esperado.split('\n');
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  falha('JS difere na linha ' + (i + 1) + ' do antigo: ' + JSON.stringify(b[i]) + ' vs ' + JSON.stringify(a[i]));
}
['bruteNearest', 'prontos'].forEach(n => { if (partes.join('\n').includes(n)) falha('código morto voltou: ' + n); });

// ---- CSS ----
function regras(css, ctx, saida) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let i = 0;
  while (i < css.length) {
    const ab = css.indexOf('{', i);
    if (ab < 0) break;
    const sel = css.slice(i, ab).trim().replace(/\s+/g, ' ');
    let n = 1, j = ab + 1;
    while (n && j < css.length) { n += css[j] === '{' ? 1 : css[j] === '}' ? -1 : 0; j++; }
    const corpo = css.slice(ab + 1, j - 1);
    if (sel.startsWith('@media')) regras(corpo, sel, saida);
    else saida.push(ctx + ' | ' + sel + '{' + corpo.trim().replace(/\s+/g, ' ').replace(/\s*([;:,{}])\s*/g, '$1').replace(/;$/, '') + '}');
    i = j;
  }
  return saida;
}
const cssVelho = regras(velho.match(/<style>([\s\S]*?)<\/style>/)[1], '', []);
const hrefs = [...novo.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m => m[1]);
const cssNovo = hrefs.flatMap(h => regras(fs.readFileSync(path.join(raiz, h), 'utf8'), '', []));
const a = cssVelho.slice().sort(), b = cssNovo.slice().sort();
if (JSON.stringify(a) !== JSON.stringify(b)) {
  falha('CSS difere: faltam ' + JSON.stringify(a.filter(x => !b.includes(x))) + ' e sobram ' + JSON.stringify(b.filter(x => !a.includes(x))));
}
hrefs.forEach(h => { if (!PASTAS.includes(h.split('/')[0]) || h !== h.split('/')[0] + '/' + h.split('/')[0] + '.css') falha('CSS fora do padrão <pasta>/<pasta>.css: ' + h); });

if (falhas.length) { console.error(falhas.join('\n')); process.exit(1); }
console.log('ok: ' + srcs.length + ' scripts em ' + usadas.size + ' pastas, ' + cssNovo.length + ' regras de CSS iguais às de antes');
