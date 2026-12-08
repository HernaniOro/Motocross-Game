# Dirt Line

Corrida de motocross em 3D num único `index.html` (three.js r128 e PeerJS 1.5.5 pelo CDN). O jogo abre com duplo clique, sem build.

## Como testar

Os testes são 9 jornadas Playwright que abrem o `index.html` por `file://` num Chromium sem tela (SwiftShader) e só enxergam o que o jogador enxerga: texto, minimapa, classes do DOM e fotos.

- `npm ci` e `npx playwright install chromium` uma vez; depois `npm test` (menos de 1 minuto na máquina local, menos de 5 no CI).
- Uma jornada só: `npx playwright test testes/03`.
- `npm run quebrar` aplica uma quebra deliberada por jornada numa cópia do jogo e exige que a jornada falhe. Rode depois de mexer nos testes.

Como o resultado fica repetível, em `testes/suporte/`:

- `pagina.js`: relógio virtual (`performance.now` e `requestAnimationFrame` só andam quando o teste manda), `Math.random` com semente e áudio de mentira que anota as chamadas.
- `jogo.js`: abre a página, serve o three.js e o PeerJS de `node_modules` nos endereços do CDN, desliga o desenho 3D enquanto avança quadros e liga só para a foto. Qualquer erro no console reprova o teste, salvo os que a jornada declara com `tirarErros()`.
- `peer-falso.js` e `relay.js`: PeerJS de mentira; o Playwright encaminha as mensagens entre páginas.
- `gravar.js`: grava as teclas do P1 em `testes/dados/p1-teclas.json`, usadas na jornada 3. Regrave (`npm run gravar`) se a física ou a largada mudarem.
- A semente do `Math.random` é refeita antes de cada ação que importa (código da pista, clima, largada); o passo é de 1/60 s.

Fotos de referência ficam em `testes/fotos/` e vêm do Ubuntu do CI, porque fontes e rasterização mudam de sistema para sistema. Em outra máquina as fotos podem divergir por fonte; não as commite. Para atualizá-las de propósito (visual mudou de propósito): Actions > testes > Run workflow com "atualizar_fotos", baixe o artefato `fotos-de-referencia` para `testes/fotos/` e commite. Valores de HUD, tempos e tabelas escritos nos testes saem de uma corrida determinística; se a mudança de jogo for intencional, confirme a causa antes de retipá-los.

`DIRT_LINE_HTML=/caminho/outro.html npm test` roda as jornadas contra outra cópia do jogo.
