'use strict';

/* -------------------------------------------------------------- cenário */
// o Lambert da r187 não tem flatShading; o Phong sem brilho dá a mesma luz difusa com faces chapadas
function facetada(opcoes){
  return new THREE.MeshPhongMaterial(Object.assign({specular:0x000000,shininess:0,flatShading:true},opcoes));
}

function decorate(){
  // estacas de borda (branco/vermelho)
  const poleG=new THREE.CylinderGeometry(0.075,0.075,1.25,6);
  const white=[],red=[];
  const step=Math.round(15/dsm);
  for(let i=0;i<SAMP;i+=step){
    for(const s of [-1,1]){
      const off=HW+1.1;
      const x=P[i].x+T[i].rx*off*s, z=P[i].z+T[i].rz*off*s;
      const y=terrainH(x,z)+0.6;
      ((i/step)%2===0?white:red).push([x,y,z]);
    }
  }
  const mk=(list,color)=>{
    const m=new THREE.InstancedMesh(poleG,new THREE.MeshLambertMaterial({color}),list.length);
    const mtx=new THREE.Matrix4();
    list.forEach((p,n)=>{mtx.makeTranslation(p[0],p[1],p[2]);m.setMatrixAt(n,mtx);});
    m.castShadow=true;m.instanceMatrix.needsUpdate=true;world.add(m);
  };
  if(white.length)mk(white,0xF0EAE0);
  if(red.length)mk(red,0xC8321C);

  // fardos de feno nas curvas fortes
  const bales=[];
  for(let i=0;i<SAMP;i+=Math.round(9/dsm)){
    if(bank[i]>0.45&&rnd()<0.5){
      const s=bankSide[i],off=HW+3.4+rnd()*1.2;
      const x=P[i].x+T[i].rx*off*s,z=P[i].z+T[i].rz*off*s;
      bales.push([x,terrainH(x,z)+0.42,z,Math.atan2(T[i].x,T[i].z)]);
    }
  }
  if(bales.length){
    const bg=new THREE.BoxGeometry(1.5,0.85,0.9);
    const bm=new THREE.InstancedMesh(bg,new THREE.MeshLambertMaterial({color:0xC9A85C}),bales.length);
    const o=new THREE.Object3D();
    bales.forEach((b,n)=>{o.position.set(b[0],b[1],b[2]);o.rotation.set(0,b[3],0);o.updateMatrix();bm.setMatrixAt(n,o.matrix);});
    bm.castShadow=true;bm.receiveShadow=true;bm.instanceMatrix.needsUpdate=true;world.add(bm);
  }

  // ---------------- mata fechada ----------------
  // copas irregulares de blocos sobrepostos em vez de um cone só, sub-bosque
  // e algumas araucárias — o desenho de mata do sul, não pinheiral de cartão
  const o=new THREE.Object3D();
  const trunkG=new THREE.CylinderGeometry(0.14,0.32,6.4,5,1,true);
  // copa facetada e deformada: esfera lisa lê como bolha de plástico
  const folha=(sd)=>{
    const g=new THREE.IcosahedronGeometry(1,0);
    const pa=g.attributes.position;
    for(let i=0;i<pa.count;i++){
      const X=pa.getX(i),Y=pa.getY(i),Z=pa.getZ(i);
      // função da posição: vértices duplicados recebem o mesmo desvio, sem rasgar
      const d=1+0.34*Math.sin(X*4.1+sd)*Math.cos(Y*3.3-sd)+0.22*Math.sin(Z*2.7+sd*2);
      pa.setXYZ(i,X*d,Y*(0.82+0.3*d),Z*d);
    }
    g.computeVertexNormals();
    // oclusão assada na copa: escuro por baixo, claro no topo.
    // é o que separa "massa de folhagem" de "bola verde".
    const cl=new Float32Array(pa.count*3);
    let mnY=1e9,mxY=-1e9;
    for(let i=0;i<pa.count;i++){const y=pa.getY(i);if(y<mnY)mnY=y;if(y>mxY)mxY=y;}
    for(let i=0;i<pa.count;i++){
      const t=clamp((pa.getY(i)-mnY)/Math.max(0.001,mxY-mnY),0,1);
      const k=0.6+Math.pow(t,0.75)*0.62;
      cl[i*3]=k;cl[i*3+1]=k*1.02;cl[i*3+2]=k*0.94;
    }
    g.setAttribute('color',new THREE.BufferAttribute(cl,3));
    return g;
  };
  const blobG=folha(1.7), blobG2=folha(4.3), blobG3=folha(8.1);
  const blobVar=[blobG,blobG2,blobG3];
  const araTrunkG=new THREE.CylinderGeometry(0.16,0.36,11.5,5,1,true);
  const pinhoTroncoG=new THREE.CylinderGeometry(0.12,0.3,9.5,5,1,true);
  const pinhoCopaG=new THREE.ConeGeometry(1,1,8);

  const mata=[],ara=[],mato=[],pinho=[];
  let tries=0;
  const livre=(x,z,folga)=>{
    if(Math.hypot(x,z)>HALF-6)return false;
    const ns=nearestSample(x,z,2);
    if(ns&&ns.d<folga)return false;
    return maskAt(x,z)<=0.06;
  };
  // parede de mata acompanhando a pista, mais densa perto da borda
  const sorteia=(faixaMin,faixaMax)=>{
    const r=rnd();
    if(r<0.78){                                   // parede rente à pista
      const i=Math.floor(rnd()*SAMP);
      const off=(HW+faixaMin+Math.pow(rnd(),0.55)*faixaMax)*(rnd()<0.5?-1:1);
      return [P[i].x+T[i].rx*off,P[i].z+T[i].rz*off];
    }
    if(r<0.92){                                   // anel fechado na borda do mundo
      const a=rnd()*TAU,rad=192+rnd()*58;
      return [Math.cos(a)*rad,Math.sin(a)*rad];
    }
    return [(rnd()-0.5)*WORLD*0.95,(rnd()-0.5)*WORLD*0.95];
  };
  while(mata.length<2400&&tries<120000){
    tries++;
    const [x,z]=sorteia(4,30);
    if(!livre(x,z,HW+4.5))continue;
    mata.push([x,terrainH(x,z),z,0.8+rnd()*1.15,rnd()*TAU,rnd()]);
  }
  tries=0;
  while(pinho.length<340&&tries<20000){           // pinheiros altos
    tries++;
    const [x,z]=sorteia(8,48);
    if(!livre(x,z,HW+7))continue;
    pinho.push([x,terrainH(x,z),z,0.85+rnd()*0.95,rnd()*TAU]);
  }
  tries=0;
  while(ara.length<150&&tries<12000){
    tries++;
    const [x,z]=sorteia(14,60);
    if(!livre(x,z,HW+12))continue;
    ara.push([x,terrainH(x,z),z,0.85+rnd()*0.75,rnd()*TAU]);
  }
  tries=0;
  while(mato.length<2400&&tries<60000){
    tries++;
    const i=Math.floor(rnd()*SAMP);
    const off=(HW+2.0+Math.pow(rnd(),0.9)*34)*(rnd()<0.5?-1:1);
    const x=P[i].x+T[i].rx*off,z=P[i].z+T[i].rz*off;
    if(!livre(x,z,HW+3))continue;
    mato.push([x,terrainH(x,z),z,0.6+rnd()*1.1,rnd()*TAU]);
  }

  const mkInst=(geo,n,color,facetado)=>{
    const im=new THREE.InstancedMesh(geo,
      facetado!==false?facetada({color:color,vertexColors:!!geo.attributes.color})
                      :new THREE.MeshLambertMaterial({color:color,vertexColors:!!geo.attributes.color}),n);
    im.castShadow=(quality===0);im.receiveShadow=true;
    decorShadow.push(im);world.add(im);return im;
  };
  const tmM=mkInst(trunkG,mata.length,0x6E5137,false);
  const blobM=[mkInst(blobVar[0],mata.length,0x5A8A34),mkInst(blobVar[1],mata.length,0x4C7529)];
  const araT=mkInst(araTrunkG,ara.length,0x60472F,false);
  const araC=mkInst(blobVar[1],ara.length,0x3E6B2C);
  const bushM=mkInst(blobVar[2],mato.length,0x5E8A33);
  const pinT=mkInst(pinhoTroncoG,pinho.length,0x5C4530,false);
  const pinC=mkInst(pinhoCopaG,pinho.length*3,0x3A6428);
  const cc=new THREE.Color();

  pinho.forEach((t,n)=>{
    const [x,y,z,sc,rot]=t;
    o.position.set(x,y+4.75*sc,z);o.rotation.set(0,rot,0);o.scale.setScalar(sc);o.updateMatrix();
    pinT.setMatrixAt(n,o.matrix);
    const v=Math.random();
    for(let k=0;k<3;k++){                            // copa em três andares
      const r=(3.0-k*0.75)*sc, h=(5.2-k*1.1)*sc;
      o.position.set(x,y+(5.0+k*2.6)*sc,z);
      o.rotation.set(0,rot+k*0.7,0);
      o.scale.set(r,h,r);o.updateMatrix();
      pinC.setMatrixAt(n*3+k,o.matrix);
      cc.setHSL(0.28+v*0.03,0.44+v*0.13,0.27+v*0.1+k*0.02,THREE.SRGBColorSpace);pinC.setColorAt(n*3+k,cc);
    }
    cc.setHSL(0.08,0.28,0.25+v*0.08,THREE.SRGBColorSpace);pinT.setColorAt(n,cc);
  });
  mata.forEach((t,n)=>{
    const [x,y,z,sc,rot,v]=t;
    o.position.set(x,y+3.2*sc,z);o.rotation.set(0,rot,0);o.scale.setScalar(sc);o.updateMatrix();
    tmM.setMatrixAt(n,o.matrix);
    cc.setHSL(0.09,0.3,0.27+v*0.1,THREE.SRGBColorSpace);tmM.setColorAt(n,cc);
    // três blocos de copa, cada um com deslocamento e achatamento próprios
    const B=[[0,6.5,0,2.6,2.0],[1.15,5.5,0.6,1.9,1.5]];
    for(let k=0;k<2;k++){
      const b=B[k];
      const jx=(v*7%1-0.5)*0.5, jz=((v*13)%1-0.5)*0.5;
      o.position.set(x+(b[0]+jx)*sc,y+b[1]*sc,z+(b[2]+jz)*sc);
      o.rotation.set(v*3,rot+k,v*2);
      o.scale.set(b[3]*sc,b[4]*sc,b[3]*sc);
      o.updateMatrix();
      blobM[k].setMatrixAt(n,o.matrix);
      cc.setHSL(0.235+v*0.05+k*0.006,0.38+v*0.16,0.35+v*0.16+k*0.03,THREE.SRGBColorSpace);
      blobM[k].setColorAt(n,cc);
    }
  });
  ara.forEach((t,n)=>{
    const [x,y,z,sc,rot]=t;
    o.position.set(x,y+5.75*sc,z);o.rotation.set(0,rot,0);o.scale.setScalar(sc);o.updateMatrix();
    araT.setMatrixAt(n,o.matrix);
    o.position.set(x,y+11.8*sc,z);o.rotation.set(0,rot,0);
    o.scale.set(4.2*sc,1.0*sc,4.2*sc);o.updateMatrix();   // copa em guarda-chuva
    araC.setMatrixAt(n,o.matrix);
    cc.setHSL(0.27,0.44,0.31+Math.random()*0.08,THREE.SRGBColorSpace);araC.setColorAt(n,cc);
  });
  mato.forEach((t,n)=>{
    const [x,y,z,sc,rot]=t;
    o.position.set(x,y+0.35*sc,z);o.rotation.set(rot*0.3,rot,rot*0.2);
    o.scale.set(sc*1.15,sc*0.7,sc*1.15);o.updateMatrix();
    bushM.setMatrixAt(n,o.matrix);
    const v=Math.random();
    cc.setHSL(0.22+v*0.06,0.36+v*0.18,0.37+v*0.16,THREE.SRGBColorSpace);bushM.setColorAt(n,cc);
  });
  lowDetail.push(bushM);
  // serrapilheira: onde a mata fecha, o chão escurece. Sem isso vira gramado com árvore em cima.
  (function chaoDeMata(){
    if(!terrainMesh)return;
    const ca=terrainMesh.geometry.attributes.color;
    const marca=(x,z,raio,forca)=>{
      const i0=Math.max(0,Math.floor((x-raio+HALF)/CELL)),i1=Math.min(GRID-1,Math.ceil((x+raio+HALF)/CELL));
      const j0=Math.max(0,Math.floor((z-raio+HALF)/CELL)),j1=Math.min(GRID-1,Math.ceil((z+raio+HALF)/CELL));
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
        const px=-HALF+i*CELL,pz=-HALF+j*CELL;
        const d=Math.hypot(px-x,pz-z);
        if(d>raio)continue;
        const idx=j*GRID+i;
        if(M[idx]>0.3)continue;                       // não suja a pista
        const k=1-forca*(1-d/raio);
        ca.setXYZ(idx,ca.getX(idx)*k,ca.getY(idx)*k*1.01,ca.getZ(idx)*k*0.96);
      }
    };
    mata.forEach(t=>marca(t[0],t[2],3.4*t[3],0.2));
    pinho.forEach(t=>marca(t[0],t[2],3.0*t[3],0.18));
    ara.forEach(t=>marca(t[0],t[2],4.2*t[3],0.16));
    ca.needsUpdate=true;
  })();

  [tmM,araT,araC,bushM,pinT,pinC].concat(blobM).forEach(im=>{
    im.instanceMatrix.needsUpdate=true;
    if(im.instanceColor)im.instanceColor.needsUpdate=true;
  });

  // tufos de grama
  (function grass(){
    const c=document.createElement('canvas');c.width=64;c.height=64;
    const g2=c.getContext('2d');
    for(let n=0;n<16;n++){
      const bx=6+Math.random()*52;
      g2.strokeStyle=['#6E8A3A','#8AA24A','#57722E','#9AA845'][n%4];
      g2.lineWidth=2.4+Math.random()*2;
      g2.beginPath();g2.moveTo(bx,64);
      g2.quadraticCurveTo(bx+(Math.random()-0.5)*22,36,bx+(Math.random()-0.5)*30,6+Math.random()*20);
      g2.stroke();
    }
    const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
    const gg=new THREE.BufferGeometry();
    const v=[],uv=[],ix=[];
    [[1,0],[0,1]].forEach((ax,q)=>{
      const o=q*4;
      v.push(-0.45*ax[0],0,-0.45*ax[1], 0.45*ax[0],0,0.45*ax[1],
              0.45*ax[0],0.7,0.45*ax[1], -0.45*ax[0],0.7,-0.45*ax[1]);
      uv.push(0,0, 1,0, 1,1, 0,1);
      ix.push(o,o+1,o+2, o,o+2,o+3);
    });
    gg.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
    gg.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    gg.setIndex(ix);gg.computeVertexNormals();
    const list=[],ob=new THREE.Object3D();
    let tr=0;
    while(list.length<1500&&tr<26000){
      tr++;
      const i=Math.floor(rnd()*SAMP);
      const off=(HW+1.0+rnd()*11)*(rnd()<0.5?-1:1);
      const x=P[i].x+T[i].rx*off, z=P[i].z+T[i].rz*off;
      if(Math.hypot(x,z)>HALF-6)continue;
      if(maskAt(x,z)>0.25)continue;
      ob.position.set(x,terrainH(x,z)-0.05,z);
      ob.rotation.set(0,rnd()*TAU,0);
      ob.scale.setScalar(0.85+rnd()*1.05);
      ob.updateMatrix();list.push(ob.matrix.clone());
    }
    if(!list.length)return;
    const gm=new THREE.InstancedMesh(gg,new THREE.MeshLambertMaterial({
      map:tex,alphaTest:0.42,side:THREE.DoubleSide}),list.length);
    const gc=new THREE.Color();
    list.forEach((m,n)=>{gm.setMatrixAt(n,m);
      const v=Math.random();gc.setHSL(0.2+v*0.07,0.32+v*0.18,0.47+v*0.2,THREE.SRGBColorSpace);gm.setColorAt(n,gc);});
    if(gm.instanceColor)gm.instanceColor.needsUpdate=true;
    lowDetail.push(gm);
    gm.instanceMatrix.needsUpdate=true;world.add(gm);
  })();

  // pedras
  // pedra lisa não existe: deforma o poliedro e enterra parte dela
  const pedraGeo=(sd)=>{
    const g=new THREE.DodecahedronGeometry(1,0);
    const pa=g.attributes.position;
    for(let i=0;i<pa.count;i++){
      const X=pa.getX(i),Y=pa.getY(i),Z=pa.getZ(i);
      const d=1+0.3*Math.sin(X*5.3+sd)*Math.cos(Z*4.1-sd)+0.18*Math.sin(Y*6.7+sd);
      pa.setXYZ(i,X*d,Y*d,Z*d);
    }
    g.computeVertexNormals();return g;
  };
  const rockG=pedraGeo(2.1);
  const rocks=[];
  for(let n=0;n<230;n++){
    const x=(rnd()-0.5)*WORLD*0.92,z=(rnd()-0.5)*WORLD*0.92;
    const ns=nearestSample(x,z,2);
    if(ns&&ns.d<HW+5)continue;
    const sc=0.35+Math.pow(rnd(),1.7)*1.5;
    o.position.set(x,terrainH(x,z)+sc*0.16,z);       // parte enterrada
    o.scale.set(sc*(0.8+rnd()*0.6),sc*(0.45+rnd()*0.5),sc*(0.8+rnd()*0.6));
    o.rotation.set(rnd()*3,rnd()*3,rnd()*3);o.updateMatrix();
    rocks.push(o.matrix.clone());
  }
  const rm=new THREE.InstancedMesh(rockG,facetada({color:0x7A6B5B}),rocks.length);
  const rc=new THREE.Color();
  rocks.forEach((m,n)=>{rm.setMatrixAt(n,m);
    const v=rnd();rc.setHSL(0.08,0.1+v*0.08,0.3+v*0.16,THREE.SRGBColorSpace);rm.setColorAt(n,rc);});
  if(rm.instanceColor)rm.instanceColor.needsUpdate=true;
  rm.instanceMatrix.needsUpdate=true;rm.castShadow=(quality===0);rm.receiveShadow=true;decorShadow.push(rm);world.add(rm);

  // poças: refletem o céu pelo mapa de ambiente e dão leitura de barro molhado
  (function pocas(){
    const geo=new THREE.CircleGeometry(1,14);
    const mat=new THREE.MeshStandardMaterial({
      color:0x241A10,roughness:0.09,metalness:0.05,
      transparent:true,opacity:0.9});
    const im=new THREE.InstancedMesh(geo,mat,46);
    const ob=new THREE.Object3D();
    let n=0,tr=0;
    while(n<46&&tr<4000){
      tr++;
      const i=Math.floor(rnd()*SAMP);
      if(featH[i]>0.25)continue;                       // longe das rampas
      const off=(rnd()*2-1)*(HW-1.1);
      const x=P[i].x+T[i].rx*off,z=P[i].z+T[i].rz*off;
      const h=terrainH(x,z);
      // só onde é realmente plano, senão a poça flutua
      if(Math.abs(terrainH(x+1.4,z)-h)>0.09||Math.abs(terrainH(x,z+1.4)-h)>0.09)continue;
      ob.position.set(x,h+0.035,z);
      ob.rotation.set(-Math.PI/2,0,rnd()*TAU);
      ob.scale.set(0.6+rnd()*1.5,0.45+rnd()*1.1,1);
      ob.updateMatrix();im.setMatrixAt(n,ob.matrix);n++;
    }
    im.count=n;im.instanceMatrix.needsUpdate=true;
    im.renderOrder=1;world.add(im);
  })();

  // troncos caídos: mata sem chão morto parece cenário de jogo
  (function troncos(){
    const g=new THREE.CylinderGeometry(0.19,0.26,3.4,7);
    const im=new THREE.InstancedMesh(g,facetada({color:0x4A3A28}),70);
    const ob=new THREE.Object3D();let n=0,tr=0;
    while(n<70&&tr<6000){
      tr++;
      const i=Math.floor(rnd()*SAMP);
      const off=(HW+7+rnd()*34)*(rnd()<0.5?-1:1);
      const x=P[i].x+T[i].rx*off,z=P[i].z+T[i].rz*off;
      if(Math.hypot(x,z)>HALF-8||maskAt(x,z)>0.06)continue;
      const sc=0.7+rnd()*0.8;
      ob.position.set(x,terrainH(x,z)+0.2*sc,z);
      ob.rotation.set(Math.PI/2+(rnd()-0.5)*0.3,rnd()*TAU,(rnd()-0.5)*0.25);
      ob.scale.setScalar(sc);ob.updateMatrix();
      im.setMatrixAt(n,ob.matrix);n++;
    }
    im.count=n;im.instanceMatrix.needsUpdate=true;
    im.castShadow=(quality===0);im.receiveShadow=true;
    decorShadow.push(im);world.add(im);
  })();

  // saia de chão até bem longe, para o terreno reto não mostrar a borda
  // disco, não plano gigante: precisa caber DENTRO do domo do céu (raio 600)
  // e dentro do plano distante da câmera, senão tapa o horizonte e corta reto
  const skirt=new THREE.Mesh(new THREE.CircleGeometry(520,56),
    new THREE.MeshLambertMaterial({color:0x4C5E2C}));
  skirt.rotation.x=-Math.PI/2;skirt.position.y=-2.5;
  skirt.receiveShadow=false;world.add(skirt);

  // pilhas de pneu na parte externa das curvas fechadas
  (function pneus(){
    const g=new THREE.TorusGeometry(0.34,0.13,7,12);
    const im=new THREE.InstancedMesh(g,new THREE.MeshLambertMaterial({color:0x18181B}),240);
    const ob=new THREE.Object3D();let n=0;
    for(let i=0;i<SAMP&&n<237;i+=Math.round(7/dsm)){
      if(bank[i]<0.5||rnd()<0.45)continue;
      const sg=bankSide[i];
      const off=HW+4.6+rnd()*1.4;
      const x=P[i].x+T[i].rx*off*sg,z=P[i].z+T[i].rz*off*sg;
      const h=terrainH(x,z);
      const alt=2+Math.floor(rnd()*2);
      for(let k=0;k<alt&&n<237;k++){
        ob.position.set(x+(rnd()-0.5)*0.1,h+0.13+k*0.24,z+(rnd()-0.5)*0.1);
        ob.rotation.set(Math.PI/2,0,rnd()*TAU);
        ob.scale.setScalar(1);ob.updateMatrix();
        im.setMatrixAt(n,ob.matrix);n++;
      }
    }
    im.count=n;im.instanceMatrix.needsUpdate=true;
    im.castShadow=(quality===0);im.receiveShadow=true;
    decorShadow.push(im);world.add(im);
  })();

  // pórtico de largada / chegada
  const gantry=new THREE.Group();
  const gy=terrainH(P[0].x,P[0].z);
  const post=new THREE.CylinderGeometry(0.22,0.22,6.2,8);
  const pm=new THREE.MeshLambertMaterial({color:0x2B2B2E});
  for(const s of[-1,1]){
    const m=new THREE.Mesh(post,pm);
    m.position.set(P[0].x+T[0].rx*(HW+1.5)*s,gy+3.1,P[0].z+T[0].rz*(HW+1.5)*s);
    m.castShadow=true;gantry.add(m);
  }
  const cv=document.createElement('canvas');cv.width=1024;cv.height=128;
  const cx=cv.getContext('2d');
  cx.fillStyle='#14100e';cx.fillRect(0,0,1024,128);
  for(let i=0;i<32;i++){cx.fillStyle=i%2?'#F2D024':'#14100e';cx.fillRect(i*32,0,32,14);cx.fillRect(i*32+32,114,32,14);}
  cx.fillStyle='#F4F0E6';cx.font='800 62px Helvetica,Arial';cx.textAlign='center';cx.textBaseline='middle';
  cx.fillText('L A R G A D A   ·   C H E G A D A',512,66);
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
  const ban=new THREE.Mesh(new THREE.BoxGeometry((HW+1.5)*2,1.5,0.14),
    [new THREE.MeshLambertMaterial({color:0x14100e}),new THREE.MeshLambertMaterial({color:0x14100e}),
     new THREE.MeshLambertMaterial({color:0x14100e}),new THREE.MeshLambertMaterial({color:0x14100e}),
     new THREE.MeshLambertMaterial({map:tex}),new THREE.MeshLambertMaterial({map:tex})]);
  ban.position.set(P[0].x,gy+5.6,P[0].z);
  ban.rotation.y=Math.atan2(T[0].x,T[0].z);
  ban.castShadow=true;gantry.add(ban);
  world.add(gantry);

  // faixa de chegada quadriculada, perpendicular à pista
  const fc=document.createElement('canvas');fc.width=512;fc.height=96;
  const fg=fc.getContext('2d');
  const quad=16;
  for(let cx2=0;cx2<512/quad;cx2++)for(let cy=0;cy<96/quad;cy++){
    fg.fillStyle=((cx2+cy)%2)?'#F4F1E8':'#17140F';
    fg.fillRect(cx2*quad,cy*quad,quad,quad);
  }
  const ftex=new THREE.CanvasTexture(fc);ftex.colorSpace=THREE.SRGBColorSpace;
  const fin=new THREE.Mesh(new THREE.PlaneGeometry((HW+1.2)*2,1.9),
    new THREE.MeshLambertMaterial({map:ftex}));
  fin.rotation.set(-Math.PI/2,0,Math.atan2(T[0].x,T[0].z));   // sinal invertido deixava a faixa torta
  fin.position.set(P[0].x,terrainH(P[0].x,P[0].z)+0.04,P[0].z);
  fin.receiveShadow=true;
  world.add(fin);
  // marcos brancos nas duas pontas da linha
  for(const sg of [-1,1]){
    const bx=P[0].x+T[0].rx*(HW+1.4)*sg, bz=P[0].z+T[0].rz*(HW+1.4)*sg;
    const post=new THREE.Mesh(new THREE.BoxGeometry(0.22,1.1,0.22),
      new THREE.MeshLambertMaterial({color:0xF2EFE6}));
    post.position.set(bx,terrainH(bx,bz)+0.55,bz);post.castShadow=true;world.add(post);
  }

  // placas dos obstáculos
  features.forEach(f=>{
    const i=(f.i0-Math.round(7/dsm)+SAMP)%SAMP;
    const s=(rnd()<0.5?-1:1);
    const x=P[i].x+T[i].rx*(HW+2.3)*s, z=P[i].z+T[i].rz*(HW+2.3)*s;
    const y=terrainH(x,z);
    const c=document.createElement('canvas');c.width=256;c.height=64;
    const g2=c.getContext('2d');
    g2.fillStyle='#F2D024';g2.fillRect(0,0,256,64);
    g2.fillStyle='#14100e';g2.font='800 30px Helvetica,Arial';g2.textAlign='center';g2.textBaseline='middle';
    g2.fillText(NAMES[f.type],128,34);
    const t2=new THREE.CanvasTexture(c);t2.colorSpace=THREE.SRGBColorSpace;
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.4,0.6),
      new THREE.MeshLambertMaterial({map:t2,side:THREE.DoubleSide}));
    sign.position.set(x,y+1.5,z);
    sign.rotation.y=Math.atan2(T[i].x,T[i].z)+Math.PI/2;
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,1.5,5),pm);
    pole.position.set(x,y+0.75,z);
    world.add(sign,pole);
  });
}

