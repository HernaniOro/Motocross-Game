'use strict';

// reflexo do metal: PMREM gerado a partir do céu (refeito se o contexto cair)
function makeEnv(){
  if(!skyCanvas)return;
  try{
    const envSrc=new THREE.CanvasTexture(skyCanvas);
    envSrc.colorSpace=THREE.SRGBColorSpace;
    envSrc.mapping=THREE.EquirectangularReflectionMapping;
    const pm=new THREE.PMREMGenerator(renderer);
    pm.compileEquirectangularShader();
    scene.environment=pm.fromEquirectangular(envSrc).texture;
    envSrc.dispose();pm.dispose();
  }catch(e){scene.environment=null;}
}
makeEnv();

// desde a r155 a luz é em unidades físicas: as intensidades pensadas para a r128 valem ×π
const LUZ=Math.PI;
const hemi=new THREE.HemisphereLight(0x9EC4EC,0x54391F,0.28*LUZ);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xFFDFA6,1.5*LUZ);
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.camera.left=-34;sun.shadow.camera.right=34;
sun.shadow.camera.top=34;sun.shadow.camera.bottom=-34;
sun.shadow.camera.near=1;sun.shadow.camera.far=200;
sun.shadow.bias=-0.0004;
sun.shadow.normalBias=0.07;
scene.add(sun,sun.target);

let world=new THREE.Group();scene.add(world);
let decorShadow=[],terrainMesh=null,lowDetail=[];

