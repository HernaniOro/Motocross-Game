'use strict';

/* ------------------------------------------------------------------ moto */

// junta as peças rígidas de um grupo numa malha só por material.
// sem isso, cada parafuso do piloto vira uma chamada de desenho — e com 7 pilotos
// na pista isso estoura antes de qualquer detalhe aparecer.
function mergeGeos(list){
  let total=0,hasUV=true;
  const prepped=list.map(o=>{
    const g=o.g.index?o.g.toNonIndexed():o.g;
    if(!g.attributes.uv)hasUV=false;
    total+=g.attributes.position.count;
    return {g:g,m:o.m};
  });
  const P=new Float32Array(total*3),N=new Float32Array(total*3);
  const U=hasUV?new Float32Array(total*2):null;
  const v=new THREE.Vector3(),nm=new THREE.Matrix3();
  let o3=0,o2=0;
  prepped.forEach(o=>{
    const pos=o.g.attributes.position,nor=o.g.attributes.normal,uv=o.g.attributes.uv;
    nm.getNormalMatrix(o.m);
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(o.m);
      P[o3]=v.x;P[o3+1]=v.y;P[o3+2]=v.z;
      if(nor){v.fromBufferAttribute(nor,i).applyMatrix3(nm).normalize();
        N[o3]=v.x;N[o3+1]=v.y;N[o3+2]=v.z;}
      if(U&&uv){U[o2]=uv.getX(i);U[o2+1]=uv.getY(i);}
      o3+=3;o2+=2;
    }
  });
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(P,3));
  g.setAttribute('normal',new THREE.BufferAttribute(N,3));
  if(U)g.setAttribute('uv',new THREE.BufferAttribute(U,2));
  return g;
}
function flattenGroup(group){
  const byMat=new Map();
  group.children.slice().forEach(ch=>{
    if(!ch.isMesh||ch.isInstancedMesh)return;
    ch.updateMatrix();
    const k=ch.material.uuid;
    if(!byMat.has(k))byMat.set(k,{mat:ch.material,list:[]});
    byMat.get(k).list.push({g:ch.geometry,m:ch.matrix.clone()});
    group.remove(ch);
  });
  byMat.forEach(b=>{
    const m=new THREE.Mesh(mergeGeos(b.list),b.mat);
    m.castShadow=true;group.add(m);
  });
}

function plateTex(num){
  const c=document.createElement('canvas');c.width=256;c.height=256;
  const g=c.getContext('2d');
  g.fillStyle='#F2D024';g.fillRect(0,0,256,256);
  g.strokeStyle='#14100e';g.lineWidth=16;g.strokeRect(8,8,240,240);
  g.fillStyle='#14100e';g.font='800 168px Helvetica,Arial';
  g.textAlign='center';g.textBaseline='middle';g.fillText(num,128,142);
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t;
}

