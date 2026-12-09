'use strict';

function setQuality(q){
  quality=clamp(q,0,2);
  el('qual').textContent=['Qualidade: alta','Qualidade: média','Qualidade: baixa'][quality];
  Ativos.definirNivel(quality);
  renderer.shadowMap.enabled=(quality<2);
  const sz=quality===0?2048:1024;
  sun.shadow.mapSize.set(sz,sz);
  if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}
  decorShadow.forEach(m=>{m.castShadow=(quality===0);});
  if(terrainMesh){                       // modo leve: sem normal map e sem sombra do relevo
    const tm=terrainMesh.material;
    const wantN=(quality<2)?dirtNrm:null;
    if(tm.normalMap!==wantN){tm.normalMap=wantN;tm.needsUpdate=true;}
    terrainMesh.castShadow=(quality<2);
  }
  lowDetail.forEach(m=>{m.visible=(quality<2);});
  resize();
}
el('qual').addEventListener('click',function(){setQuality((quality+1)%3);});

