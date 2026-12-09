'use strict';

// ---- renderer ----
const canvas=document.getElementById('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate=false;   // uma atualização por quadro, mesmo com tela dividida
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=2.7;

const scene=new THREE.Scene();
const HAZE=0xC6BCA8;
scene.fog=new THREE.FogExp2(HAZE,0.0021);

let camera=new THREE.PerspectiveCamera(62,1,0.4,900);   // substituída pelas câmeras dos jogadores
scene.add(camera);

