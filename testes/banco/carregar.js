// Carrega o código de física do jogo no Node, sem navegador: os mesmos arquivos do
// index.html, na mesma ordem, dentro de um contexto vm. Só entram as pastas que a
// física e a CPU leem (mundo, pista, terreno, ia e fisica); o resto do jogo não é necessário.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
// como nas jornadas, DIRT_LINE_HTML aponta para outra cópia do jogo (ver suporte/quebrar.js)
const RAIZ_DO_JOGO = process.env.DIRT_LINE_HTML ? path.dirname(process.env.DIRT_LINE_HTML) : RAIZ;
const THREE = require(path.join(RAIZ, 'node_modules/three/build/three.min.js'));
const ENTRAM = ['nucleo/mundo.js', 'pista/', 'terreno/altura.js', 'terreno/mapa-de-altura.js', 'ia/', 'fisica/'];

// O que a física e a CPU chamam fora dessas pastas: efeitos, som, aviso na tela, volta contada,
// o tempo desde a largada (RACE.since, que o contato entre motos lê) e as motos da corrida
// (riders, que a CPU olha para não bater na traseira de ninguém).
const PRELUDIO = `
const _fwd=new THREE.Vector3();
const RACE={since:60};
let riders=[];
const emitDust=()=>{},emitRoost=()=>{},flash=()=>{},thud=()=>{},torroes=()=>{},onCrossLine=rd=>{rd.crossings++;};
`;

function arquivosDaFisica(raiz = RAIZ_DO_JOGO) {
  const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
  return [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1])
    .filter(s => ENTRAM.some(e => s === e || (e.endsWith('/') && s.startsWith(e))));
}

function carregar(raiz = RAIZ_DO_JOGO) {
  let sorteio = 12345;
  const Mat = Object.create(Math);
  Mat.random = () => { sorteio = (sorteio * 1664525 + 1013904223) >>> 0; return sorteio / 4294967296; };
  const ctx = vm.createContext({ THREE, Math: Mat, console, Float32Array, Uint8Array });
  const codigo = [PRELUDIO, ...arquivosDaFisica(raiz).map(f => fs.readFileSync(path.join(raiz, f), 'utf8'))].join('\n');
  vm.runInContext(codigo, ctx);
  vm.runInContext(`this.api={RACE,physics,aiControl,aiNoAr,contatoEntreMotos,passoDeFisica,forcaDoMotor,respawn,buildTrackData,buildBuckets,buildHeightmap,terrainH,nearestSample,
    get P(){return P},get T(){return T},get features(){return features},get dsm(){return dsm},get SAMP(){return SAMP},
    get H(){return H},get M(){return M},get GRID(){return GRID},
    setSeed(s){seed=s;rnd=mulberry32(s);},
    setAssistencia(v){assistencia=v;},
    setRiders(v){riders=v;},
    PERFIL:PERFIS.mx};`, ctx);
  return ctx.api;
}

// Um piloto com os campos que a física lê e escreve (os de makeRider, sem o modelo 3D).
function novoPiloto(A) {
  const rd = {
    human: true, mesh: { wheelRad: 0.33, root: { rotation: { set() {}, x: 0, y: 0, z: 0 }, position: { copy() {} } } },
    pos: new THREE.Vector3(), vy: 0, speed: 0, yaw: 0, pitch: 0, roll: 0, grounded: true,
    smoothG: 0, prevSmoothG: 0, rateMax: 0, pitchVel: 0, squash: 0,
    throttle: 0, brake: 0, steer: 0, steerIn: 0, lean: 0, perfil: A.PERFIL,
    crashed: false, crashT: 0, semContato: 0, toqueT: 0, crashSpin: new THREE.Vector3(), airTime: 0, airStart: new THREE.Vector3(),
    airDist: 0, bestAir: 0, airPeak: 0, progress: 0, prevProgress: 0, raceProgress: 0, crossings: 0,
    lapT: 0, raceT: 0, finished: false, shake: 0, wheelSpin: 0, lastIdx: 0, aiLine: 0, aiDesvio: 0, aiTimer: 0,
    gated: false, revs: 0, gear: 1, rpm: 0, troca: 0, corte: 0,
  };
  return rd;
}

module.exports = { carregar, novoPiloto, arquivosDaFisica, RAIZ };
