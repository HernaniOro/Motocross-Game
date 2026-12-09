'use strict';

/* ------------------------------------------------- textura do chão */
let dirtTex=null,dirtNrm=null,dirtRough=null;
function buildDirtTextures(){
  const N=512;
  const c=document.createElement('canvas');c.width=c.height=N;
  const g=c.getContext('2d');
  g.fillStyle='#EDE9E2';g.fillRect(0,0,N,N);
  for(let i=0;i<3000;i++){                     // manchas de terra
    const x=Math.random()*N,y=Math.random()*N,r=1.5+Math.random()*9;
    const v=196+Math.random()*58|0;
    g.fillStyle='rgba('+v+','+(v-5)+','+(v-13)+','+(0.08+Math.random()*0.22)+')';
    g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
  }
  for(let i=0;i<900;i++){                      // pedriscos e torrões
    const x=Math.random()*N,y=Math.random()*N,r=0.6+Math.random()*2.4;
    const v=140+Math.random()*80|0;
    g.fillStyle='rgba('+v+','+v+','+(v-6)+',0.55)';
    g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
  }
  for(let i=0;i<260;i++){                      // riscos de pneu
    const x=Math.random()*N,y=Math.random()*N,l=8+Math.random()*30,a=Math.random()*TAU;
    g.strokeStyle='rgba(120,110,98,'+(0.1+Math.random()*0.2)+')';
    g.lineWidth=0.8+Math.random()*1.8;
    g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke();
  }
  dirtTex=new THREE.CanvasTexture(c);
  dirtTex.wrapS=dirtTex.wrapT=THREE.RepeatWrapping;
  dirtTex.colorSpace=THREE.SRGBColorSpace;
  dirtTex.anisotropy=renderer.capabilities.getMaxAnisotropy();
  // a rugosidade é dado, não cor: uma textura sRGB seria decodificada ao ler e deixaria o chão mais lustroso
  dirtRough=dirtTex.clone();
  dirtRough.colorSpace=THREE.NoColorSpace;
  dirtRough.needsUpdate=true;

  // normal map derivado do brilho da própria textura
  const src=g.getImageData(0,0,N,N).data;
  const nc=document.createElement('canvas');nc.width=nc.height=N;
  const ng=nc.getContext('2d');
  const out=ng.createImageData(N,N);
  const L=(x,y)=>{x=(x+N)%N;y=(y+N)%N;const i=(y*N+x)*4;return (src[i]+src[i+1]+src[i+2])/765;};
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const dx=(L(x+1,y)-L(x-1,y))*2.4, dy=(L(x,y+1)-L(x,y-1))*2.4;
    const len=Math.hypot(-dx,-dy,1),i=(y*N+x)*4;
    out.data[i]=(-dx/len*0.5+0.5)*255;
    out.data[i+1]=(-dy/len*0.5+0.5)*255;
    out.data[i+2]=(1/len*0.5+0.5)*255;
    out.data[i+3]=255;
  }
  ng.putImageData(out,0,0);
  dirtNrm=new THREE.CanvasTexture(nc);
  dirtNrm.wrapS=dirtNrm.wrapT=THREE.RepeatWrapping;
  dirtNrm.anisotropy=renderer.capabilities.getMaxAnisotropy();
}

