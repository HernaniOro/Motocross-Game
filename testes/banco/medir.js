// Banco de medidas: roda a física do jogo no Node, sem navegador, e mede o que o
// piloto sente: aceleração, trocas de marcha, velocidade máxima, frenagem, raio e força de curva,
// saltos por velocidade, pousos, giro no ar, pré-carga e corridas só de CPUs.
// Uso: node testes/banco/medir.js [semente...]
const { carregar, novoPiloto } = require('./carregar');

const DT = 1 / 120;
const PISTAS = [4321, 1234, 5678, 8888];
const arred = (v, c = 2) => +v.toFixed(c);

// A moto do banco e o que a põe num ponto do mundo, numa pista montada ou no chão plano,
// com a Assistência do menu ligada ou não.
function bancada(raiz, assistencia = false) {
  const A = carregar(raiz);
  A.setAssistencia(assistencia);
  const rd = novoPiloto(A);
  function parar(x, z, yaw, v) {
    rd.pos.set(x, A.terrainH(x, z), z); rd.yaw = yaw; rd.speed = v; rd.vy = 0; rd.pitch = 0; rd.roll = 0;
    rd.grounded = true; rd.smoothG = rd.prevSmoothG = rd.pos.y; rd.rateMax = 0; rd.squash = 0;
    rd.crashed = false; rd.throttle = 0; rd.brake = 0; rd.steer = 0; rd.steerIn = 0; rd.airTime = 0;
    rd.gear = 1; rd.rpm = 0; rd.troca = 0; rd.corte = 0;
  }
  // O banco pilota o guidão direto: steerIn acompanha steer para o filtro de direção não interferir.
  const guidao = v => { rd.steer = v; rd.steerIn = v; };
  function montarPista(semente) {
    A.setSeed(semente); A.buildTrackData(); A.buildBuckets(); A.buildHeightmap();
  }
  function chaoPlano(pista) {
    A.H.fill(0); A.M.fill(pista ? 1 : 0);
    parar(0, 0, 0, 0);
  }
  return { A, rd, parar, guidao, montarPista, chaoPlano };
}

