'use strict';

/* ----------------------------------------------------------------- controle */
// Gamepad API, mapa "standard": analógico esquerdo = direção, gatilhos = gás e
// freio, analógico direito (eixo vertical) = corpo do piloto, Y = câmera e
// X = voltar à pista. O controle n da lista (por índice) é do jogador n.
const PAD={zonaMorta:0.12,antes:{}};

function aplicaZonaMorta(v){
  const a=Math.abs(v);
  return a<PAD.zonaMorta?0:Math.sign(v)*Math.min(1,(a-PAD.zonaMorta)/(1-PAD.zonaMorta));
}
// o valor, não pressed: o Chromium marca pressed com 12% de curso e o gás iria a 100% de leve
// (botão digital informa value 1 quando apertado)
function gatilho(b){return b?b.value:0;}

// lê os controles conectados; camera e voltar valem só no quadro em que o botão desce
function lerControles(){
  const todos=navigator.getGamepads?Array.from(navigator.getGamepads()):[];
  return todos.filter(g=>g&&g.connected).map(g=>{
    const b=i=>!!(g.buttons[i]&&g.buttons[i].pressed);
    const agora={camera:b(3),voltar:b(2)};
    const antes=PAD.antes[g.index]||{};
    PAD.antes[g.index]=agora;
    return {
      dir:aplicaZonaMorta(g.axes[0]||0),
      gas:gatilho(g.buttons[7]),freio:gatilho(g.buttons[6]),
      corpo:-aplicaZonaMorta(g.axes[3]||0),   // analógico para cima = corpo para frente
      camera:agora.camera&&!antes.camera,voltar:agora.voltar&&!antes.voltar
    };
  });
}

addEventListener('gamepadconnected',()=>flash('CONTROLE CONECTADO'));
addEventListener('gamepaddisconnected',()=>flash('CONTROLE DESCONECTADO'));
