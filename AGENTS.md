# Dirt Line

Corrida de motocross em 3D (three.js r187, guardado em `render/vendor/`, e PeerJS 1.5.5 pelo CDN). O jogo abre com duplo clique no `index.html`, sem build.

## Onde fica cada coisa

`index.html` guarda só a página (HTML), os `<link>` de CSS e os `<script>` na ordem de carga. O código mora em 19 pastas, uma por feature, e as pastas que têm estilo próprio (`nucleo`, `hud`, `corrida`, `modos`, `menu`, `controles`, `render` e `ativos`) guardam o CSS em `<pasta>/<pasta>.css`:

| Pasta | O que tem | Funções principais |
| --- | --- | --- |
| `nucleo/` | constantes e dados do mundo, montagem do mundo, loop de quadros, pausa e largada, boot | `frame`, `sanityCheck`, `buildWorld`, `pause`, `startRace` |
| `render/` | renderer, reflexo e luzes, sombra do sol, desenho, perda de contexto e erros, nível de qualidade; `vendor/` guarda o three.js r187 (com `GLTFLoader` e `KTX2Loader`) e o transcodificador KTX2 | `makeEnv`, `sunTrack`, `renderScene`, `showFault`, `resize`, `setQuality` |
| `ativos/` | carregador de modelos glTF e texturas KTX2 com um arquivo por nível de qualidade, manifesto, dados embutidos e barra de progresso | `Ativos.carregar`, `Ativos.pegar`, `Ativos.definirNivel` |
| `clima/` | os 4 climas e o céu | `buildSky`, `applyClima` |
| `terreno/` | altura base, mapa de altura, textura do chão, malha | `baseH`, `buildHeightmap`, `buildDirtTextures`, `makeTerrainMesh` |
| `pista/` | obstáculos, geração da pista por código, amostras e busca da amostra mais próxima | `buildTrackData`, `nearestSample` |
| `cenario/` | `decorate`: fardos de feno, mata de pinheiros, grama, pedras, pilhas de pneu e marcos | `decorate` |
| `moto/` | construção da moto e do piloto, atualização visual | `buildBike`, `mergeGeos`, `updateVisual` |
| `efeitos/` | poeira e torrões de terra | `emitDust`, `emitRoost` |
| `audio/` | motor por amostras gravadas CC0 (loops trocados pelo giro, som posicional das outras motos), pouso, torrões, vento e público | `initAudio`, `engineSound`, `thud`, `torroes` |
| `modos/` | modos de jogo (interface do modo, uma subpasta por modo; hoje `corrida/`, `relogio/`, o contra o relógio com fantasma e Pista do dia, e `eliminacao/`, em que o último colocado sai a cada volta do líder) e o salvo no navegador (recorde de volta e fantasma por código de pista, chave `dirtline` com versão) | `registrarModo`, `escolherModo`, `lerSalvo`, `registrarVolta`, `recordeDaPista`, `fantasmaDaPista`, `guardarFantasma`, `codigoDoDia` |
| `corrida/` | pilotos, largada, voltas, posições, resultado | `makeRider`, `setupRace`, `updateRace` |
| `online/` | multiplayer ponto a ponto (PeerJS) | `criarSala`, `entrarSala`, `netTick` |
| `ia/` | piloto automático das CPUs, que desvia e alivia para não bater na traseira de quem vai mais devagar | `aiControl`, `evitarTraseira` |
| `controles/` | teclado (incluindo os atalhos C, M, Esc e F3), toque e controle (Gamepad API) | `readInput`, `lerControles` |
| `fisica/` | física da moto, um módulo por assunto: `perfis` (números da moto mx e trail), `direcao` (guidão), `motor`, `chao`, `ar`, `contato` (borda do mundo, ladeira e as outras motos), `queda`, `passo` (passo fixo de 1/120 s) e `fisica` (ordena os módulos e guarda portão, deslocamento e voltas) | `physics`, `passoDeFisica`, `contatoEntreMotos` |
| `camera/` | câmeras dos jogadores e seguimento | `buildCameras`, `updateCamera` |
| `hud/` | tempos, velocímetro, minimapa, painéis da tela dividida, resultado | `el`, `flash`, `layoutHUD`, `updateHUD`, `showResults`, `drawMap` |
| `menu/` | opções e botões do menu | `optGroup`, `refreshMenu` |

