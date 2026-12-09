// Copia o jogo (index.html e as pastas por feature que ele carrega) para outra pasta,
// para quem precisa de uma versão alterada sem tocar na original.
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '..', '..');

function copiarJogo(destino) {
  const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
  const pastas = new Set([...html.matchAll(/(?:src|href)="([a-z]+)\/[^"]+"/g)].map(m => m[1]));
  fs.copyFileSync(path.join(raiz, 'index.html'), path.join(destino, 'index.html'));
  pastas.forEach(p => fs.cpSync(path.join(raiz, p), path.join(destino, p), { recursive: true }));
  return destino;
}

function arquivosDoJogo(destino) {
  const achados = [];
  (function varrer(d) {
    fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
      const p = path.join(d, e.name);
      if (e.isDirectory()) varrer(p);
      else if (p.endsWith('.js') || p.endsWith('.css')) achados.push(p);
    });
  })(destino);
  return achados;
}

module.exports = { copiarJogo, arquivosDoJogo };
