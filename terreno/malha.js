'use strict';

/* ------------------------------------------------------------ malha terreno */
function makeTerrainMesh(){
  const g=new THREE.BufferGeometry();
  const pos=new Float32Array(GRID*GRID*3), col=new Float32Array(GRID*GRID*3), uv=new Float32Array(GRID*GRID*2);
  // oclusão de ambiente: quanto do céu cada ponto enxerga. É o que dá volume
  // a um terreno em heightmap — sem isso vales e rampas ficam chapados.
  function aoAt(x,z,h){
    let occ=0;
    for(let d=0;d<6;d++){
      const a=d/6*TAU+0.4,cx=Math.cos(a),cz=Math.sin(a);
      let m=0;
      for(let k=0;k<2;k++){
        const r=3+k*8;
        m=Math.max(m,(terrainH(x+cx*r,z+cz*r)-h)/r);
      }
      occ+=clamp(m,0,1);
    }
    return occ/6;
  }
  // a mistura é feita com os valores sRGB crus, como o chão sempre foi pintado; só no fim vira linear
  const bruta=hex=>new THREE.Color().setHex(hex,THREE.LinearSRGBColorSpace);
  const cDirt=bruta(0x6E4522), cDirtDark=bruta(0x3E2814),
        cWet =bruta(0x33210F),
        cGrass=bruta(0x465C28), cDry=bruta(0x6E7034),
        cRock=bruta(0x6E6154), cSteep=bruta(0x8A7B63),
        ground=new THREE.Color(), dirt=new THREE.Color();
  for(let j=0;j<GRID;j++)for(let i=0;i<GRID;i++){
    const idx=j*GRID+i,x=-HALF+i*CELL,z=-HALF+j*CELL,h=H[idx],m=M[idx];
    pos[idx*3]=x;pos[idx*3+1]=h;pos[idx*3+2]=z;
    uv[idx*2]=x/7;uv[idx*2+1]=z/7;
    const n1=Math.sin(x*0.9)*Math.sin(z*0.83)*0.5+0.5;
    const n2=Math.sin(x*0.21+2.1)*Math.cos(z*0.19)*0.5+0.5;
    const patch=Math.sin(x*0.021+1.3)*Math.sin(z*0.017-0.7)*0.5+0.5;
    const patch2=Math.sin(x*0.0071-2.1)*Math.cos(z*0.0088+0.4)*0.5+0.5;
    ground.copy(cGrass).lerp(cDry,clamp(n2*0.45+patch*0.55+patch2*0.4-0.22,0,1));
    if(h>26) ground.lerp(cRock,smoothstep(26,40,h));
    // barro: dois rodados escavados + manchas encharcadas
    const la=Math.abs(LAT[idx]);
    const rut=Math.exp(-Math.pow((la-1.45)/0.62,2))*0.45+Math.exp(-Math.pow((la-3.3)/0.7,2))*0.25;
    const wet=Math.pow(Math.sin(x*0.135+1.7)*Math.sin(z*0.108-0.6)*0.5+0.5,2.4)
             +Math.pow(Math.sin(x*0.41-2.2)*Math.sin(z*0.37+1.1)*0.5+0.5,3.0)*0.5;
    dirt.copy(cDirt).lerp(cDirtDark,clamp(n1*0.4+(Math.sin(x*2.4+z*1.9)*0.5+0.5)*0.2+rut,0,1));
    dirt.lerp(cWet,clamp(wet*0.55,0,0.5));
    ground.lerp(dirt,clamp(m*1.12,0,1));
    if(m>0.02&&m<0.85){const e=1-0.3*Math.sin(m*Math.PI);ground.multiplyScalar(e);}
    // encosta íngreme fica mais clara e pedregosa: dá leitura às rampas e berms
    const gx=(H[j*GRID+Math.min(i+1,GRID-1)]-H[j*GRID+Math.max(i-1,0)])/(2*CELL);
    const gz=(H[Math.min(j+1,GRID-1)*GRID+i]-H[Math.max(j-1,0)*GRID+i])/(2*CELL);
    const slope=Math.hypot(gx,gz);
    ground.lerp(cSteep,clamp((slope-0.35)*0.75,0,0.42));
    // grão fino, em frequência que a malha aguenta sem serrilhar
    const grain=Math.sin(x*0.83+z*0.61)*Math.sin(x*0.47-z*0.72)*0.5+0.5;
    ground.multiplyScalar(0.9+grain*0.2);
    // oclusão
    const ao=aoAt(x,z,h);
    ground.multiplyScalar(1-ao*0.62);
    ground.convertSRGBToLinear();
    col[idx*3]=ground.r;col[idx*3+1]=ground.g;col[idx*3+2]=ground.b;
  }
  const idxArr=[];
  for(let j=0;j<GRID-1;j++)for(let i=0;i<GRID-1;i++){
    const a=j*GRID+i,b=a+1,c=a+GRID,d=c+1;
    idxArr.push(a,c,b, b,c,d);
  }
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.BufferAttribute(col,3));
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  g.setIndex(idxArr);
  g.computeVertexNormals();
  if(!dirtTex)buildDirtTextures();
  const mat=new THREE.MeshStandardMaterial({
    vertexColors:true,map:dirtTex,normalMap:dirtNrm,
    normalScale:new THREE.Vector2(0.9,0.9),
    roughnessMap:dirtRough,roughness:0.95,metalness:0.0});
  const mesh=new THREE.Mesh(g,mat);
  mesh.receiveShadow=true;
  mesh.castShadow=true;          // o relevo passa a projetar sombra: rampas e morros ganham volume
  return mesh;
}

