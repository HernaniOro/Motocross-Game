// Jornada 10: modelos glTF e texturas KTX2 carregam por duplo clique (file://), com barra de progresso
// e um arquivo por nível de qualidade. Os arquivos de testes/dados/ativos são um quadrado glTF com
// textura KTX2 (UASTC) embutida e a mesma textura em 64, 32 e 16 px.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { test, expect } = require('./suporte/jogo');
const { embutir } = require('../ferramentas/embutir-ativos');

const FONTES = path.join(__dirname, 'dados', 'ativos');

test('glb com textura KTX2 e textura por nível, com a barra de progresso andando', async ({ abrir }) => {
  const saida = fs.mkdtempSync(path.join(os.tmpdir(), 'dirt-line-ativos-'));
  const { ativos } = embutir(FONTES, saida);
  expect(Object.keys(ativos).sort()).toEqual(['quadro', 'textura']);

  const j = await abrir();
  const r = await j.page.evaluate(async ([ativos, pasta]) => {
    Ativos.usarPasta('file://' + pasta + '/dados/');
    Ativos.declarar({ ativos });
    el('loading').classList.remove('hide');
    const larguras = [];
    await Ativos.carregar(['quadro', 'textura'], f => { progressoDaCarga(f); larguras.push(el('loadBar').firstElementChild.style.width); });
    const quadro = await Ativos.pegar('quadro');
    const malha = quadro.scene.getObjectByName('quadro');
    const tex = await Ativos.pegar('textura');
    return {
      larguras, nivel: Ativos.nivel,
      malha: malha.isMesh, mapaDoModelo: malha.material.map.isCompressedTexture || malha.material.map.isTexture,
      espacoDeCor: malha.material.map.colorSpace, larguraDoModelo: malha.material.map.image.width || malha.material.map.mipmaps[0].width,
      larguraDaTextura: tex.mipmaps ? tex.mipmaps[0].width : tex.image.width,
    };
  }, [ativos, saida]);

  // a barra sai de 0 %, nunca recua e termina em 100 %
  const n = r.larguras.map(l => parseInt(l, 10));
  expect(n[0]).toBe(0);
  expect(n[n.length - 1]).toBe(100);
  expect(n).toEqual([...n].sort((a, b) => a - b));
  expect(r.malha).toBe(true);
  expect(r.mapaDoModelo).toBe(true);
  expect(r.espacoDeCor).toBe('srgb');
  expect(r.larguraDoModelo).toBe(64);
  expect(r.nivel).toBe(1);                      // janela de 800x450 começa em média
  expect(r.larguraDaTextura).toBe(32);

  // o botão de qualidade troca o nível e a textura vem do arquivo daquele nível
  const largura = () => j.page.evaluate(async () => { const t = await Ativos.pegar('textura'); return t.mipmaps[0].width; });
  await j.clicar('#qual');
  expect(await j.texto('#qual')).toBe('Qualidade: baixa');
  expect(await largura()).toBe(16);
  await j.clicar('#qual');
  expect(await j.texto('#qual')).toBe('Qualidade: alta');
  expect(await largura()).toBe(64);
  fs.rmSync(saida, { recursive: true, force: true });
});