function buildBike(bikeColor,jerseyColor,num){
  // Trail brasileira dos anos 80: roda 21" na frente e 18" atrás, entre-eixos 1,35 m,
  // banco a 0,86 m, escapamento por cima do motor, monoamortecedor e sanfonas no garfo.
  let wheelF,wheelR,forkG,riderG;
  const G=new THREE.Group();
  const body=new THREE.Group();G.add(body);

  const PAINT=new THREE.MeshStandardMaterial({color:bikeColor,metalness:.32,roughness:.3});
  const WHT =new THREE.MeshStandardMaterial({color:0xEFEBE1,metalness:.25,roughness:.32});
  const BLK =new THREE.MeshStandardMaterial({color:0x1A1B1F,metalness:.3,roughness:.62});
  const RUB =new THREE.MeshStandardMaterial({color:0x232327,metalness:.05,roughness:.9});
  const ALU =new THREE.MeshStandardMaterial({color:0xB6BEC6,metalness:.88,roughness:.36});
  const CHR =new THREE.MeshStandardMaterial({color:0xE6EAEE,metalness:1,roughness:.14});
  const TIRE=new THREE.MeshStandardMaterial({color:0x141416,metalness:.02,roughness:.96});
  const SEAT=new THREE.MeshStandardMaterial({color:0x141419,metalness:.06,roughness:.88});
  const AMB =new THREE.MeshStandardMaterial({color:0xE2871B,metalness:.2,roughness:.35});
  const LENS=new THREE.MeshStandardMaterial({color:0xF6F2E4,metalness:.4,roughness:.12});
  const PLATE=new THREE.MeshStandardMaterial({map:plateTex(num),metalness:.1,roughness:.45,side:THREE.DoubleSide});

  const P3=(geo,mat,x,y,z,rx,ry,rz,parent)=>{
    const m=new THREE.Mesh(geo,mat);
    m.position.set(x||0,y||0,z||0);m.rotation.set(rx||0,ry||0,rz||0);
    m.castShadow=true;(parent||body).add(m);return m;
  };
  const inst=(geo,mat,n,fn,parent)=>{
    const m=new THREE.InstancedMesh(geo,mat,n),o=new THREE.Object3D();
    for(let i=0;i<n;i++){o.position.set(0,0,0);o.rotation.set(0,0,0);o.scale.set(1,1,1);
      fn(o,i);o.updateMatrix();m.setMatrixAt(i,o.matrix);}
    m.instanceMatrix.needsUpdate=true;m.castShadow=true;(parent||body).add(m);return m;
  };
  const _up=new THREE.Vector3(0,1,0);
  const limb=(ax,ay,az,bx,by,bz,r,mat,parent)=>{
    const A=new THREE.Vector3(ax,ay,az),d=new THREE.Vector3(bx-ax,by-ay,bz-az);
    const len=d.length();
    const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r*0.88,len,8),mat);
    m.position.copy(A).addScaledVector(d,0.5);
    m.quaternion.setFromUnitVectors(_up,d.normalize());
    m.castShadow=true;(parent||body).add(m);return m;
  };

  // ---------------- rodas de raio, pneu de trilha ----------------
  function wheel(r,discR,knobs){
    const w=new THREE.Group();
    const tire=new THREE.Mesh(new THREE.TorusGeometry(r,0.069,10,30),TIRE);
    tire.rotation.y=Math.PI/2;tire.castShadow=true;w.add(tire);
    inst(new THREE.BoxGeometry(0.15,0.05,0.07),TIRE,knobs,(o,i)=>{
      const a=i/knobs*TAU;
      o.position.set((i%2?1:-1)*0.036,Math.cos(a)*(r+0.048),Math.sin(a)*(r+0.048));
      o.rotation.x=-a;
    },w);
    const rim=new THREE.Mesh(new THREE.TorusGeometry(r-0.07,0.024,8,28),ALU);
    rim.rotation.y=Math.PI/2;w.add(rim);
    inst(new THREE.CylinderGeometry(0.0085,0.0085,(r-0.07)*2,4),CHR,14,(o,i)=>{
      o.rotation.x=i/14*Math.PI;o.rotation.z=(i%2?0.07:-0.07);
    },w);
    P3(new THREE.CylinderGeometry(0.072,0.072,0.16,14),ALU,0,0,0,0,0,Math.PI/2,w);
    if(discR>0)P3(new THREE.CylinderGeometry(discR,discR,0.009,20),CHR,0.1,0,0,0,0,Math.PI/2,w);
    else P3(new THREE.CylinderGeometry(0.1,0.1,0.09,16),ALU,0.09,0,0,0,0,Math.PI/2,w);  // tambor
    return w;
  }
  wheelR=wheel(0.32,0,26);wheelR.position.set(0,0.32,-0.62);G.add(wheelR);
  P3(new THREE.CylinderGeometry(0.13,0.13,0.014,26),ALU,-0.085,0,0,0,0,Math.PI/2,wheelR);  // coroa

  const FORKY=0.95;
  forkG=new THREE.Group();forkG.position.set(0,FORKY,0.62);G.add(forkG);
  wheelF=wheel(0.34,0.13,28);wheelF.position.set(0,-0.61,0.11);forkG.add(wheelF);

  // ---------------- chassi de aço, berço simples ----------------
  P3(new THREE.CylinderGeometry(0.028,0.028,0.62,8),BLK,0,0.86,0.26,1.28);     // tubo superior
  P3(new THREE.CylinderGeometry(0.03,0.03,0.74,8),BLK,0,0.67,0.35,0.75);       // tubo de descida
  P3(new THREE.CylinderGeometry(0.026,0.026,0.5,8),BLK,0,0.36,0.02,1.45);      // berço inferior
  P3(new THREE.BoxGeometry(0.2,0.05,0.42),BLK,0,0.79,-0.32,0.07);              // subchassi
  P3(new THREE.CylinderGeometry(0.05,0.05,0.22,10),BLK,0,0.95,0.615,-0.17);    // caixa de direção
  // braço oscilante triangular (Monocross)
  P3(new THREE.BoxGeometry(0.055,0.07,0.55),ALU,0.115,0.37,-0.36,-0.19);
  P3(new THREE.BoxGeometry(0.055,0.07,0.55),ALU,-0.115,0.37,-0.36,-0.19);
  P3(new THREE.BoxGeometry(0.055,0.06,0.46),ALU,0.1,0.52,-0.3,-0.5);
  P3(new THREE.BoxGeometry(0.055,0.06,0.46),ALU,-0.1,0.52,-0.3,-0.5);
  // monoamortecedor único, deitado sob o tanque
  const sp=[];
  for(let i=0;i<=64;i++){
    const t=i/64,a=t*TAU*7;
    sp.push(new THREE.Vector3(Math.cos(a)*0.055,0.60+t*0.10,-0.30+t*0.42+Math.sin(a)*0.055));
  }
  P3(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp),70,0.016,6),
     new THREE.MeshStandardMaterial({color:0xD8452F,metalness:.55,roughness:.38}),0,0,0);
  P3(new THREE.CylinderGeometry(0.022,0.022,0.5,8),CHR,0,0.655,-0.09,-1.34);

  // ---------------- motor 2 tempos ----------------
  P3(new THREE.BoxGeometry(0.28,0.26,0.34),ALU,0,0.46,-0.02);                  // carter
  P3(new THREE.BoxGeometry(0.2,0.24,0.2),ALU,0,0.68,0.08,-0.22);               // cilindro
  P3(new THREE.BoxGeometry(0.22,0.07,0.22),ALU,0,0.81,0.11,-0.22);             // cabeçote
  P3(new THREE.CylinderGeometry(0.115,0.115,0.05,16),ALU,0.155,0.46,-0.04,0,0,Math.PI/2);
  P3(new THREE.CylinderGeometry(0.1,0.1,0.05,16),ALU,-0.155,0.46,-0.04,0,0,Math.PI/2);
  P3(new THREE.BoxGeometry(0.02,0.02,0.6),BLK,-0.085,0.355,-0.33,-0.1);        // corrente
  P3(new THREE.BoxGeometry(0.02,0.02,0.6),BLK,-0.085,0.3,-0.33,-0.12);
  P3(new THREE.BoxGeometry(0.05,0.02,0.34),BLK,-0.085,0.4,-0.3,-0.08);         // protetor de corrente
  P3(new THREE.CylinderGeometry(0.16,0.14,0.2,12),BLK,-0.02,0.62,-0.22,0.2);   // caixa de ar
  P3(new THREE.BoxGeometry(0.09,0.03,0.16),ALU,0.19,0.4,-0.14,0,0,0.25);       // pedal de partida

  // ---------------- escapamento por cima do motor (marca da DT) ----------------
  const exC=new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.02,0.80,0.20),
    new THREE.Vector3(0.10,0.90,0.24),
    new THREE.Vector3(0.15,0.95,0.02),
    new THREE.Vector3(0.16,0.93,-0.26),
    new THREE.Vector3(0.15,0.83,-0.52),
    new THREE.Vector3(0.13,0.69,-0.78)]);
  P3(new THREE.TubeGeometry(exC,30,0.042,10),CHR,0,0,0);
  // câmara de expansão: barriga em cima do motor
  P3(new THREE.CylinderGeometry(0.055,0.105,0.26,14),CHR,0.155,0.945,-0.05,Math.PI/2+0.12,0,0);
  P3(new THREE.CylinderGeometry(0.105,0.06,0.3,14),CHR,0.16,0.935,-0.28,Math.PI/2+0.06,0,0);
  P3(new THREE.CylinderGeometry(0.052,0.045,0.3,12),BLK,0.13,0.655,-0.88,Math.PI/2-0.18,0,0); // ponteira
  P3(new THREE.BoxGeometry(0.02,0.09,0.24),ALU,0.19,0.93,-0.16,0,0,0.1);       // protetor térmico

  // ---------------- tanque "vulcão", banco comprido e tampas laterais ----------------
  P3(new THREE.BoxGeometry(0.3,0.26,0.56),PAINT,0,0.795,0.29,0.03);            // corpo do tanque
  P3(new THREE.BoxGeometry(0.19,0.13,0.52),PAINT,0,0.935,0.3,0.04);            // cume do "vulcão"
  P3(new THREE.BoxGeometry(0.24,0.09,0.3),PAINT,0,0.985,0.34,0.06);
  P3(new THREE.BoxGeometry(0.06,0.2,0.46),PAINT,0.155,0.8,0.26,0,0,0.3);
  P3(new THREE.BoxGeometry(0.06,0.2,0.46),PAINT,-0.155,0.8,0.26,0,0,-0.3);
  P3(new THREE.BoxGeometry(0.09,0.14,0.24),BLK,0.16,0.71,0.13,0,0,0.22);       // recorte de joelho
  P3(new THREE.BoxGeometry(0.09,0.14,0.24),BLK,-0.16,0.71,0.13,0,0,-0.22);
  P3(new THREE.BoxGeometry(0.33,0.045,0.4),WHT,0,0.845,0.29,0.03);             // faixa
  P3(new THREE.CylinderGeometry(0.055,0.055,0.035,12),CHR,0,1.03,0.34,0.06);   // tampa
  P3(new THREE.BoxGeometry(0.25,0.09,0.78),SEAT,0,0.855,-0.24,0.02);           // banco
  P3(new THREE.CylinderGeometry(0.017,0.017,0.42,7),ALU,0.112,0.86,-0.5,1.52);  // alça traseira
  P3(new THREE.CylinderGeometry(0.017,0.017,0.42,7),ALU,-0.112,0.86,-0.5,1.52);
  P3(new THREE.CylinderGeometry(0.017,0.017,0.2,7),ALU,0,0.86,-0.7,0,0,Math.PI/2);
  P3(new THREE.BoxGeometry(0.22,0.07,0.22),SEAT,0,0.875,0.12,0.06);            // bico sobre o tanque
  P3(new THREE.BoxGeometry(0.03,0.2,0.3),PAINT,0.135,0.72,-0.26,0,0,0.06);     // tampa lateral
  P3(new THREE.BoxGeometry(0.03,0.2,0.3),PAINT,-0.135,0.72,-0.26,0,0,-0.06);
  P3(new THREE.PlaneGeometry(0.24,0.2),PLATE,0.155,0.72,-0.26,0,Math.PI/2,0);
  P3(new THREE.PlaneGeometry(0.24,0.2),PLATE,-0.155,0.72,-0.26,0,-Math.PI/2,0);

  // ---------------- para-lamas altos ----------------
  const ff=P3(new THREE.TorusGeometry(0.50,0.014,4,18,1.4),WHT,0,-0.61,0.11,0,Math.PI/2,0,forkG);
  ff.geometry.rotateZ(1.0);ff.scale.z=9;
  const rf=P3(new THREE.TorusGeometry(0.45,0.014,4,18,1.55),WHT,0,0.32,-0.62,0,Math.PI/2,0,G);
  rf.geometry.rotateZ(0.42);rf.scale.z=9;
  P3(new THREE.BoxGeometry(0.06,0.05,0.08),new THREE.MeshStandardMaterial({color:0xC01A12,roughness:.3}),
     0,0.56,-1.02,0.25,0,0,G);                                                  // lanterna

  // ---------------- garfo com sanfonas ----------------
  const RAKE=-0.17;                       // eixo de direção real: desce e vai à frente
  for(const sx of [0.115,-0.115]){
    P3(new THREE.CylinderGeometry(0.026,0.026,0.78,10),CHR,sx,-0.19,0.045,RAKE,0,0,forkG);
    P3(new THREE.CylinderGeometry(0.038,0.038,0.26,10),ALU,sx,-0.5,0.1,RAKE,0,0,forkG);
    for(let i=0;i<5;i++)                                                        // sanfona
      P3(new THREE.TorusGeometry(0.042,0.015,5,10),RUB,
         sx,-0.07-i*0.072,-0.005+i*0.0123,Math.PI/2+RAKE,0,0,forkG);
  }
  P3(new THREE.BoxGeometry(0.28,0.05,0.1),ALU,0,0.15,-0.03,RAKE,0,0,forkG);     // mesa superior
  P3(new THREE.BoxGeometry(0.28,0.05,0.1),ALU,0,0.01,-0.005,RAKE,0,0,forkG);    // mesa inferior

  // ---------------- farol retangular, painel e guidão ----------------
  P3(new THREE.BoxGeometry(0.22,0.16,0.11),BLK,0,0.1,0.15,0.06,0,0,forkG);
  P3(new THREE.BoxGeometry(0.19,0.13,0.02),LENS,0,0.1,0.21,0.06,0,0,forkG);
  P3(new THREE.BoxGeometry(0.17,0.05,0.09),BLK,0,0.26,0.09,0.45,0,0,forkG);     // painel trapezoidal
  P3(new THREE.CylinderGeometry(0.045,0.045,0.05,12),BLK,-0.05,0.29,0.11,0.45,0,0,forkG);
  P3(new THREE.CylinderGeometry(0.042,0.042,0.02,12),LENS,-0.05,0.305,0.115,0.45,0,0,forkG);
  P3(new THREE.CylinderGeometry(0.006,0.006,0.45,5),BLK,0.1,0.03,0.13,0.5,0.2,0,forkG);
  P3(new THREE.CylinderGeometry(0.014,0.014,0.72,10),CHR,0,0.34,-0.02,0,0,Math.PI/2,forkG);
  P3(new THREE.BoxGeometry(0.18,0.05,0.07),BLK,0,0.36,-0.02,0,0,0,forkG);
  for(const sx of [0.32,-0.32]){
    P3(new THREE.CylinderGeometry(0.024,0.024,0.12,10),RUB,sx,0.34,-0.02,0,0,Math.PI/2,forkG);
    P3(new THREE.BoxGeometry(0.025,0.1,0.19),WHT,sx*1.09,0.36,0.04,0,0,sx>0?0.2:-0.2,forkG);
    P3(new THREE.SphereGeometry(0.028,8,6),AMB,sx*0.72,0.24,0.16,0,0,0,forkG);  // pisca
    P3(new THREE.SphereGeometry(0.03,8,6),AMB,sx*0.42,0.585,-0.95,0,0,0,G);   // colado no para-lama
    P3(new THREE.CylinderGeometry(0.007,0.007,0.13,6),CHR,sx*0.78,0.32,0.03,0,sx>0?0.5:-0.5,Math.PI/2,forkG);
  }
  // pedaleiras
  P3(new THREE.BoxGeometry(0.14,0.025,0.055),ALU,0.185,0.42,-0.1);
  P3(new THREE.BoxGeometry(0.14,0.025,0.055),ALU,-0.185,0.42,-0.1);

  // ---------------- piloto ----------------
  // esferas nas juntas: sem elas os membros lem como varetas soltas
  riderG=new THREE.Group();riderG.position.set(0,0.90,0);body.add(riderG);
  const JER =new THREE.MeshStandardMaterial({color:jerseyColor,roughness:.72,metalness:.05});
  const JER2=new THREE.MeshStandardMaterial({color:bikeColor,roughness:.72,metalness:.05});
  const PNT =new THREE.MeshStandardMaterial({color:0x1B2436,roughness:.78,metalness:.04});
  const BOOT=new THREE.MeshStandardMaterial({color:0x18181C,roughness:.5,metalness:.18});
  const HELM=new THREE.MeshStandardMaterial({color:bikeColor,roughness:.2,metalness:.4});
  const GOG =new THREE.MeshStandardMaterial({color:0x2E6FD0,roughness:.08,metalness:.6});
  const GEAR=new THREE.MeshStandardMaterial({color:0x2A2D33,roughness:.5,metalness:.25});
  const SKIN=new THREE.MeshStandardMaterial({color:0xB07A52,roughness:.8,metalness:0});

  const jt=(x,y,z,r,mat)=>P3(new THREE.SphereGeometry(r,9,7),mat,x,y,z,0,0,0,riderG);
  const bone=(a1,b1,r1,r2,mat)=>{
    const A=new THREE.Vector3(a1[0],a1[1],a1[2]),d=new THREE.Vector3(b1[0]-a1[0],b1[1]-a1[1],b1[2]-a1[2]);
    const len=d.length();
    const mm=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,len,9),mat);
    mm.position.copy(A).addScaledVector(d,0.5);
    mm.quaternion.setFromUnitVectors(_up,d.normalize());
    mm.castShadow=true;riderG.add(mm);return mm;
  };

  const HIP=[0.135,0.06,-0.06], SHO=[0.185,0.55,0.02];
  const ELB=[0.275,0.45,0.33],  WRI=[0.315,0.385,0.60];
  const KNE=[0.215,-0.17,0.17], ANK=[0.195,-0.42,-0.05];

  // quadril e tronco
  P3(new THREE.BoxGeometry(0.31,0.2,0.27),PNT,0,0.07,-0.1,0.18,0,0,riderG);
  jt(HIP[0],HIP[1],HIP[2],0.105,PNT); jt(-HIP[0],HIP[1],HIP[2],0.105,PNT);
  bone([0,0.14,-0.06],[0,0.42,0.02],0.135,0.165,JER);             // cintura -> peito
  P3(new THREE.BoxGeometry(0.33,0.3,0.24),JER,0,0.46,0.01,0.34,0,0,riderG);
  P3(new THREE.BoxGeometry(0.35,0.14,0.26),JER2,0,0.3,-0.03,0.34,0,0,riderG);   // faixa
  P3(new THREE.BoxGeometry(0.3,0.26,0.06),GEAR,0,0.48,0.14,0.34,0,0,riderG);    // colete
  P3(new THREE.BoxGeometry(0.34,0.1,0.07),GEAR,0,0.6,0.09,0.34,0,0,riderG);     // ombreira
  jt(SHO[0],SHO[1],SHO[2],0.1,JER); jt(-SHO[0],SHO[1],SHO[2],0.1,JER);

  // pescoço e capacete
  bone([0,0.58,0.04],[0,0.68,0.08],0.06,0.055,SKIN);
  P3(new THREE.TorusGeometry(0.115,0.032,7,14),GEAR,0,0.65,0.06,1.25,0,0,riderG); // protetor cervical
  P3(new THREE.SphereGeometry(0.165,14,12),HELM,0,0.79,0.13,0,0,0,riderG);
  P3(new THREE.SphereGeometry(0.15,12,10),HELM,0,0.8,0.17,0,0,0,riderG);
  P3(new THREE.BoxGeometry(0.2,0.13,0.14),HELM,0,0.715,0.22,0.22,0,0,riderG);    // queixeira
  P3(new THREE.BoxGeometry(0.145,0.07,0.06),GEAR,0,0.70,0.28,0.22,0,0,riderG);   // grade
  P3(new THREE.BoxGeometry(0.3,0.035,0.2),jerseyColor===0xF2EFE7?GEAR:WHT,0,0.855,0.24,0.38,0,0,riderG); // pala
  P3(new THREE.BoxGeometry(0.255,0.085,0.1),GOG,0,0.80,0.245,0.04,0,0,riderG);   // óculos
  P3(new THREE.TorusGeometry(0.155,0.022,6,14),GEAR,0,0.80,0.13,0,Math.PI/2,0,riderG); // elástico

  // braços
  for(const sg of [1,-1]){
    bone([sg*SHO[0],SHO[1],SHO[2]],[sg*ELB[0],ELB[1],ELB[2]],0.062,0.052,JER);
    jt(sg*ELB[0],ELB[1],ELB[2],0.058,JER);
    P3(new THREE.BoxGeometry(0.05,0.09,0.09),GEAR,sg*ELB[0]*1.06,ELB[1]+0.02,ELB[2],0,0,0,riderG);
    bone([sg*ELB[0],ELB[1],ELB[2]],[sg*WRI[0],WRI[1],WRI[2]],0.052,0.042,JER);
    jt(sg*WRI[0],WRI[1],WRI[2],0.045,GEAR);
    P3(new THREE.BoxGeometry(0.07,0.07,0.11),GEAR,sg*WRI[0],WRI[1]-0.005,WRI[2]+0.05,0,0,0,riderG);
    // pernas
    bone([sg*HIP[0],HIP[1],HIP[2]],[sg*KNE[0],KNE[1],KNE[2]],0.095,0.072,PNT);
    jt(sg*KNE[0],KNE[1],KNE[2],0.078,PNT);
    P3(new THREE.CylinderGeometry(0.085,0.085,0.045,10),GEAR,sg*KNE[0]*1.1,KNE[1],KNE[2]+0.03,0,0,Math.PI/2,riderG); // joelheira
    bone([sg*KNE[0],KNE[1],KNE[2]],[sg*ANK[0],ANK[1],ANK[2]],0.07,0.055,BOOT);
    P3(new THREE.BoxGeometry(0.1,0.16,0.13),BOOT,sg*ANK[0],ANK[1]+0.06,ANK[2]-0.02,0.1,0,0,riderG);
    P3(new THREE.BoxGeometry(0.105,0.075,0.24),BOOT,sg*ANK[0],ANK[1]-0.04,ANK[2]+0.01,0,0,0,riderG);
    P3(new THREE.BoxGeometry(0.108,0.025,0.25),GEAR,sg*ANK[0],ANK[1]-0.08,ANK[2]+0.01,0,0,0,riderG); // sola
    P3(new THREE.BoxGeometry(0.115,0.03,0.05),GEAR,sg*ANK[0],ANK[1]+0.09,ANK[2]-0.01,0,0,0,riderG);  // fivela
  }

  [riderG,body,forkG,wheelR,wheelF].forEach(flattenGroup);
  linearizar(G);
  scene.add(G);

  const sc=document.createElement('canvas');sc.width=64;sc.height=64;
  const sg=sc.getContext('2d');
  const rg=sg.createRadialGradient(32,32,2,32,32,30);
  rg.addColorStop(0,'rgba(0,0,0,.55)');rg.addColorStop(1,'rgba(0,0,0,0)');
  sg.fillStyle=rg;sg.fillRect(0,0,64,64);
  const shadowBlob=new THREE.Mesh(new THREE.PlaneGeometry(1.9,2.9),
    new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(sc),transparent:true,depthWrite:false}));
  shadowBlob.rotation.x=-Math.PI/2;scene.add(shadowBlob);

  return {root:G,body:body,wheelF:wheelF,wheelR:wheelR,fork:forkG,rider:riderG,
          shadow:shadowBlob,forkY:FORKY,wheelRad:0.32};
}

