'use strict';

function renderScene(){
  const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
  renderer.shadowMap.needsUpdate=true;
  if(!cams.length){renderer.render(scene,camera);return;}
  if(cams.length<2){
    renderer.setScissorTest(false);
    renderer.setViewport(0,0,w,h);
    cams[0].aspect=w/h;cams[0].updateProjectionMatrix();
    renderer.render(scene,cams[0]);
    return;
  }
  // tela dividida: jogador 1 em cima, jogador 2 embaixo
  const hh=Math.floor(h/2);
  renderer.setScissorTest(true);
  renderer.setViewport(0,h-hh,w,hh);renderer.setScissor(0,h-hh,w,hh);
  cams[0].aspect=w/hh;cams[0].updateProjectionMatrix();
  renderer.render(scene,cams[0]);
  renderer.shadowMap.needsUpdate=false;      // sombra já foi calculada neste quadro
  renderer.setViewport(0,0,w,hh);renderer.setScissor(0,0,w,hh);
  cams[1].aspect=w/hh;cams[1].updateProjectionMatrix();
  renderer.render(scene,cams[1]);
  renderer.setScissorTest(false);
}

