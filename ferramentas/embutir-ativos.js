'use strict';
// Transforma ativos/fontes/ (arquivos .glb e .ktx2) em ativos/dados/*.js e ativos/manifesto.js.
// Nome do arquivo de origem: <id>.glb | <id>.<nivel>.glb | <id>.<nivel>.ktx2, com nível 0 (alta), 1 (média) ou 2 (baixa).
// Uso: npm run ativos [-- --fontes pasta --saida pasta]
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');

function embutir(fontes, saida) {
  fs.rmSync(path.join(saida, 'dados'), { recursive: true, force: true });
  fs.mkdirSync(path.join(saida, 'dados'), { recursive: true });
  const ativos = {};
  fs.readdirSync(fontes).sort().forEach(nome => {
    const m = /^(.+?)(?:\.([012]))?\.(glb|ktx2)$/.exec(nome);
    if (!m) return;
    const [, id, nivel, tipo] = m;
    const dados = fs.readFileSync(path.join(fontes, nome));
    const a = ativos[id] || (ativos[id] = { tipo, arquivos: [], bytes: [] });
    if (a.tipo !== tipo) throw new Error(id + ' mistura glb e ktx2');
    if (a.arquivos.length !== Number(nivel || 0)) throw new Error(id + ': faltam níveis em sequência a partir do 0');
    a.arquivos.push(nome);
    a.bytes.push(dados.length);
    fs.writeFileSync(path.join(saida, 'dados', nome + '.js'),
      "'use strict';\nATIVOS_DADOS[" + JSON.stringify(nome) + "]='" + dados.toString('base64') + "';\n");
  });
  const obrigatorios = Object.keys(ativos);
  fs.writeFileSync(path.join(saida, 'manifesto.js'),
    "'use strict';\n// Gerado por ferramentas/embutir-ativos.js; não edite.\nconst ATIVOS_MANIFESTO=" +
    JSON.stringify({ ativos, obrigatorios }) + ";\n");
  return { ativos, obrigatorios };
}

module.exports = { embutir };

if (require.main === module) {
  const arg = (k, padrao) => { const i = process.argv.indexOf(k); return i > 0 ? path.resolve(process.argv[i + 1]) : padrao; };
  const r = embutir(arg('--fontes', path.join(RAIZ, 'ativos/fontes')), arg('--saida', path.join(RAIZ, 'ativos')));
  console.log(Object.keys(r.ativos).length + ' ativos embutidos');
}
