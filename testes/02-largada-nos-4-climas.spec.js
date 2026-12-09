// Jornada 2: a largada na pista 4821 em cada um dos 4 climas.
const { test, expect } = require('./suporte/jogo');

const CLIMAS = [
  { nome: 'Manhã', foto: 'largada-manha.png' },
  { nome: 'Sol alto', foto: 'largada-sol-alto.png' },
  { nome: 'Fim de tarde', foto: 'largada-fim-de-tarde.png' },
  { nome: 'Nublado', foto: 'largada-nublado.png' },
];

test('foto da largada em cada clima', async ({ abrir }) => {
  const j = await abrir();
  await j.codigo(4821);
  for (const c of CLIMAS) {
    await j.trocarClima(c.nome);
    expect(await j.page.textContent('#optClima .on')).toBe(c.nome);
    await j.largar();
    await j.avancar(1200);
    expect(await j.texto('#toast')).toBe('SEGURE O ACELERADOR');
    await j.foto(c.foto);
    await j.tecla('Escape');
  }
});