// Com assistencia, mede só os saltos (gás, nada e freio no ar) com a Assistência do menu ligada.
function medir(raiz, sementes = PISTAS, assistencia = false) {
  const { A, rd, parar, guidao, montarPista, chaoPlano } = bancada(raiz, assistencia);
  function aceleracao(pista) {
    chaoPlano(pista); parar(0, -240, 0, 0);   // 480 m de reta até a borda do mundo
    const r = { t50: null, t100: null, topo: 0, trocas: [] };
    for (let n = 0; n < 120 * 12; n++) {
      const marcha = rd.gear;
      rd.throttle = 1; A.physics(rd, DT);
      const kmh = rd.speed * 3.6, t = (n + 1) * DT;
      if (rd.gear !== marcha) r.trocas.push({ marcha: rd.gear, kmh: arred(kmh, 1), t: arred(t) });
      if (r.t50 === null && kmh >= 50) r.t50 = arred(t);
      if (r.t100 === null && kmh >= 100) r.t100 = arred(t);
    }
    r.topo = arred(rd.speed * 3.6, 1);
    return r;
  }
  function frenagem() {
    chaoPlano(true); parar(0, 0, 0, 100 / 3.6);
    const z0 = rd.pos.z; let n = 0;
    for (; n < 120 * 10 && rd.speed > 0.5; n++) { rd.brake = 1; A.physics(rd, DT); }
    return { tempo: arred(n * DT), distancia: arred(rd.pos.z - z0, 1) };
  }
  function curvas(pista) {
    const linhas = [];
    for (const kmh of [30, 60, 90, 110]) {
      chaoPlano(pista); parar(0, 0, 0, kmh / 3.6); guidao(1);
      const alvo = kmh / 3.6, y0 = rd.yaw; let t = 0;
      for (let n = 0; n < 240; n++) { rd.throttle = rd.speed < alvo ? 1 : 0; A.physics(rd, DT); t += DT; }
      const giro = Math.abs(rd.yaw - y0) / t, v = rd.speed;
      linhas.push({ kmh, saida: arred(v * 3.6, 1), raio: arred(v / giro, 1), g: arred(v * giro / 9.81) });
    }
    return linhas;
  }

  // vira o guidão para a moto seguir o eixo da pista; devolve a amostra mais próxima
  function seguirAPista() {
    const ns = A.nearestSample(rd.pos.x, rd.pos.z, 2);
    if (ns) {
      let d = Math.atan2(A.T[ns.i].x, A.T[ns.i].z) - rd.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      guidao(Math.max(-1, Math.min(1, -d * 4 - ns.lat * 0.15)));
    }
    return ns;
  }
  function saltos(semente) {
    montarPista(semente);
    const { P, T, dsm, SAMP } = A, vistos = {}, saida = [];
    for (const f of A.features) {
      if (vistos[f.type]) continue; vistos[f.type] = 1;
      for (const ar of assistencia ? ['gas', 'none', 'brake'] : ['gas', 'none', 'brake', 'tecnica']) for (const kmh of [30, 40, 50, 60, 70, 80, 90, 100, 110]) {
        const i = (f.i0 - Math.round(30 / dsm) + SAMP) % SAMP;
        parar(P[i].x, P[i].z, Math.atan2(T[i].x, T[i].z), kmh / 3.6);
        const alvo = kmh / 3.6; let t = 0, voo = null, caiu = false; const pousos = [];
        for (let n = 0; n < 960; n++) {
          const ns = seguirAPista();
          if (rd.grounded) { rd.throttle = rd.speed < alvo ? 1 : 0; rd.brake = rd.speed > alvo + 1 ? 1 : 0; }
          else if (ar === 'tecnica') A.aiNoAr(rd);
          else { rd.throttle = ar === 'gas' ? 1 : 0; rd.brake = ar === 'brake' ? 1 : 0; }
          const estavaNoChao = rd.grounded, fw = { x: Math.sin(rd.yaw), z: Math.cos(rd.yaw) };
          A.physics(rd, DT); t += DT;
          if (rd.crashed) { caiu = true; pousos.push({ queda: true, entrou: voo ? arred(voo.v * 3.6, 0) : 0 }); break; }
          if (estavaNoChao && !rd.grounded) voo = { t0: t, v: rd.speed, sobe: rd.vy };
          if (voo && !estavaNoChao && rd.grounded) {
            const g = A.terrainH(rd.pos.x, rd.pos.z), ah = A.terrainH(rd.pos.x + fw.x * 3.2, rd.pos.z + fw.z * 3.2);
            const mis = Math.abs(rd.pitch - Math.atan((ah - g) / 3.2));
            pousos.push({ ar: arred(t - voo.t0), graus: arred(mis * 57.3, 1), perfeito: (t - voo.t0) > 0.55 && mis * 57.3 <= 6,
              entrou: arred(voo.v * 3.6, 0), sobe: arred(voo.sobe, 1), saiu: arred(rd.speed * 3.6, 0) });
            voo = null;
          }
          const prog = ((ns ? ns.i : 0) - f.i0 + SAMP) % SAMP * dsm;
          if (prog > f.len + 10 && prog < 400) break;
        }
        saida.push({ tipo: f.type, ar, kmh, caiu, pousos });
      }
    }
    return saida;
  }

  // Pouso no chão plano a 72 km/h: a moto chega com `graus` de nariz para cima, descendo a
  // `pancada` m/s, depois de cair `altura` m. Diz se caiu e com que velocidade saiu.
  function pousar(graus, pancada, altura) {
    chaoPlano(true); parar(0, 0, 0, 20);
    rd.grounded = false; rd.pos.y = 0.01; rd.vy = -pancada; rd.pitch = graus * Math.PI / 180;
    rd.airTime = 1; rd.airPeak = altura;
    for (let n = 0; n < 12 && !rd.grounded && !rd.crashed; n++) A.physics(rd, DT);
    return { graus, pancada, altura, caiu: rd.crashed, saiu: rd.crashed ? 0 : arred(rd.speed * 3.6, 1) };
  }
  function pousos() {
    return [pousar(0, 6, 1), pousar(5, 6, 1), pousar(13, 6, 1), pousar(20, 6, 1), pousar(25, 6, 1), pousar(25, 10, 1),
      pousar(0, 12, 4), pousar(8, 12, 4), pousar(12, 12, 4)];
  }
  // Giro do nariz no ar, em rad/s (+ é nariz para baixo), com a tecla segurada, medido
  // em 0,2 s a partir de `de` s de voo (0,7 s: as teclas já giram a moto por inteiro).
  function giro(gas, freio, corpo, de = 0.7) {
    chaoPlano(true); parar(0, 0, 0, 20);
    rd.grounded = false; rd.pos.y = 60; rd.airPeak = 60; rd.throttle = gas; rd.brake = freio; rd.lean = corpo;
    const n0 = Math.round(de * 120); let p0 = 0;
    for (let n = 1; n <= n0 + 24; n++) { A.physics(rd, DT); if (n === n0) p0 = rd.pitch; }
    const r = arred((p0 - rd.pitch) / 0.2);
    rd.lean = 0;
    return r;
  }
  // Altura do salto do primeiro tabletop a 60 km/h, sem tocar em nada no ar, com o corpo
  // no meio (0) ou todo para trás (-1) na beirada: metros acima do ponto de onde a moto saiu.
  function alturaDoSalto(corpo) {
    A.buildHeightmap();   // as medidas no plano zeram o mapa de altura
    const { P, T, dsm, SAMP } = A, f = A.features.find(x => x.type === 'tabletop');
    const i = (f.i0 - Math.round(30 / dsm) + SAMP) % SAMP;
    parar(P[i].x, P[i].z, Math.atan2(T[i].x, T[i].z), 60 / 3.6);
    rd.lean = corpo;
    let saiuDe = null, pico = 0;
    for (let n = 0; n < 600; n++) {
      seguirAPista();
      rd.throttle = rd.grounded && rd.speed < 60 / 3.6 ? 1 : 0;
      const noChao = rd.grounded;
      A.physics(rd, DT);
      if (noChao && !rd.grounded) saiuDe = rd.pos.y;
      if (saiuDe !== null && !rd.grounded) pico = Math.max(pico, rd.pos.y - saiuDe);
      if (rd.grounded && pico > 1) break;
    }
    rd.lean = 0;
    return arred(pico);
  }
  // Corrida de 3 voltas só com as 5 CPUs do jogo (mesmas habilidades e grade de largada),
  // a 60 quadros por segundo: quantas terminam, quantas quedas e o tempo da mais rápida.
  function corridaDeCpus(semente) {
    montarPista(semente);
    const { P, T, dsm, SAMP } = A, cpus = [];
    for (let i = 1; i <= 5; i++) {
      const r = novoPiloto(A); r.human = false; r.skill = 0.80 + ((i * 37) % 5) * 0.045;
      const fila = Math.floor(i / 2), lado = i % 2 === 0 ? -1 : 1;
      const idx = (SAMP - Math.round((13 + fila * 8) / dsm) + SAMP * 2) % SAMP;
      const x = P[idx].x + T[idx].rx * lado * 2.3, z = P[idx].z + T[idx].rz * lado * 2.3;
      r.pos.set(x, A.terrainH(x, z), z); r.yaw = Math.atan2(T[idx].x, T[idx].z);
      r.smoothG = r.prevSmoothG = r.pos.y; r.progress = r.prevProgress = idx / SAMP; r.lastIdx = idx;
      r.aiLine = (i - 3) * 0.2; r.aiTimer = i * 0.4;
      r.quedas = 0; r.caida = false; r.fim = null;
      cpus.push(r);
    }
    // como no jogo: a CPU olha as outras motos, e o contato entre elas vem depois de cada passo
    let t = 0;
    for (let n = 0; n < 60 * 300 && cpus.some(r => r.fim === null); n++) {
      t += 1 / 60; A.RACE.since = t;
      const correndo = cpus.filter(r => r.fim === null);
      A.setRiders(correndo);
      for (const r of correndo) A.aiControl(r, 1 / 60);
      for (let p = 0; p < 2; p++) {
        for (const r of correndo) A.physics(r, DT);
        A.contatoEntreMotos(correndo, DT);
      }
      for (const r of correndo) {
        if (r.crashed && !r.caida) r.quedas++;
        r.caida = r.crashed;
        if (r.crossings >= 4) r.fim = t;   // a 1ª passagem pela linha é a da largada
      }
    }
    const fins = cpus.filter(r => r.fim !== null).map(r => r.fim);
    return { terminaram: fins.length, quedas: cpus.reduce((q, r) => q + r.quedas, 0), melhor: fins.length ? arred(Math.min(...fins), 1) : null };
  }

  if (assistencia) return { saltos: Object.fromEntries(sementes.map(s => [s, saltos(s)])) };
  // o chão plano precisa de uma pista montada para o progresso da volta existir
  montarPista(sementes[0]);
  const plano = {
    pista: aceleracao(true), fora: aceleracao(false), frenagem: frenagem(),
    curvaNaPista: curvas(true), curvaForaDaPista: curvas(false),
  };
  plano.pousos = pousos();
  plano.giro = { gas: giro(1, 0, 0), freio: giro(0, 1, 0), nada: giro(0, 0, 0), corpoParaFrente: giro(0, 0, 1),
    gasMaisTarde: giro(1, 0, 0, 0.9) };
  plano.alturaDoSalto = { corpoNoMeio: alturaDoSalto(0), corpoParaTras: alturaDoSalto(-1) };
  const porPista = {}, cpus = {};
  for (const s of sementes) { porPista[s] = saltos(s); cpus[s] = corridaDeCpus(s); }
  return { plano, saltos: porPista, cpus };
}