Regras:

- Scripts comuns, não módulos: os arquivos compartilham o escopo global (`let`, `const` e funções de topo), e a ordem dos `<script>` em `index.html` é a ordem em que o código roda. Não mude essa ordem sem motivo. Módulos (`import`) quebram o duplo clique, porque o Chrome bloqueia módulos locais em `file://`.
- Todo arquivo `.js` começa com `'use strict';`. Não há IIFE, build nem camada de compatibilidade.
- O three.js só publica módulos desde a r160, então `render/vendor/three.js` é um script comum gerado por `npm run empacotar` (esbuild, a partir de `node_modules/three`); `window.THREE` inclui `GLTFLoader` e `KTX2Loader`. Não edite os arquivos de `render/vendor/`; para subir a versão, mude `three` no `package.json` e rode `npm run empacotar`.
- Modelos `.glb` e texturas `.ktx2` não carregam por fetch em `file://`: ponha-os em `ativos/fontes/` (nome `<id>.glb`, ou `<id>.<nível>.ktx2` com nível 0 alta, 1 média, 2 baixa) e rode `npm run ativos`, que gera `ativos/dados/*.js` (base64) e `ativos/manifesto.js`. O jogo só espera a carga dos ativos do manifesto antes de montar o mundo, com a barra de progresso do `#loading`.
- Cores: a gestão de cor da r187 está ligada. Hex e `setHSL(..., THREE.SRGBColorSpace)` já entram convertidos; texturas de cor levam `colorSpace=THREE.SRGBColorSpace`; atributos de vértice são lineares. Luzes são em unidades físicas (as intensidades dos climas valem ×π em `LUZ`).
- Um arquivo novo entra na pasta da feature a que pertence, com `<script>` (e `<link>`, se tiver CSS) em `index.html`. Cores e botões comuns ficam em `nucleo/nucleo.css`.
- As amostras de som ficam embutidas em `audio/amostras.js` (base64), porque `file://` não deixa buscar arquivos. Esse arquivo é gerado por `node audio/preparar-amostras.js` (baixa as gravações CC0 listadas em `audio/CREDITOS.md`); não edite à mão.
- `node testes/suporte/conferir-divisao.js` (`npm run conferir`) prova que o código das pastas é o do `index.html` de antes da divisão (commit `ea86f6c`). Só vale para a divisão original: depois da primeira mudança de jogo ele passa a apontar a diferença, e quem muda o jogo de propósito não precisa dele.

## Como testar

Os testes são 15 jornadas Playwright que abrem o `index.html` por `file://` num Chromium sem tela (SwiftShader) e só enxergam o que o jogador enxerga: texto, minimapa, classes do DOM, fotos e a posição dos elementos do menu na janela. As exceções são a jornada 10 (som), que lê `riders`, `cams` e `AUD`, tira as motos da CPU do lugar e chama `engineSound` direto, porque o som só existe no grafo de áudio de mentira, os dois testes de contato da jornada 6 (online), que põem a moto do convidado ao lado e atrás da do anfitrião e leem as posições (`S`, `riders`), porque encostar as motos pelas teclas com a rede no meio não é repetível, e a jornada 11 (modos e recordes), que no teste da passagem de ré põe a moto do P1 antes e depois da linha (`S`, `P`, `SAMP`, `terrainH`), porque nenhuma tecla leva a moto de ré. A jornada 14 (eliminação) sabe onde a câmera está pelo ouvinte do áudio de mentira (`window.__somLer().ouvinte`), que o jogo põe na câmera. A jornada 15 (ativos) chama `Ativos` direto.

- `npm ci` e `npx playwright install chromium` uma vez; depois `npm test` (perto de 1 minuto na máquina local, menos de 5 no CI).
- Uma jornada só: `npx playwright test testes/03`.
- `npm run quebrar` aplica as quebras deliberadas de cada jornada (e do banco de medidas), uma por vez, numa cópia do jogo e exige que a jornada falhe. Rode depois de mexer nos testes.

