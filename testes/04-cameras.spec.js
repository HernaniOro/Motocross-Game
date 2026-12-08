// Jornada 4: a tecla C troca a câmera (perto, longe, capacete) e V só vale com 2 jogadores.
const { test, expect } = require('./suporte/jogo');

test('tecla C percorre as 3 câmeras e volta à primeira', async ({ abrir }) => {
  const j = await abrir();
  await j.codigo(4821);
  await j.largar();
  await j.baixar('KeyW');
  await j.avancar(5500);                        // largou e já está andando
  expect((await j.hud()).kmh).toBeGreaterThan(40);
  await j.foto('camera-perto.png');

  const ciclo = [
    ['CÂMERA: LONGE', 'camera-longe.png'],
    ['CÂMERA: CAPACETE', 'camera-capacete.png'],
    ['CÂMERA: PERTO', null],
  ];
  for (const [toast, foto] of ciclo) {
    await j.tecla('KeyC');
    await j.avancar(500);
    expect(await j.texto('#toast')).toBe(toast);
    if (foto) await j.foto(foto);
  }

  await j.page.evaluate(() => { document.getElementById('toast').textContent = ''; });
  await j.tecla('KeyV');
  await j.avancar(100);
  expect(await j.texto('#toast')).toBe('');     // V é do jogador 2; sozinho, não faz nada
});