// Tempo que o guidão leva para chegar a 90% quando o jogador o vira de uma vez, com o
// jogo rodando a `fps` quadros por segundo: o loop do jogo manda o tempo de cada quadro
// a passoDeFisica, que o corta em passos de 1/120 s.
function tempoDoGuidao(fps, raiz) {
  const A = carregar(raiz), rd = novoPiloto(A);
  rd.steerIn = 1; rd.gated = true;               // portão: só o guidão anda, a moto fica parada
  const dt = 1 / fps; let t = 0;
  while (rd.steer < 0.9 && t < 2) { A.passoDeFisica(dt, [rd]); t += dt; }
  return arred(t, 4);
}

// Sem gás nem freio em chão plano: a moto parada por 30 s, na pista e fora dela, e a moto
// solta a 6 m/s, para a frente e de ré, até parar e por mais 5 s.
function semTeclas(raiz) {
  const { A, rd, parar, montarPista, chaoPlano } = bancada(raiz);
  montarPista(PISTAS[0]);
  const kmh = () => arred(rd.speed * 3.6, 1) + 0, metros = () => arred(rd.pos.z, 1) + 0;   // + 0: -0 vira 0
  function parada(pista) {
    chaoPlano(pista);
    for (let n = 0; n < 120 * 30; n++) A.physics(rd, DT);
    return { kmh: kmh(), andou: metros() };
  }
  function solta(v) {
    chaoPlano(true); parar(0, 0, 0, v);
    let n = 0;
    for (; n < 120 * 60 && rd.speed !== 0; n++) A.physics(rd, DT);
    const r = { tempo: arred(n * DT, 1), andou: metros() };
    for (let m = 0; m < 120 * 5; m++) A.physics(rd, DT);
    return Object.assign(r, { kmhDepois: kmh(), andouDepois: metros() });
  }
  return { parada: { pista: parada(true), fora: parada(false) }, paraFrente: solta(6), deRe: solta(-6) };
}

