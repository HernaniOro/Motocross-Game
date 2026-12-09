'use strict';
// Gera os scripts comuns que o index.html carrega. O three só publica módulos desde a r160,
// e módulos não abrem por duplo clique (file://), então empacotamos tudo num script clássico.
// Uso: npm run empacotar
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const RAIZ = path.resolve(__dirname, '..');
const BASIS = path.join(RAIZ, 'node_modules/three/examples/jsm/libs/basis');

esbuild.buildSync({
  entryPoints: [path.join(__dirname, 'entrada-three.js')],
  bundle: true, minify: true, format: 'iife', target: 'es2020',
  legalComments: 'none',
  // o KTX2Loader monta URLs do transcodificador com import.meta.url; o jogo usa o transcodificador embutido (ativos/ativos.js)
  define: { 'import.meta.url': '"https://invalido.local/"' },
  banner: { js: '/* three r' + JSON.parse(fs.readFileSync(path.join(RAIZ, 'node_modules/three/package.json'), 'utf8')).version + ' + GLTFLoader + KTX2Loader. Gerado por ferramentas/empacotar-three.js; não edite. */' },
  outfile: path.join(RAIZ, 'render/vendor/three.js'),
});

// O transcodificador do KTX2 (JS + WASM) só é carregado quando um .ktx2 comprimido é pedido.
// Embutido em base64 porque fetch/XHR de arquivos locais é bloqueado em file://.
const js = fs.readFileSync(path.join(BASIS, 'basis_transcoder.js'), 'utf8');
const wasm = fs.readFileSync(path.join(BASIS, 'basis_transcoder.wasm')).toString('base64');
fs.writeFileSync(path.join(RAIZ, 'render/vendor/basis.js'),
  "'use strict';\nwindow.BASIS_EMBUTIDO={js:" + JSON.stringify(js) + ",wasm:'" + wasm + "'};\n");
console.log('ok');
