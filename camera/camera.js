'use strict';

/* ------------------------------------------------------------------ câmera */
const _cf=new THREE.Vector3(),camTarget=new THREE.Vector3(),look=new THREE.Vector3();
let cams=[];

function buildCameras(){
  cams.forEach(c=>scene.remove(c));
  cams=humans.map(()=>{const c=new THREE.PerspectiveCamera(62,1,0.4,900);scene.add(c);return c;});
  if(cams[0])camera=cams[0];
}