// Giro e marcha de 60 em 60 avos de segundo com a moto no ar, bem acima do chão:
// `gas` diz, quadro a quadro, se o acelerador está apertado.
function giroNoAr(kmh, gas, raiz) {
  const A = carregar(raiz), rd = novoPiloto(A);
  A.setSeed(PISTAS[0]); A.buildTrackData(); A.buildBuckets(); A.buildHeightmap();
  A.H.fill(0); A.M.fill(1);
  rd.speed = kmh / 3.6;
  for (let n = 0; n < 60; n++) A.physics(rd, DT);      // meio segundo no chão para engatar a marcha da velocidade
  const linhas = [];
  for (let q = 0; q < gas.length; q++) {
    for (let n = 0; n < 2; n++) {
      rd.grounded = false; rd.pos.y = 500; rd.vy = 0;  // a física não chega a pousar
      rd.throttle = gas[q] ? 1 : 0; A.physics(rd, DT);
    }
    linhas.push({ giro: rd.rpm, marcha: rd.gear, cortando: rd.corte > 0 });
  }
  return linhas;
}
// Força do motor (m/s²) com o gás todo, na marcha e no giro dados.
function forcaDoMotor(marcha, giro, raiz) {
  const A = carregar(raiz), rd = novoPiloto(A);
  rd.gear = marcha; rd.speed = giro * A.PERFIL.marchas[marcha - 1]; rd.throttle = 1;
  return A.forcaDoMotor(rd);
}

module.exports = { medir, tempoDoGuidao, semTeclas, giroNoAr, forcaDoMotor, PISTAS };
if (require.main === module) {
  const sementes = process.argv.slice(2).map(Number);
  const m = medir(undefined, sementes.length ? sementes : PISTAS);
  m.comAssistencia = medir(undefined, [PISTAS[0]], true);
  console.log(JSON.stringify(m, null, 1));
}
