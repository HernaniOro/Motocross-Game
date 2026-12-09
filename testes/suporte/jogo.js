const path = require('path');
const fs = require('fs');
const { test: base, expect } = require('@playwright/test');
const iniciarPagina = require('./pagina');

const RAIZ = path.resolve(__dirname, '..', '..');
const HTML = process.env.DIRT_LINE_HTML || path.join(RAIZ, 'index.html');
const MS_QUADRO = 1000 / 60;
const CDN_THREE = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
const CDN_PEER = 'https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.5/peerjs.min.js';

// As jornadas olham a tela e não leem as variáveis globais do jogo.
// Esta camada em volta do renderizador deixa o teste desligar o desenho 3D enquanto
// avança quadros (o custo todo está nele) e forçar erros de desenho.
const GANCHO_RENDER = `
;(function(){const W=THREE.WebGLRenderer;
THREE.WebGLRenderer=function(p){const r=new W(p);const R=r.render;
window.__render=false;window.__falhas=0;window.__desenhos=0;
r.render=function(){
  if(window.__falhas>0){window.__falhas--;throw new Error('falha de desenho forçada');}
  if(window.__render){window.__desenhos++;return R.apply(this,arguments);}
};return r;};})();`;

class Jogo {
  constructor(page, opcoes) {
    this.page = page;
    this.opcoes = opcoes;
    this.erros = [];
    page.on('pageerror', e => this.erros.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') this.erros.push(m.text()); });
  }

  static async abrir(browser, o = {}) {
    const opcoes = Object.assign({ semente: 1, viewport: { width: 800, height: 450 }, touch: false, peer: 'real' }, o);
    const context = await browser.newContext({
      viewport: opcoes.viewport, deviceScaleFactor: 1, hasTouch: opcoes.touch,
      reducedMotion: 'reduce', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo',
    });
    const page = await context.newPage();
    const jogo = new Jogo(page, opcoes);
    jogo.context = context;
    const three = fs.readFileSync(path.join(RAIZ, 'node_modules/three/build/three.min.js'), 'utf8') + GANCHO_RENDER;
    await page.route(CDN_THREE, r => r.fulfill({ body: three, contentType: 'text/javascript' }));
    await page.route(CDN_PEER, r => {
      if (opcoes.peer === 'ausente') return r.abort();
      const arq = opcoes.peer === 'falso'
        ? path.join(__dirname, 'peer-falso.js')
        : path.join(RAIZ, 'node_modules/peerjs/dist/peerjs.min.js');
      return r.fulfill({ path: arq, contentType: 'text/javascript' });
    });
    if (opcoes.relay) await opcoes.relay.anexar(page);
    await page.addInitScript(iniciarPagina, { semente: opcoes.semente });
    await page.goto('file://' + HTML);
    await jogo.esperarCarga();
    return jogo;
  }

  async esperarCarga() {
    await this.page.waitForFunction(
      () => document.getElementById('loading').classList.contains('hide') && window.__desenhos !== undefined,
      null, { timeout: 120000, polling: 50 });
    // o primeiro quadro (e a compilação dos shaders) acontece fora do tempo do teste
    await this.avancar(1);
  }

  async fechar() { await this.context.close(); }

  // ---- tempo e aleatório ----
  avancar(ms, msQuadro = MS_QUADRO) {
    const n = ms > 0 ? Math.max(1, Math.round(ms / msQuadro)) : 0;
    return this.page.evaluate(([n, q]) => window.__passo(n, q), [n, msQuadro]);
  }
  semear(n) { return this.page.evaluate(n => window.__semear(n), n); }
  render(ligado) { return this.page.evaluate(v => { window.__render = v; }, ligado); }
  reproduzir(lista) { return this.page.evaluate(l => window.__agendar(l), lista); }

  // desenha um quadro só para a foto e desliga de novo
  async preparaFoto() {
    await this.render(true);
    await this.avancar(1);
    await this.render(false);
  }
  async foto(nome, extra = {}) {
    await this.preparaFoto();
    await expect(this.page).toHaveScreenshot(nome, Object.assign({ animations: 'disabled', caret: 'hide' }, extra));
  }

  // ---- menu e atalhos ----
  clicar(sel) { return this.page.evaluate(s => { document.querySelector(s).click(); document.activeElement.blur(); }, sel); }
  clicarTexto(grupo, texto) {
    return this.page.evaluate(([g, t]) => {
      const b = [...document.querySelectorAll('#' + g + ' button')].find(x => x.textContent === t);
      if (!b) throw new Error('sem botão ' + t);
      b.click();
    }, [grupo, texto]);
  }
  async trocarClima(nome) {
    await this.semear(9100);
    await this.clicarTexto('optClima', nome);
  }
  async codigo(n) {
    await this.page.evaluate(v => { document.getElementById('seedInput').value = v; }, String(n));
    await this.semear(9200);
    await this.clicar('#seedGo');
    await this.page.waitForFunction(v => document.getElementById('loading').classList.contains('hide')
      && document.getElementById('seedNote').textContent.includes('#' + v), String(n), { timeout: 60000, polling: 50 });
  }
  async largar(sementeDaCorrida = 7777) {
    await this.semear(sementeDaCorrida);
    await this.clicar('#go');
    await this.avancar(1);
  }
  // estado do controle i: eixos [esq X, esq Y, dir X, dir Y] e botões {índice: valor}
  controle(i, estado = {}) { return this.page.evaluate(([i, e]) => window.__controle(i, e), [i, estado]); }
  // largada que antes monta outra pista (uma etapa de campeonato): espera o mundo e a corrida começar
  async esperarLargada() {
    await this.page.waitForFunction(() => document.getElementById('loading').classList.contains('hide')
      && document.getElementById('menu').classList.contains('hide')
      && !document.getElementById('results').classList.contains('on'), null, { timeout: 60000, polling: 50 });
    await this.avancar(1);
  }
  // avança até a tela de resultado aparecer; devolve os segundos de jogo que passaram
  async ateResultado(maxS = 300, passoS = 5) {
    for (let s = 0; s < maxS; s += passoS) {
      if (await this.visivel('#results')) return s;
      await this.avancar(passoS * 1000);
    }
    if (await this.visivel('#results')) return maxS;
    throw new Error('a corrida não acabou em ' + maxS + ' s');
  }
  tecla(code) { return this.page.keyboard.press(code); }
  baixar(code) { return this.page.keyboard.down(code); }
  soltar(code) { return this.page.keyboard.up(code); }

  // ---- o que a tela mostra ----
  texto(sel) { return this.page.evaluate(s => document.querySelector(s).textContent, sel); }
  visivel(sel) {
    return this.page.evaluate(s => {
      const e = document.querySelector(s);
      const c = getComputedStyle(e);
      return c.display !== 'none' && c.visibility !== 'hidden' && +c.opacity > 0;
    }, sel);
  }
  hud() {
    return this.page.evaluate(() => {
      const t = id => document.getElementById(id).textContent;
      return { kmh: +t('kmh'), volta: t('curTime'), melhor: t('bestTime'), voltaNum: t('lapNum'), posicao: t('posNum') };
    });
  }
  async mapaPng() {
    const url = await this.page.evaluate(() => document.getElementById('map').toDataURL());
    return Buffer.from(url.split(',')[1], 'base64');
  }
  // centro dos pixels do minimapa que têm a cor dada (a seta de um jogador)
  centroDaCor(hex) {
    return this.page.evaluate(h => {
      const c = document.getElementById('map');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const alvo = [h >> 16 & 255, h >> 8 & 255, h & 255];
      let n = 0, sx = 0, sy = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] > 200 && Math.abs(d[i] - alvo[0]) < 6 && Math.abs(d[i + 1] - alvo[1]) < 6 && Math.abs(d[i + 2] - alvo[2]) < 6) {
          const p = i / 4; sx += p % c.width; sy += Math.floor(p / c.width); n++;
        }
      }
      return n ? { x: +(sx / n).toFixed(1), y: +(sy / n).toFixed(1), n } : null;
    }, hex);
  }
  som() { return this.page.evaluate(() => JSON.parse(JSON.stringify(window.__somLer()))); }
  tirarErros() { const e = this.erros; this.erros = []; return e; }
}

const test = base.extend({
  abrir: async ({ browser }, use) => {
    const abertos = [];
    await use(async o => { const j = await Jogo.abrir(browser, o); abertos.push(j); return j; });
    for (const j of abertos) {
      expect(j.erros, 'erros no console do navegador').toEqual([]);
      await j.fechar();
    }
  },
});

module.exports = { test, expect, Jogo, MS_QUADRO };
