# Amostras de áudio

Todas as gravações abaixo são CC0 (domínio público) e vêm do OpenGameArt. Atribuição não é exigida; fica aqui para quem quiser achar a origem. `node audio/preparar-amostras.js` baixa, corta, normaliza e gera `audio/amostras.js`.

| Uso no jogo | Gravação | Autor no OpenGameArt |
| --- | --- | --- |
| Motor (6 loops trocados pelo giro) | https://opengameart.org/content/racing-car-engine-sound-loops (recortes de um áudio em domínio público, em loop) | domasx2 |
| Vento | https://opengameart.org/content/mild-wind-background-noise (4 s, 3,5 s depois de costurar em loop) | bashar3a |
| Público | https://opengameart.org/content/crowd-shoutingspeaking-ambience (6 s, 5 s depois de costurar em loop) | starninjas |
| Pouso | https://opengameart.org/content/tree-chop-fall-thud (só a batida inicial) | kheetor |
| Torrões | https://opengameart.org/content/shovel-sound (só o raspão inicial) | themightyglider |

Os loops de motor são de carro, não de moto: não achei gravação CC0 de moto de motocross. Dá para trocar por uma gravação de moto sem mexer no código: basta manter os seis loops em ordem do mais grave ao mais agudo e ajustar `F0` em `audio/audio.js`: a faixa de giro (`F_MIN` e `F_MAX`) sai dele.
