'use strict';

/* ------------------------------------------------------------------ poeira */
let dust,dustPos,dustVel,dustLife,DN=340,dcur=0;
// as cores dos sprites estão calibradas para toneMappingExposure=2.7 (valores antigos × 1.9/2.7, em sRGB): refaça a conta se a exposição mudar
function texturaCor(cv){const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;return t;}
function buildDust(){
  const cv=document.createElement('canvas');cv.width=64;cv.height=64;
  const g=cv.getContext('2d');
  const rg=g.createRadialGradient(32,32,1,32,32,31);
  rg.addColorStop(0,'rgba(190,173,150,.95)');
  rg.addColorStop(.5,'rgba(180,163,140,.4)');
  rg.addColorStop(1,'rgba(175,158,134,0)');
  g.fillStyle=rg;g.fillRect(0,0,64,64);
  dustPos=new Float32Array(DN*3);dustVel=new Float32Array(DN*3);dustLife=new Float32Array(DN);
  for(let i=0;i<DN;i++)dustPos[i*3+1]=-999;
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(dustPos,3));
  dust=new THREE.Points(geo,new THREE.PointsMaterial({
    size:1.7,map:texturaCor(cv),transparent:true,
    depthWrite:false,opacity:.72,sizeAttenuation:true}));
  dust.frustumCulled=false;scene.add(dust);
}
function emitDust(x,y,z,vx,vz,amount){
  for(let n=0;n<amount;n++){
    const i=dcur=(dcur+1)%DN;
    dustPos[i*3]=x+(Math.random()-0.5)*0.5;
    dustPos[i*3+1]=y+0.12;
    dustPos[i*3+2]=z+(Math.random()-0.5)*0.5;
    dustVel[i*3]=-vx*0.22+(Math.random()-0.5)*1.6;
    dustVel[i*3+1]=0.9+Math.random()*1.6;
    dustVel[i*3+2]=-vz*0.22+(Math.random()-0.5)*1.6;
    dustLife[i]=0.85+Math.random()*0.7;
  }
}
function updateDust(dt){
  for(let i=0;i<DN;i++){
    if(dustLife[i]<=0)continue;
    dustLife[i]-=dt;
    if(dustLife[i]<=0){dustPos[i*3+1]=-999;continue;}
    dustPos[i*3]+=dustVel[i*3]*dt;
    dustPos[i*3+1]+=dustVel[i*3+1]*dt;
    dustPos[i*3+2]+=dustVel[i*3+2]*dt;
    dustVel[i*3]*=0.965;dustVel[i*3+2]*=0.965;dustVel[i*3+1]-=1.4*dt;
  }
  dust.geometry.attributes.position.needsUpdate=true;
}

/* --------------------------------------------------- torrões de terra (roost) */
let roost,rPos,rVel,rLife,RN=520,rcur=0;
function buildRoost(){
  const cv=document.createElement('canvas');cv.width=32;cv.height=32;
  const g=cv.getContext('2d');
  const rg=g.createRadialGradient(15,14,1,16,16,15);
  rg.addColorStop(0,'rgba(135,110,79,1)');
  rg.addColorStop(.62,'rgba(111,89,63,.96)');
  rg.addColorStop(1,'rgba(98,77,51,0)');
  g.fillStyle=rg;g.beginPath();g.arc(16,16,15,0,TAU);g.fill();
  rPos=new Float32Array(RN*3);rVel=new Float32Array(RN*3);rLife=new Float32Array(RN);
  for(let i=0;i<RN;i++)rPos[i*3+1]=-999;
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(rPos,3));
  roost=new THREE.Points(geo,new THREE.PointsMaterial({
    size:0.44,map:texturaCor(cv),transparent:true,
    depthWrite:false,opacity:0.95,sizeAttenuation:true}));
  roost.frustumCulled=false;scene.add(roost);
}
function emitRoost(x,y,z,fx,fz,spd,n){
  for(let k=0;k<n;k++){
    const i=rcur=(rcur+1)%RN;
    rPos[i*3]=x+(Math.random()-0.5)*0.4;
    rPos[i*3+1]=y+0.15;
    rPos[i*3+2]=z+(Math.random()-0.5)*0.4;
    const back=0.45+Math.random()*0.95;
    rVel[i*3]  =-fx*spd*back*0.6+(Math.random()-0.5)*4.2;
    rVel[i*3+1]= 3.4+Math.random()*6.2;
    rVel[i*3+2]=-fz*spd*back*0.6+(Math.random()-0.5)*4.2;
    rLife[i]=0.85+Math.random()*0.8;
  }
}
function updateRoost(dt){
  for(let i=0;i<RN;i++){
    if(rLife[i]<=0)continue;
    rLife[i]-=dt;
    if(rLife[i]<=0){rPos[i*3+1]=-999;continue;}
    rPos[i*3]  +=rVel[i*3]*dt;
    rPos[i*3+1]+=rVel[i*3+1]*dt;
    rPos[i*3+2]+=rVel[i*3+2]*dt;
    rVel[i*3+1]-=17*dt;
    if(rPos[i*3+1]<terrainH(rPos[i*3],rPos[i*3+2])){rLife[i]=0;rPos[i*3+1]=-999;}
  }
  roost.geometry.attributes.position.needsUpdate=true;
}

