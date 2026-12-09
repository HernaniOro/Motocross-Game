'use strict';

/* ------------------------------------------------------------------- mundo */
function disposeGroup(g){
  g.traverse(o=>{
    if(o.geometry)o.geometry.dispose();
    if(o.material){
      if(Array.isArray(o.material))o.material.forEach(m=>{if(m.map)m.map.dispose();m.dispose();});
      else{if(o.material.map)o.material.map.dispose();o.material.dispose();}
    }
  });
}
function buildWorld(){
  scene.remove(world);disposeGroup(world);
  world=new THREE.Group();scene.add(world);
  decorShadow=[];lowDetail=[];
  rnd=mulberry32(seed);
  buildTrackData();
  buildBuckets();
  buildHeightmap();
  terrainMesh=makeTerrainMesh();world.add(terrainMesh);
  decorate();
  linearizar(world);
  buildMapPath();
  el('seedNote').textContent='pista #'+seed+' · '+Math.round(totalLen)+' m · '+features.length+' obstáculos';
  el('seedInput').value=seed;
  mostrarRecorde();
}