Banco de medidas (`testes/banco/`): roda a física do jogo no Node, sem navegador, carregando os mesmos arquivos do `index.html` (`carregar.js`). `medir.js` mede 0 a 100, velocidade máxima, frenagem, raio e força de curva, saltos por velocidade e pousos nas pistas 4321, 1234, 5678 e 8888 (`node testes/banco/medir.js`); `banco.spec.js` compara com `testes/dados/medidas-base.json` (1% de tolerância), confere o tempo do guidão a 30, 60 e 144 fps e confere que, sem gás nem freio no chão plano, a moto parada fica parada e a que rola para a frente ou de ré para (`semTeclas`). `contato.spec.js` põe duas motos num chão plano e confere o contato entre elas. Mudou a física de propósito: confirme a causa e regere o arquivo com `node testes/banco/medir.js > testes/dados/medidas-base.json`.

Contato entre motos (`fisica/contato.js`): cada moto é uma cápsula de 2,1 m por 0,8 m. Depois do passo de todas as motos, `contatoEntreMotos` afasta os pares que se sobrepõem; encostar tira 5% da velocidade, bater por trás com mais de 25 km/h de diferença derruba quem bate (menos nos 3 s depois da largada), e a moto que volta à pista fica 1,5 s sem contato. Online, só se mexem as motos que este computador simula; as remotas ficam onde a rede disse, e o formato das mensagens não muda.

O guidão (`rd.steerIn` é o que o jogador quer; `rd.steer` é onde o guidão está) anda no passo da física: chega a 90% em 0,12 s em qualquer fps. A CPU escreve `steerIn` e o guidão dela vai direto.

Como o resultado fica repetível, em `testes/suporte/`:

- `pagina.js`: relógio virtual (`performance.now` e `requestAnimationFrame` só andam quando o teste manda), `Math.random` com semente e áudio de mentira: guarda o grafo que o jogo monta e, por fonte, diz a amostra, a velocidade, o volume até a saída e a posição (`window.__somLer()`, lido pela jornada 10).
- `jogo.js`: abre a página, serve o PeerJS de `node_modules` no endereço do CDN e embrulha o renderizador quando o script do three.js atribui `window.THREE`, desliga o desenho 3D enquanto avança quadros e liga só para a foto. Qualquer erro no console reprova o teste, salvo os que a jornada declara com `tirarErros()`.
- `peer-falso.js` e `relay.js`: PeerJS de mentira; o Playwright encaminha as mensagens entre páginas. Um `relay.fantasma()` é um convidado que só existe na rede de teste e manda o estado que o teste quiser (`enviar`).
- `pagina.js` também finge os controles: `j.controle(i, {eixos, botoes})` muda o estado do controle `i` (jornada 12).
- `gravar.js`: grava as teclas do P1 em `testes/dados/`: `p1-teclas.json`, a corrida inteira (jornadas 3 e 10), e `p1-teclas-contramao.json`, a mesma corrida com uma meia-volta depois da 1ª volta que passa pela linha na contramão e volta a cruzá-la (jornada 3). Regrave (`npm run gravar`) se a física, a largada ou a pilotagem das CPUs mudarem; as jornadas 3, 11, 13 e 14 têm tempos escritos que saem dessas teclas.
- A semente do `Math.random` é refeita antes de cada ação que importa (código da pista, clima, largada); o passo é de 1/60 s.

O three.js sorteia um UUID por objeto criado com `Math.random`, então subir a versão dele ou criar objetos a mais desloca a sequência das CPUs: na troca da r128 para a r187, as jornadas 3 e 14 mantiveram os tempos do P1 da corrida inteira e mudaram posições, saídas e tempos das CPUs, e `p1-teclas-contramao.json` foi regravado, porque as CPUs, agora em outro lugar, encostavam no P1 e o prendiam antes da chegada.

Fotos de referência ficam em `testes/fotos/` e vêm do Ubuntu do CI, porque fontes e rasterização mudam de sistema para sistema. Em outra máquina as fotos podem divergir por fonte; não as commite. Para atualizá-las de propósito (visual mudou de propósito): Actions > testes > Run workflow com "atualizar_fotos", baixe o artefato `fotos-de-referencia` para `testes/fotos/` e commite. Valores de HUD, tempos e tabelas escritos nos testes saem de uma corrida determinística; se a mudança de jogo for intencional, confirme a causa antes de retipá-los.

`DIRT_LINE_HTML=/caminho/outro/index.html npm test` roda as jornadas contra outra cópia do jogo; a cópia leva junto as pastas (`testes/suporte/copiar-jogo.js` faz isso).
